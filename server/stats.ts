import { dbService, SafeUser } from './db.js';
import { filterRecordsForViewer, isKetuaRtRole, normalizeRtCode } from './rbac.js';

export interface PublicStats {
  totalRTCount: number;
  totalKKCount: number;
  totalJiwaCount: number;
  totalJumantik: number;
  bebasJentikCount: number;
  positifJentikCount: number;
  abjPercent: string;
  abjNumeric: number;
  registeredUsersCount: number;
  totalActiveAssets: number;
  totalUnitAset: number;
  totalAsetTersedia: number;
  securityReadiness: number;
  activePosRondaCount: number;
  updatedAt: string;
}

export function computePublicStats(): PublicStats {
  const pengurus = dbService.getAll('pengurus');
  const jumantik = dbService.getAll('jumantik');
  const dasawisma = dbService.getAll('dasawisma');
  const keamanan = dbService.getAll('keamanan');
  const aset = dbService.getAll('aset');
  const registeredUsersCount = dbService.getUserCount();

  const normalizeRT = (val: unknown): string | null => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (!trimmed || trimmed.toLowerCase() === 'semua rt') return null;
    return trimmed;
  };

  const uniqueRTs = new Set<string>();
  for (const p of pengurus) {
    if (p?.statusKeaktifan !== 'Purna') {
      const rt = normalizeRT(p?.rt);
      if (rt) uniqueRTs.add(rt);
    }
  }
  for (const j of jumantik) {
    const rt = normalizeRT(j?.rt);
    if (rt) uniqueRTs.add(rt);
  }
  for (const d of dasawisma) {
    const rt = normalizeRT(d?.rt);
    if (rt) uniqueRTs.add(rt);
  }

  const totalRTCount = uniqueRTs.size;
  const totalKKCount = dasawisma.reduce((sum: number, d: any) => sum + (Number(d?.jumlahKK) || 0), 0);
  const totalJiwaCount = dasawisma.reduce((sum: number, d: any) => sum + (Number(d?.jumlahJiwa) || 0), 0);

  const totalJumantik = jumantik.length;
  const bebasJentikCount = jumantik.filter((j: any) => !j?.temuanJentik).length;
  const positifJentikCount = totalJumantik - bebasJentikCount;
  const abjNumeric = totalJumantik > 0 ? Number(((bebasJentikCount / totalJumantik) * 100).toFixed(1)) : 0;
  const abjPercent = abjNumeric.toFixed(1);

  const totalActiveAssets = aset.length;
  const totalUnitAset = aset.reduce((sum: number, a: any) => sum + (Number(a?.jumlahTotal) || 0), 0);
  const totalAsetTersedia = aset.reduce((sum: number, a: any) => sum + (Number(a?.jumlahTersedia) || 0), 0);

  const securityActiveCount = keamanan.filter(
    (k: any) => k?.statusKehadiran === 'Hadir' || k?.statusKehadiran === 'Patroli'
  ).length;
  const securityReadiness = keamanan.length > 0 ? Math.round((securityActiveCount / keamanan.length) * 100) : 100;
  const activePosRondaCount = new Set(keamanan.map((k: any) => k?.lokasiPos).filter(Boolean)).size || keamanan.length;

  return {
    totalRTCount,
    totalKKCount,
    totalJiwaCount,
    totalJumantik,
    bebasJentikCount,
    positifJentikCount,
    abjPercent,
    abjNumeric,
    registeredUsersCount,
    totalActiveAssets,
    totalUnitAset,
    totalAsetTersedia,
    securityReadiness,
    activePosRondaCount,
    updatedAt: new Date().toISOString(),
  };
}

export function computeDashboardAnalytics(viewer?: SafeUser) {
  const isKetuaRT = Boolean(viewer && isKetuaRtRole(viewer.role));
  const viewerRt = viewer?.rtNumber ? normalizeRtCode(viewer.rtNumber) : '';
  const scopeRt = isKetuaRT && viewerRt && viewerRt !== 'SEMUA RT' ? viewerRt : null;

  const allRTs = scopeRt
    ? [scopeRt]
    : Array.from({ length: 17 }, (_, i) => `RT ${String(i + 1).padStart(2, '0')}`);

  const jumantikRaw = dbService.getAll('jumantik');
  const dasawismaRaw = dbService.getAll('dasawisma');
  const keamanan = dbService.getAll('keamanan');
  const kebersihan = dbService.getAll('kebersihan');
  const aset = dbService.getAll('aset');
  const pengurusRaw = dbService.getAll('pengurus');

  const jumantik = viewer ? filterRecordsForViewer(viewer, 'jumantik', jumantikRaw) : jumantikRaw;
  const dasawisma = viewer ? filterRecordsForViewer(viewer, 'dasawisma', dasawismaRaw) : dasawismaRaw;
  const pengurus = scopeRt ? pengurusRaw.filter((p: any) => normalizeRtCode(p?.rt) === scopeRt) : pengurusRaw;

  const rtBreakdown = allRTs.map((rt) => {
    const jList = jumantik.filter((j: any) => j.rt === rt);
    const jTotal = jList.length;
    const jPos = jList.filter((j: any) => j.temuanJentik).length;
    const jNeg = jTotal - jPos;
    const abj = jTotal > 0 ? Number(((jNeg / jTotal) * 100).toFixed(1)) : 100;

    const dList = dasawisma.filter((d: any) => d.rt === rt);
    const totalKK = dList.reduce((acc: number, curr: any) => acc + (curr.jumlahKK || 0), 0);
    const totalJiwa = dList.reduce((acc: number, curr: any) => acc + (curr.jumlahJiwa || 0), 0);
    const totalBalita = dList.reduce((acc: number, curr: any) => acc + (curr.jumlahBalita || 0), 0);
    const totalLansia = dList.reduce((acc: number, curr: any) => acc + (curr.jumlahLansia || 0), 0);
    const totalStuntingRisk = dList.reduce((acc: number, curr: any) => acc + (curr.balitaStuntingRisk || 0), 0);

    const kList = keamanan.filter((k: any) => k.lokasiPos?.includes(rt));
    const kAman = kList.every((k: any) => k.kondisiKeamanan === 'Aman Terkendali');

    let status: 'safe' | 'warning' | 'danger' = 'safe';
    let alertReason = 'Wilayah Kondusif & Bebas Jentik';
    if (jPos > 1 || (jTotal > 0 && abj < 90)) {
      status = 'danger';
      alertReason = `${jPos} Positif Jentik (Waspada DBD)`;
    } else if (jPos === 1 || (jTotal > 0 && abj < 95) || totalStuntingRisk > 0 || !kAman) {
      status = 'warning';
      alertReason =
        jPos === 1
          ? '1 Positif Jentik Terpantau'
          : totalStuntingRisk > 0
          ? 'Balita Perlu PMT'
          : 'Perhatian Kamtibmas';
    }

    return {
      rt,
      status,
      alertReason,
      abj,
      totalRumahDiperiksa: jTotal,
      positifJentik: jPos,
      totalKK,
      totalJiwa,
      totalBalita,
      totalLansia,
      totalStuntingRisk,
      petugasAktif: pengurus.filter((p: any) => p.rt === rt).length,
    };
  });

  const totalKKAll = dasawisma.reduce((acc: number, curr: any) => acc + (curr.jumlahKK || 0), 0);
  const totalJiwaAll = dasawisma.reduce((acc: number, curr: any) => acc + (curr.jumlahJiwa || 0), 0);
  const totalBalitaAll = dasawisma.reduce((acc: number, curr: any) => acc + (curr.jumlahBalita || 0), 0);
  const totalLansiaAll = dasawisma.reduce((acc: number, curr: any) => acc + (curr.jumlahLansia || 0), 0);
  const totalIbuHamilAll = dasawisma.reduce((acc: number, curr: any) => acc + (curr.jumlahIbuHamil || 0), 0);

  const totalJumantik = jumantik.length;
  const jumantikBebas = jumantik.filter((j: any) => !j.temuanJentik).length;
  const abjTotal = totalJumantik > 0 ? Number(((jumantikBebas / totalJumantik) * 100).toFixed(1)) : 100;

  const totalSampah = kebersihan.reduce((acc: number, curr: any) => acc + (curr.volumeSampahEst || 0), 0);
  const totalAset = aset.reduce((acc: number, curr: any) => acc + (curr.jumlahTotal || 0), 0);
  const totalTersedia = aset.reduce((acc: number, curr: any) => acc + (curr.jumlahTersedia || 0), 0);

  const securityActiveCount = keamanan.filter(
    (k: any) => k.statusKehadiran === 'Hadir' || k.statusKehadiran === 'Patroli'
  ).length;
  const securityReadiness = keamanan.length > 0 ? Math.round((securityActiveCount / keamanan.length) * 100) : 100;

  const allUsers = dbService.getAllUsers();
  const users = scopeRt ? allUsers.filter((u) => normalizeRtCode(u.rtNumber) === scopeRt) : allUsers;

  const suratList = viewer
    ? filterRecordsForViewer(viewer, 'pengajuan_surat', dbService.getAll('pengajuan_surat'))
    : dbService.getAll('pengajuan_surat');
  const pengaduanList = viewer
    ? filterRecordsForViewer(viewer, 'pengaduan', dbService.getAll('pengaduan'))
    : dbService.getAll('pengaduan');
  const iuranList = viewer
    ? filterRecordsForViewer(viewer, 'pembayaran_iuran', dbService.getAll('pembayaran_iuran'))
    : dbService.getAll('pembayaran_iuran');
  const kegiatanList = viewer
    ? filterRecordsForViewer(viewer, 'kegiatan', dbService.getAll('kegiatan'))
    : dbService.getAll('kegiatan');

  const usersByRole = users.reduce(
    (acc, u) => {
      const r = String(u.role || '').toLowerCase();
      if (r === 'admin') acc.admin += 1;
      else if (r === 'warga') acc.warga += 1;
      else acc.pengurus_rw += 1;
      return acc;
    },
    { admin: 0, pengurus_rw: 0, warga: 0 }
  );

  const suratByStatus = suratList.reduce(
    (acc: Record<string, number>, s: any) => {
      const st = s?.status || 'Menunggu Verifikasi';
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    },
    {}
  );

  const pengaduanByCategory = pengaduanList.reduce(
    (acc: Record<string, number>, p: any) => {
      const kat = p?.kategori || 'Lainnya';
      acc[kat] = (acc[kat] || 0) + 1;
      return acc;
    },
    {}
  );

  const iuranSummary = iuranList.reduce(
    (acc: { totalTagihan: number; totalLunas: number; totalBelumLunas: number; nominalLunas: number; nominalOutstanding: number }, b: any) => {
      acc.totalTagihan += 1;
      const nom = Number(b?.nominal || 0);
      if (b?.status === 'Lunas') {
        acc.totalLunas += 1;
        acc.nominalLunas += nom;
      } else if (b?.status !== 'Dibatalkan') {
        acc.totalBelumLunas += 1;
        acc.nominalOutstanding += nom;
      }
      return acc;
    },
    { totalTagihan: 0, totalLunas: 0, totalBelumLunas: 0, nominalLunas: 0, nominalOutstanding: 0 }
  );

  const kegiatanSummary = kegiatanList.reduce(
    (acc: Record<string, number>, k: any) => {
      const st = k?.status || 'Akan Datang';
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    },
    {}
  );

  return {
    kpis: {
      totalKK: totalKKAll,
      totalJiwa: totalJiwaAll,
      totalBalita: totalBalitaAll,
      totalLansia: totalLansiaAll,
      totalIbuHamil: totalIbuHamilAll,
      abjTotal,
      totalJumantik,
      positifJentikTotal: totalJumantik - jumantikBebas,
      totalSampah,
      totalAset,
      totalTersedia,
      securityReadiness,
    },
    usersByRole,
    suratByStatus,
    pengaduanByCategory,
    iuranSummary,
    kegiatanSummary,
    rtBreakdown,
    lastUpdated: new Date().toISOString(),
  };
}
