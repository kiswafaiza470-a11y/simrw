export type PrimaryUserRole = 'admin' | 'pengurus_rw' | 'warga';

export type CanonicalUserRole = 'admin' | 'ketua_rw' | 'pengurus_rw' | 'ketua_rt' | 'warga';

export type UserRole =
  | PrimaryUserRole
  | 'ketua_rt'
  | 'ketua_rw'
  | 'sekretaris'
  | 'jumantik_lead'
  | 'pkk_lead'
  | 'keamanan_lead'
  | 'kebersihan_lead';

export const FIVE_ROLE_OPTIONS: { value: CanonicalUserRole; label: string; defaultTitle: string }[] = [
  { value: 'warga', label: 'Warga (warga)', defaultTitle: 'Warga Terdaftar' },
  { value: 'ketua_rt', label: 'Ketua RT (ketua_rt)', defaultTitle: 'Ketua RT' },
  { value: 'pengurus_rw', label: 'Pengurus RW (pengurus_rw)', defaultTitle: 'Pengurus RW 08' },
  { value: 'ketua_rw', label: 'Ketua RW (ketua_rw)', defaultTitle: 'Ketua RW 08' },
  { value: 'admin', label: 'Administrator (admin)', defaultTitle: 'Administrator Sistem' },
];

/**
 * Resolves the canonical 3-tier RBAC permission group strictly from the persisted database role field.
 * NEVER infers roles from email, display name, or client-supplied roleTitle.
 */
export function resolveRoleGroup(role?: string | null): PrimaryUserRole {
  const normalized = String(role || '').toLowerCase().trim();
  if (normalized === 'admin') return 'admin';
  if (
    normalized === 'pengurus_rw' ||
    normalized === 'ketua_rw' ||
    normalized === 'ketua_rt' ||
    normalized === 'sekretaris' ||
    normalized === 'jumantik_lead' ||
    normalized === 'pkk_lead' ||
    normalized === 'keamanan_lead' ||
    normalized === 'kebersihan_lead'
  ) {
    return 'pengurus_rw';
  }
  return 'warga';
}

export function isKetuaRtRole(role?: string | null): boolean {
  return String(role || '').toLowerCase().trim() === 'ketua_rt';
}

export function isKetuaRwRole(role?: string | null): boolean {
  return String(role || '').toLowerCase().trim() === 'ketua_rw';
}

export function normalizeRtCode(rt?: string | null): string {
  const raw = String(rt || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!raw || raw === 'SEMUA RT') return raw;
  const match = raw.match(/^(?:RT\s*)?0*(\d{1,2})$/);
  if (match) {
    return `RT ${String(Number(match[1])).padStart(2, '0')}`;
  }
  return raw;
}

export function getRoleDisplayLabel(role?: string | null): string {
  const normalized = String(role || '').toLowerCase().trim();
  if (normalized === 'admin') return 'Admin';
  if (normalized === 'ketua_rw') return 'Ketua RW';
  if (normalized === 'ketua_rt') return 'Ketua RT';
  if (normalized === 'pengurus_rw') return 'Pengurus RW';
  if (normalized === 'sekretaris') return 'Sekretaris RW';
  if (normalized === 'jumantik_lead') return 'Kader Jumantik';
  if (normalized === 'pkk_lead') return 'Pengurus PKK';
  if (normalized === 'keamanan_lead') return 'Seksi Keamanan';
  if (normalized === 'kebersihan_lead') return 'Seksi Kebersihan';
  return 'Warga';
}

export function getRoleGroupLabel(role?: string | null): string {
  const normalized = String(role || '').toLowerCase().trim();
  if (normalized === 'admin') return 'Administrator Sistem';
  if (normalized === 'ketua_rw') return 'Ketua RW';
  if (normalized === 'ketua_rt') return 'Ketua RT';
  const group = resolveRoleGroup(role);
  if (group === 'admin') return 'Administrator Sistem';
  if (group === 'pengurus_rw') return 'Pengurus RW';
  return 'Warga Terdaftar';
}

/**
 * Strict Admin-only check for User Management, Role Management, Audit Logs, and System Settings.
 */
export function canAccessUserManagement(user?: { role?: string | null } | null): boolean {
  if (!user) return false;
  return resolveRoleGroup(user.role) === 'admin';
}

export function isStaffOrAdmin(user?: { role?: string | null } | null): boolean {
  if (!user) return false;
  const group = resolveRoleGroup(user.role);
  return group === 'admin' || group === 'pengurus_rw';
}

export const ADMIN_ALLOWED_TABS = new Set([
  'dashboard',
  'users',
  'roles',
  'data-rw',
  'pengurus',
  'warga',
  'surat',
  'pembayaran',
  'pengaduan',
  'laporan',
  'activity-logs',
  'system-settings',
  'profile',
  // Operational detail tabs accessible from admin analytics/reports
  'keluarga',
  'jumantik',
  'dasawisma',
  'keamanan',
  'kebersihan',
  'aset',
  'evaluasi',
  'whatsapp',
  'pengumuman',
  'kegiatan',
  'aspirasi',
  'statistik',
  'notifikasi',
]);

export const PENGURUS_ALLOWED_TABS = new Set([
  'dashboard',
  'warga',
  'keluarga',
  'data-rw',
  'pengurus',
  'surat',
  'verifikasi-surat',
  'pembayaran',
  'pengaduan',
  'aspirasi',
  'pengumuman',
  'kegiatan',
  'aset',
  'laporan',
  'statistik',
  'profile',
  // Operational field modules accessible by Pengurus RW
  'jumantik',
  'dasawisma',
  'keamanan',
  'kebersihan',
  'evaluasi',
  'whatsapp',
  'notifikasi',
]);

export const WARGA_ALLOWED_TABS = new Set([
  'dashboard',
  'profile',
  'keluarga',
  'surat',
  'riwayat-surat',
  'pembayaran',
  'riwayat-pembayaran',
  'pengaduan',
  'aspirasi',
  'pengumuman',
  'kegiatan',
  'aset',
  'notifikasi',
  'pengaturan-akun',
]);

export function canAccessTab(user: { role?: string | null } | null | undefined, tab: string): boolean {
  if (!user) return false;
  const group = resolveRoleGroup(user.role);
  if (group === 'admin') return ADMIN_ALLOWED_TABS.has(tab);
  if (group === 'pengurus_rw') return PENGURUS_ALLOWED_TABS.has(tab);
  return WARGA_ALLOWED_TABS.has(tab);
}

export function resolveLandingModuleTab(
  user: { role?: string | null } | null | undefined,
  requestedTab: string
): string {
  if (!user) return requestedTab;
  if (canAccessTab(user, requestedTab)) return requestedTab;
  const group = resolveRoleGroup(user.role);
  if (group === 'warga') {
    if (requestedTab === 'warga') return 'keluarga';
    if (requestedTab === 'laporan') return 'riwayat-pembayaran';
    if (requestedTab === 'statistik') return 'dashboard';
  }
  return 'dashboard';
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  roleTitle: string;
  phone: string;
  email: string;
  rtNumber: string;
  avatarUrl?: string;
  status?: 'active' | 'inactive';
  mustChangePassword?: boolean;
  createdAt?: string;
}

export interface RTUnitRecord {
  id: string;
  nomorRT: string;
  ketuaRT: string;
  noHpKetua: string;
  sekretarisRT?: string;
  jumlahKKTarget: number;
  jumlahWargaTerdata: number;
  alamatSekretariat: string;
  statusPos: 'Aktif' | 'Dalam Pembinaan';
  catatan: string;
}

export interface KeluargaAnggota {
  nama: string;
  nik: string;
  hubungan: 'Kepala Keluarga' | 'Istri' | 'Anak' | 'Orang Tua' | 'Lainnya';
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  statusAktif: 'Aktif' | 'Pindah';
}

export interface KeluargaRecord {
  id: string;
  noKK: string;
  kepalaKeluarga: string;
  rt: string;
  alamat: string;
  noHp: string;
  jumlahAnggota: number;
  anggota: KeluargaAnggota[];
  statusEkonomi: 'Reguler' | 'Pra-Sejahtera' | 'Mandiri';
  ownerUserId?: string;
  updatedAt?: string;
}

export interface WargaRecord {
  id: string;
  nik: string;
  noKK: string;
  namaLengkap: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  tempatLahir?: string;
  tanggalLahir?: string;
  rt: string;
  alamat: string;
  noHp: string;
  pekerjaan: string;
  statusTinggal: 'Tetap' | 'Kontrak' | 'Musiman';
  statusKependudukan: 'Aktif' | 'Pindah' | 'Meninggal';
  ownerUserId?: string;
  createdAt?: string;
}

export interface PengajuanSuratRecord {
  id: string;
  nomorSurat?: string;
  jenisSurat:
    | 'Surat Pengantar KTP / KK'
    | 'Surat Keterangan Domisili'
    | 'Surat Keterangan Usaha (SKU)'
    | 'Surat Keterangan Tidak Mampu'
    | 'Surat Pengantar Nikah / KUA'
    | 'Surat Keterangan Lainnya';
  keperluan: string;
  userId: string;
  namaPemohon: string;
  nikPemohon: string;
  rt: string;
  noHpPemohon: string;
  status: 'Menunggu Verifikasi' | 'Diproses' | 'Disetujui' | 'Ditolak';
  catatanVerifikator?: string;
  verifikatorNama?: string;
  tanggalPengajuan: string;
  tanggalVerifikasi?: string;
}

export type PembayaranKategori =
  | 'Iuran Kebersihan'
  | 'Iuran Keamanan'
  | 'Iuran Kas RW'
  | 'Iuran Kegiatan'
  | 'Iuran Sosial'
  | 'Iuran Lainnya'
  // Legacy aliases preserved for existing records
  | 'Iuran Kebersihan & Keamanan'
  | 'Kas Pembangunan RW'
  | 'Dana Sosial & Kematian'
  | 'Iuran Kegiatan Warga';

export type PembayaranStatus =
  | 'Belum Dibayar'
  | 'Menunggu Pembayaran'
  | 'Sedang Diproses'
  | 'Lunas'
  | 'Kedaluwarsa'
  | 'Gagal'
  | 'Dibatalkan'
  // Legacy aliases normalized seamlessly
  | 'Belum Lunas'
  | 'Menunggu Konfirmasi'
  | 'Ditolak';

export type DigitalPaymentMethod = 'QRIS' | 'Virtual Account' | 'E-Wallet';

export interface PaymentMethodOption {
  id: string;
  method: DigitalPaymentMethod;
  channel: string;
  label: string;
  description: string;
  providers: ('simulasi' | 'midtrans' | 'xendit')[];
  isActive: boolean;
}

export interface PaymentTransactionRecord {
  id: string;
  transactionCode: string;
  billId: string;
  userId: string;
  namaWarga: string;
  noKK?: string;
  rt: string;
  kategori: string;
  judulTagihan: string;
  periode: string;
  nominal: number;
  paymentMethod: DigitalPaymentMethod;
  paymentChannel: string;
  gatewayProvider: 'simulasi' | 'midtrans' | 'xendit';
  gatewayTransactionId: string;
  gatewayOrderId: string;
  isSimulation?: boolean;
  simulationNote?: string;
  paymentUrl?: string;
  snapToken?: string;
  qrString?: string;
  qrImageUrl?: string;
  vaNumber?: string;
  vaBank?: string;
  billerCode?: string;
  billKey?: string;
  status: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Berhasil' | 'Kedaluwarsa' | 'Gagal';
  expiresAt?: string;
  paidAt?: string;
  webhookVerified: boolean;
  receiptNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IuranMasterRecord {
  id: string;
  namaIuran: string;
  kategori: PembayaranKategori | string;
  nominal: number;
  periode: string;
  tanggalJatuhTempo: string;
  targetMode: string;
  rtTarget?: string;
  totalTagihan: number;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface RiwayatPembayaranRecord {
  id: string;
  billId: string;
  transactionId: string;
  transactionCode: string;
  receiptNumber: string;
  userId: string;
  namaWarga: string;
  noKK?: string;
  rt: string;
  kategori: string;
  judulTagihan: string;
  periode: string;
  nominal: number;
  metodePembayaran: string;
  channelPembayaran: string;
  status: 'Berhasil';
  keterangan: string;
  paidAt: string;
  createdAt: string;
}

export interface PaymentGatewayStatus {
  configured: boolean;
  activeProvider: 'simulasi' | 'midtrans' | 'xendit' | null;
  mode: 'simulation' | 'sandbox' | 'production';
  simulationReady?: boolean;
  providers: {
    midtrans: {
      configured: boolean;
      hasServerKey: boolean;
      hasClientKey: boolean;
      isProduction: boolean;
      webhookUrl: string;
    };
    xendit: {
      configured: boolean;
      hasSecretKey: boolean;
      hasWebhookToken: boolean;
      isProduction: boolean;
      webhookUrl: string;
    };
  };
  missingEnvVars: string[];
}

export interface PaymentReceiptData {
  receiptNumber: string;
  transactionCode: string;
  gatewayTransactionId: string;
  gatewayProvider: string;
  isSimulation?: boolean;
  simulationNote?: string;
  namaWarga: string;
  noKK?: string;
  rt: string;
  jenisIuran: string;
  judulTagihan: string;
  periode: string;
  nominal: number;
  metodePembayaran: string;
  channelPembayaran?: string;
  paidAt: string;
  statusLabel: string;
  systemIdentity: {
    appName: string;
    rwCode: string;
    kelurahan: string;
    kecamatan: string;
    kota: string;
  };
}

export interface PembayaranIuranRecord {
  id: string;
  billGroupId?: string;
  judulTagihan: string;
  kategori: PembayaranKategori;
  periode: string;
  nominal: number;
  userId: string;
  namaWarga: string;
  noKK?: string;
  rt: string;
  status: PembayaranStatus;
  metodePembayaran?: DigitalPaymentMethod | string;
  channelPembayaran?: string;
  referensiBayar?: string;
  gatewayProvider?: 'simulasi' | 'midtrans' | 'xendit' | string;
  gatewayTransactionId?: string;
  activeTransactionId?: string;
  catatanPembayaran?: string;
  tanggalJatuhTempo: string;
  tanggalBayar?: string;
  waktuBayar?: string;
  receiptNumber?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  createdByUserId?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
  diverifikasiOleh?: string;
}

export interface PengaduanRecord {
  id: string;
  tipe: 'Pengaduan' | 'Aspirasi';
  kategori: 'Keamanan' | 'Kebersihan' | 'Infrastruktur' | 'Pelayanan Administrasi' | 'Kesehatan & Lingkungan' | 'Sosial';
  judul: string;
  deskripsi: string;
  lokasi: string;
  rt: string;
  userId: string;
  namaPelapor: string;
  status: 'Baru' | 'Ditindaklanjuti' | 'Selesai' | 'Ditolak';
  tanggapanPengurus?: string;
  ditanganiOleh?: string;
  fotoUrl?: string;
  tanggal: string;
  updatedAt?: string;
}

export interface PengumumanRecord {
  id: string;
  judul: string;
  isi: string;
  kategori: 'Resmi RW' | 'Kesehatan' | 'Keamanan' | 'Kebersihan' | 'Sosial';
  prioritas: 'Normal' | 'Penting' | 'Darurat';
  penulisNama: string;
  penulisRole: string;
  status: 'Aktif' | 'Arsip';
  tanggal: string;
}

export interface KegiatanRecord {
  id: string;
  judul: string;
  deskripsi: string;
  kategori: 'Kerja Bakti' | 'Rapat RW' | 'Posyandu & Kesehatan' | 'Siskamling' | 'Sosial & Keagamaan';
  tanggal: string;
  waktu: string;
  lokasi: string;
  rtTerkait: string;
  penanggungJawab: string;
  status: 'Akan Datang' | 'Berlangsung' | 'Selesai';
}

export interface ActivityLogRecord {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: 'LOGIN' | 'REGISTER' | 'CREATE' | 'UPDATE' | 'DELETE' | 'BATCH_DELETE' | 'VERIFY' | 'ROLE_CHANGE' | 'STATUS_CHANGE' | 'SETTINGS_UPDATE';
  module: string;
  description: string;
  targetId?: string;
}

export interface SystemSettings {
  appName: string;
  rwCode: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  allowPublicRegistration: boolean;
  maintenanceMode: boolean;
  enableRealtimeNotifications: boolean;
  enableWargaSurat: boolean;
  enableWargaIuran: boolean;
  enableWargaPengaduan: boolean;
  retentionDaysLogs: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PengurusRW {
  id: string;
  nama: string;
  jabatan: string;
  roleType?: 'Ketua RW' | 'Wakil Ketua RW' | 'Sekretaris' | 'Bendahara' | 'Jumantik' | 'Dasawisma' | 'Karang Taruna' | 'Seksi Keamanan' | 'Seksi Kebersihan' | 'Seksi Aset' | 'Lainnya';
  rt: string;
  noHp: string;
  email: string;
  periode: string;
  statusKeaktifan: 'Aktif' | 'Cuti' | 'Purna';
  tanggalPelantikan: string;
  tugasUtama: string;
  kehadiranRapatPersen: number;
}

export interface JumantikRecord {
  id: string;
  tanggal: string;
  rt: string;
  petugasJumantik: string;
  kepalaKeluarga: string;
  alamat: string;
  temuanJentik: boolean;
  lokasiJentik: string[];
  tindakan: string;
  statusRumah: 'Bebas Jentik' | 'Positif Jentik';
  catatan: string;
  fotoTerkait?: string;
  timestamp: number;
}

export interface DasawismaRecord {
  id: string;
  namaKelompok: string;
  rt: string;
  ketuaDasawisma: string;
  noHpKetua: string;
  jumlahKK: number;
  jumlahJiwa: number;
  jumlahBalita: number;
  balitaStuntingRisk: number;
  jumlahLansia: number;
  jumlahIbuHamil: number;
  jumlahWUS: number;
  pemilikanJambanSehat: number;
  tempatSampahTerpilah: number;
  pemanfaatanPekarangan: string;
  kegiatanAktif: string[];
  bulanLaporan: string;
  catatan: string;
}

export interface KeamananRecord {
  id: string;
  namaPetugas: string;
  regu: string;
  shift: 'Pagi (07:00 - 15:00)' | 'Sore (15:00 - 23:00)' | 'Malam (23:00 - 07:00)';
  lokasiPos: string;
  tanggal: string;
  statusKehadiran: 'Hadir' | 'Izin' | 'Sakit' | 'Patroli';
  kondisiKeamanan: 'Aman Terkendali' | 'Peringatan Portal' | 'Tamu Wajib Lapor' | 'Insiden Diselesaikan';
  catatanPatroli: string;
  noHp: string;
  kelengkapanJaga: string[];
}

export interface KebersihanRecord {
  id: string;
  namaPetugas: string;
  armada: string;
  ruteJalur: string;
  tanggal: string;
  statusPelaksanaan: 'Selesai Diangkut' | 'Sedang Berjalan' | 'Jadwal Sore' | 'Kendala Armada';
  volumeSampahEst: number; // in kg
  kondisiTPS: 'Normal (<50%)' | 'Padat (75%)' | 'Overload (>90%)';
  catatan: string;
  noHp: string;
}

export interface AsetRW {
  id: string;
  kodeAset: string;
  namaBarang: string;
  kategori: 'Tenda & Terpal' | 'Kursi & Meja' | 'Sound System' | 'Alat Kebersihan' | 'Alat Keamanan & Ronda' | 'Fasum & Olahraga';
  jumlahTotal: number;
  jumlahTersedia: number;
  kondisi: 'Sangat Baik' | 'Baik' | 'Perlu Perbaikan' | 'Rusak';
  lokasiSimpan: string;
  penanggungJawab: string;
  deskripsi: string;
}

export interface PeminjamanAset {
  id: string;
  asetId: string;
  namaAset: string;
  namaPeminjam: string;
  rtPeminjam: string;
  noHpPeminjam: string;
  tanggalPinjam: string;
  tanggalKembali: string;
  jumlahPinjam: number;
  statusPeminjaman: 'Menunggu Persetujuan' | 'Disetujui' | 'Sedang Digunakan' | 'Dikembalikan' | 'Ditolak';
  keperluanKegiatan: string;
  catatanPersetujuan?: string;
  createdByUserId?: string;
  createdAt: string;
}

export interface EvaluasiKinerja {
  id: string;
  nama: string;
  roleTipe: 'Pengurus RW' | 'Kader Jumantik' | 'Kader Dasawisma' | 'Petugas Keamanan' | 'Petugas Kebersihan';
  rt?: string;
  periodeBulan: string;
  targetBulanan: string;
  capaian: string;
  nilaiKedisiplinan: number; // 0-100
  nilaiKualitasKerja: number; // 0-100
  nilaiInisiatifRespon: number; // 0-100
  nilaiKepuasanWarga: number; // 0-100
  skorAkhir: number;
  predikat: 'Teladan (A+)' | 'Sangat Baik (A)' | 'Baik (B)' | 'Cukup (C)' | 'Perlu Pembinaan (D)';
  catatanEvaluasi: string;
  dievaluasiOleh: string;
}

export interface PushNotificationItem {
  id: string;
  judul: string;
  pesan: string;
  kategori: 'Bahaya/Darurat' | 'Jumantik' | 'Keamanan' | 'Kebersihan' | 'Aset' | 'Umum';
  tingkat: 'warning' | 'info' | 'critical' | 'success';
  waktu: string;
  dibaca: boolean;
  linkTab?: string;
  eventKey?: string;
  targetRoles?: string[];
  targetUserId?: string;
  actorId?: string;
  createdAt?: string;
}

export type RealtimeConnectionStatus = 'connected' | 'connecting' | 'reconnecting' | 'disconnected';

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

export interface SyncQueueItem {
  id: string;
  aksi: 'CREATE' | 'UPDATE' | 'DELETE';
  entitas: string;
  deskripsi: string;
  waktu: string;
  endpoint?: string;
  recordId?: string;
  payload?: any;
}

export interface LaporanConfig {
  nomorRW: string; // [RW_ID]
  managementTitle?: string; // [MANAGEMENT_TITLE]
  locationText?: string; // [LOCATION_TEXT]
  kelurahan: string;
  kecamatan: string;
  kota: string; // [CITY]
  namaKetuaRW: string;
  namaSekretarisRW: string;
  nipSekretaris: string;
  alamatSekretariat: string; // [ADDRESS_DETAIL]
  kontakSekretariat: string; // [CONTACT_INFO]
  nomorSurat: string;
  periodeBulan: string;
  tanggalSurat: string;
  mainReportTitle?: string; // [MAIN_REPORT_TITLE]
  reportNumberFull?: string; // [REPORT_NUMBER_FULL]
  periodFull?: string; // [PERIOD_FULL]
  useTemplateVariables?: boolean;
}

export type ReportConfig = LaporanConfig;
