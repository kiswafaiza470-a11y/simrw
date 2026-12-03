import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Check,
  X,
  Move,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface ProfilePhotoCropModalProps {
  file: File;
  userName: string;
  onCancel: () => void;
  onSave: (croppedDataUrl: string) => Promise<void> | void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const WORKING_MAX_DIMENSION = 2048;
const TARGET_OUTPUT_SIZE = 512;
const TARGET_MAX_DATA_URL_BYTES = 320 * 1024; // ~320 KB for fast upload & Supabase/Vercel headroom

interface LoadedImageInfo {
  element: HTMLImageElement;
  width: number;
  height: number;
  cleanupUrl?: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Loads arbitrarily large image files (>100 MB supported) via ObjectURL without
 * base64 FileReader memory spikes, and downscales oversized pixel dimensions once
 * onto a working canvas so interactive drag/zoom stays smooth at 60fps.
 */
async function loadWorkingImage(file: File): Promise<LoadedImageInfo> {
  const rawObjectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca atau rusak.'));
      el.src = rawObjectUrl;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const maxSide = Math.max(natW, natH);
    if (maxSide <= WORKING_MAX_DIMENSION) {
      return {
        element: img,
        width: natW,
        height: natH,
        cleanupUrl: rawObjectUrl,
      };
    }

    // Pre-downscale ultra-high-resolution photos so interactive crop UI never lags
    const ratio = WORKING_MAX_DIMENSION / maxSide;
    const workW = Math.max(1, Math.round(natW * ratio));
    const workH = Math.max(1, Math.round(natH * ratio));
    const workCanvas = document.createElement('canvas');
    workCanvas.width = workW;
    workCanvas.height = workH;
    const ctx = workCanvas.getContext('2d');
    if (!ctx) {
      return {
        element: img,
        width: natW,
        height: natH,
        cleanupUrl: rawObjectUrl,
      };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, workW, workH);

    // Release full raw image memory immediately after downscaling
    URL.revokeObjectURL(rawObjectUrl);

    const blob = await new Promise<Blob | null>((resolve) =>
      workCanvas.toBlob((b) => resolve(b), 'image/webp', 0.92)
    );
    if (!blob) {
      // Fallback to JPEG blob if WebP encoding isn't supported
      const jpgBlob = await new Promise<Blob | null>((resolve) =>
        workCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
      );
      if (!jpgBlob) {
        throw new Error('Gagal memproses gambar beresolusi tinggi.');
      }
      const jpgUrl = URL.createObjectURL(jpgBlob);
      const workImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal memuat pratinjau gambar.'));
        el.src = jpgUrl;
      });
      return { element: workImg, width: workW, height: workH, cleanupUrl: jpgUrl };
    }

    const workUrl = URL.createObjectURL(blob);
    const workImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat pratinjau gambar.'));
      el.src = workUrl;
    });
    return { element: workImg, width: workW, height: workH, cleanupUrl: workUrl };
  } catch (err) {
    URL.revokeObjectURL(rawObjectUrl);
    throw err;
  }
}

export const ProfilePhotoCropModal: React.FC<ProfilePhotoCropModalProps> = ({
  file,
  userName,
  onCancel,
  onSave,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<number>(272);
  const [imageInfo, setImageInfo] = useState<LoadedImageInfo | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [isLoadingImage, setIsLoadingImage] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  // Track responsive square stage width
  useEffect(() => {
    const updateSize = () => {
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          setStageSize(rect.width);
        }
      }
    };
    updateSize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    if (observer && stageRef.current) {
      observer.observe(stageRef.current);
    }
    window.addEventListener('resize', updateSize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Load & prepare image cleanly
  useEffect(() => {
    let cancelled = false;
    let activeCleanupUrl: string | undefined;

    setIsLoadingImage(true);
    setLoadError('');
    setZoom(1);
    setPan({ x: 0, y: 0 });

    loadWorkingImage(file)
      .then((info) => {
        if (cancelled) {
          if (info.cleanupUrl) URL.revokeObjectURL(info.cleanupUrl);
          return;
        }
        activeCleanupUrl = info.cleanupUrl;
        setImageInfo(info);
        setIsLoadingImage(false);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setLoadError(err?.message || 'Gagal membuka berkas gambar.');
        setIsLoadingImage(false);
      });

    return () => {
      cancelled = true;
      if (activeCleanupUrl) {
        URL.revokeObjectURL(activeCleanupUrl);
      }
    };
  }, [file]);

  const getGeometry = useCallback(
    (targetZoom: number) => {
      if (!imageInfo) {
        return {
          baseScale: 1,
          drawW: stageSize,
          drawH: stageSize,
          maxPanX: 0,
          maxPanY: 0,
        };
      }
      const baseScale = Math.max(stageSize / imageInfo.width, stageSize / imageInfo.height);
      const scale = baseScale * targetZoom;
      const drawW = imageInfo.width * scale;
      const drawH = imageInfo.height * scale;
      return {
        baseScale,
        drawW,
        drawH,
        maxPanX: Math.max(0, (drawW - stageSize) / 2),
        maxPanY: Math.max(0, (drawH - stageSize) / 2),
      };
    },
    [imageInfo, stageSize]
  );

  const clampPan = useCallback(
    (nextX: number, nextY: number, targetZoom: number) => {
      const { maxPanX, maxPanY } = getGeometry(targetZoom);
      return {
        x: clamp(nextX, -maxPanX, maxPanX),
        y: clamp(nextY, -maxPanY, maxPanY),
      };
    },
    [getGeometry]
  );

  const handleZoomChange = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = clamp(Number(nextZoomRaw.toFixed(3)), MIN_ZOOM, MAX_ZOOM);
      setZoom((prevZoom) => {
        const ratio = prevZoom > 0 ? nextZoom / prevZoom : 1;
        setPan((prevPan) => clampPan(prevPan.x * ratio, prevPan.y * ratio, nextZoom));
        return nextZoom;
      });
    },
    [clampPan]
  );

  const handleNudge = (dx: number, dy: number) => {
    setPan((prev) => clampPan(prev.x + dx, prev.y + dy, zoom));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageInfo || isLoadingImage || isSaving) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setPan(clampPan(drag.origPanX + dx, drag.origPanY + dy, zoom));
  };

  const endPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    dragStateRef.current.active = false;
    dragStateRef.current.pointerId = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleWheelZoomRef = useRef<(deltaY: number) => void>(() => {});
  handleWheelZoomRef.current = (deltaY: number) => {
    if (!imageInfo || isLoadingImage || isSaving) return;
    const delta = deltaY < 0 ? 0.14 : -0.14;
    handleZoomChange(zoom + delta);
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      handleWheelZoomRef.current(e.deltaY);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  const exportCroppedAvatar = async () => {
    if (!imageInfo || isSaving) return;
    setIsSaving(true);

    try {
      const { drawW, drawH } = getGeometry(zoom);
      const leftInStage = stageSize / 2 + pan.x - drawW / 2;
      const topInStage = stageSize / 2 + pan.y - drawH / 2;

      const encodeAtSize = (size: number, quality: number, mime: 'image/webp' | 'image/jpeg') => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas tidak tersedia di browser.');

        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const ratio = size / stageSize;
        ctx.drawImage(
          imageInfo.element,
          leftInStage * ratio,
          topInStage * ratio,
          drawW * ratio,
          drawH * ratio
        );

        return canvas.toDataURL(mime, quality);
      };

      // Adaptive compression so large >100MB camera originals produce a crisp small avatar payload
      const candidateSteps: Array<{ size: number; quality: number }> = [
        { size: TARGET_OUTPUT_SIZE, quality: 0.88 },
        { size: TARGET_OUTPUT_SIZE, quality: 0.78 },
        { size: TARGET_OUTPUT_SIZE, quality: 0.66 },
        { size: 384, quality: 0.75 },
        { size: 320, quality: 0.68 },
      ];

      let finalDataUrl = '';
      for (const step of candidateSteps) {
        const webpAttempt = encodeAtSize(step.size, step.quality, 'image/webp');
        const attempt = webpAttempt.startsWith('data:image/webp')
          ? webpAttempt
          : encodeAtSize(step.size, step.quality, 'image/jpeg');
        finalDataUrl = attempt;
        if (attempt.length <= TARGET_MAX_DATA_URL_BYTES) {
          break;
        }
      }

      if (!finalDataUrl) {
        finalDataUrl = encodeAtSize(320, 0.65, 'image/jpeg');
      }

      await onSave(finalDataUrl);
    } catch (err: any) {
      setLoadError(err?.message || 'Gagal memproses hasil potongan foto.');
    } finally {
      setIsSaving(false);
    }
  };

  const geom = getGeometry(zoom);
  const imgLeft = stageSize / 2 + pan.x - geom.drawW / 2;
  const imgTop = stageSize / 2 + pan.y - geom.drawH / 2;

  const previewSize = 64;
  const previewScaleRatio = previewSize / stageSize;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] my-auto overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3
              id="crop-modal-title"
              className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100"
            >
              Atur Foto Profil
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Geser posisi dan atur zoom agar wajah pas di tengah bingkai.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="p-5 space-y-4">
          <div className="flex flex-col items-center">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endPointerDrag}
              onPointerCancel={endPointerDrag}
              className={`relative w-64 h-64 sm:w-72 sm:h-72 rounded-2xl overflow-hidden bg-slate-900 select-none touch-none border border-slate-200 dark:border-slate-700 shadow-inner ${
                imageInfo && !isLoadingImage
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-default'
              }`}
            >
              {isLoadingImage && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300 text-xs">
                  <Loader2 className="w-6 h-6 animate-spin text-[#3B82F6]" />
                  <span>Memuat & mengoptimalkan foto...</span>
                </div>
              )}

              {!isLoadingImage && loadError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-rose-400 text-xs">
                  <span>{loadError}</span>
                </div>
              )}

              {!isLoadingImage && !loadError && imageInfo && (
                <>
                  <img
                    src={imageInfo.element.src}
                    alt={userName}
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: `${imgLeft}px`,
                      top: `${imgTop}px`,
                      width: `${geom.drawW}px`,
                      height: `${geom.drawH}px`,
                      maxWidth: 'none',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Circular Spotlight Crop Mask */}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/90"
                    style={{
                      boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
                    }}
                  />

                  {/* Subtle center alignment guides while dragging */}
                  {isDragging && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-full h-px bg-white/35" />
                      <div className="absolute h-full w-px bg-white/35" />
                    </div>
                  )}

                  {/* Corner drag hint badge */}
                  <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/65 text-[10px] font-semibold text-white/90 backdrop-blur-xs">
                    <Move className="w-3 h-3" />
                    <span>Geser foto</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Zoom Controls + Live Circular Preview */}
          {!loadError && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  disabled={isLoadingImage || isSaving || zoom <= MIN_ZOOM}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
                  title="Perkecil (Zoom Out)"
                  aria-label="Perkecil foto"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span>Zoom</span>
                    <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
                      {Math.round(zoom * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.02}
                    value={zoom}
                    disabled={isLoadingImage || isSaving}
                    onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                    aria-label="Atur tingkat zoom foto"
                    className="w-full accent-[#1D4ED8] cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  disabled={isLoadingImage || isSaving || zoom >= MAX_ZOOM}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
                  title="Perbesar (Zoom In)"
                  aria-label="Perbesar foto"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              {/* Precision Directional Controls + Live Result Preview */}
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2.5">
                  <div
                    className="relative w-16 h-16 rounded-full overflow-hidden ring-2 ring-[#1D4ED8]/30 dark:ring-slate-600 bg-slate-200 dark:bg-slate-800 shrink-0"
                    title="Pratinjau hasil foto profil"
                  >
                    {imageInfo && !isLoadingImage && (
                      <img
                        src={imageInfo.element.src}
                        alt="Pratinjau"
                        draggable={false}
                        style={{
                          position: 'absolute',
                          left: `${imgLeft * previewScaleRatio}px`,
                          top: `${imgTop * previewScaleRatio}px`,
                          width: `${geom.drawW * previewScaleRatio}px`,
                          height: `${geom.drawH * previewScaleRatio}px`,
                          maxWidth: 'none',
                        }}
                      />
                    )}
                  </div>
                  <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                    <span className="block font-bold text-slate-700 dark:text-slate-200">
                      Pratinjau Profil
                    </span>
                    <span>Otomatis dikompresi optimal</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleNudge(-12, 0)}
                    disabled={isLoadingImage || isSaving}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                    title="Geser foto ke kiri"
                    aria-label="Geser kiri"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudge(12, 0)}
                    disabled={isLoadingImage || isSaving}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                    title="Geser foto ke kanan"
                    aria-label="Geser kanan"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudge(0, -12)}
                    disabled={isLoadingImage || isSaving}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                    title="Geser foto ke atas"
                    aria-label="Geser atas"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudge(0, 12)}
                    disabled={isLoadingImage || isSaving}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                    title="Geser foto ke bawah"
                    aria-label="Geser bawah"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    disabled={isLoadingImage || isSaving}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                    title="Kembalikan ke tengah"
                    aria-label="Reset posisi dan zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={exportCroppedAvatar}
            disabled={isLoadingImage || Boolean(loadError) || isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1D4ED8] bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] hover:from-[#1E3A8A] hover:to-[#172e6e] text-white text-xs font-bold shadow-md shadow-[#1D4ED8]/25 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Foto</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
