import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface PDFExportOptions {
  filename?: string;
  marginMm?: number;
  quality?: number;
  onProgress?: (step: string) => void;
}

/**
 * Generates and downloads a clean, multi-page A4 PDF from a DOM element
 */
export async function downloadElementAsPDF(
  element: HTMLElement,
  options: PDFExportOptions = {}
): Promise<boolean> {
  const {
    filename = 'Laporan_Rekapitulasi_RW.pdf',
    marginMm = 8,
    onProgress,
  } = options;

  try {
    if (onProgress) onProgress('Menyiapkan tata letak dokumen...');

    // Save previous styles to restore later
    const originalWidth = element.style.width;
    const originalMaxWidth = element.style.maxWidth;
    const originalBoxShadow = element.style.boxShadow;

    // Standardize width for high-resolution A4 capture (approx 800px)
    element.style.width = '820px';
    element.style.maxWidth = '820px';
    element.style.boxShadow = 'none';

    if (onProgress) onProgress('Merender halaman ke kanvas resolusi tinggi...');

    // Wait a brief moment for layout reflow
    await new Promise((resolve) => setTimeout(resolve, 80));

    const canvas = await html2canvas(element, {
      scale: 2, // High resolution (retina 2x)
      useCORS: true,
      logging: false,
      backgroundColor: '#FFFFFF',
      windowWidth: 840,
      onclone: (clonedDoc) => {
        // Fix for html2canvas crashing on Tailwind v4 oklch() colors:
        // Replace oklch(...) occurrences in all style tags of cloned document
        try {
          const styleElements = clonedDoc.querySelectorAll('style');
          styleElements.forEach((s) => {
            if (s.textContent && s.textContent.includes('oklch')) {
              // Convert oklch to standard hex/rgba to prevent html2canvas parser crash
              s.textContent = s.textContent.replace(/oklch\([^)]+\)/g, '#2D5A27');
            }
          });
        } catch (e) {
          console.warn('[pdfGenerator] onclone style sanitization warning:', e);
        }
      },
    });

    // Restore original styles
    element.style.width = originalWidth;
    element.style.maxWidth = originalMaxWidth;
    element.style.boxShadow = originalBoxShadow;

    if (onProgress) onProgress('Menyusun halaman PDF A4...');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = 210; // A4 width in mm
    const pageHeight = 297; // A4 height in mm
    const printableWidth = pageWidth - marginMm * 2;
    const printableHeight = pageHeight - marginMm * 2;

    const imgWidth = printableWidth;
    const imgHeight = (canvas.height * printableWidth) / canvas.width;

    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    let heightLeft = imgHeight;
    let position = marginMm;

    // First page
    pdf.addImage(imgData, 'JPEG', marginMm, position, imgWidth, imgHeight);
    heightLeft -= printableHeight;

    // Subsequent pages if content overflows 1 page
    let pageNumber = 1;
    while (heightLeft > 0) {
      position = heightLeft - imgHeight + marginMm;
      pdf.addPage();
      pageNumber++;
      pdf.addImage(imgData, 'JPEG', marginMm, position, imgWidth, imgHeight);
      heightLeft -= printableHeight;
    }

    if (onProgress) onProgress('Menyimpan berkas PDF...');
    pdf.save(filename);

    return true;
  } catch (err) {
    console.error('[pdfGenerator] Error creating PDF:', err);
    throw err;
  }
}

/**
 * Triggers browser print preview with a fallback for iframe sandbox
 */
export function triggerBrowserPrint(elementId: string = 'laporan-print-area'): boolean {
  try {
    // Attempt standard print first
    if (typeof window !== 'undefined' && window.print) {
      window.print();
      return true;
    }
  } catch (e) {
    console.warn('[pdfGenerator] window.print() failed, opening print window...', e);
  }

  // Fallback: create printable window
  try {
    const el = document.getElementById(elementId);
    if (!el) return false;

    const printWin = window.open('', '_blank', 'width=900,height=800');
    if (!printWin) return false;

    printWin.document.open();
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Cetak Laporan RW</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 15mm; color: #1E3F20; background: #FFFFFF; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #BFD8C0; padding: 6px 10px; text-align: left; font-size: 11px; }
            th { background-color: #DDEBDD; color: #1E3F20; font-weight: bold; }
            @media print {
              body { margin: 0; }
              @page { size: A4; margin: 10mm; }
            }
          </style>
        </head>
        <body>
          ${el.innerHTML}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
    return true;
  } catch (err) {
    console.error('[pdfGenerator] Fallback print error:', err);
    return false;
  }
}
