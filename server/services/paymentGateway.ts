import crypto from 'crypto';
import type {
  DigitalPaymentMethod,
  PaymentGatewayStatus,
  PembayaranIuranRecord,
} from '../../src/types/index.js';
import type { SafeUser } from '../db.js';

export class GatewayConfigError extends Error {
  code = 'GATEWAY_NOT_CONFIGURED';
  missingEnvVars: string[];

  constructor(message: string, missingEnvVars: string[]) {
    super(message);
    this.name = 'GatewayConfigError';
    this.missingEnvVars = missingEnvVars;
  }
}

export class GatewayApiError extends Error {
  code = 'GATEWAY_API_ERROR';
  httpStatus: number;
  gatewayPayload?: unknown;

  constructor(message: string, httpStatus = 502, gatewayPayload?: unknown) {
    super(message);
    this.name = 'GatewayApiError';
    this.httpStatus = httpStatus;
    this.gatewayPayload = gatewayPayload;
  }
}

export interface GatewayCreateResult {
  gatewayProvider: 'simulasi';
  gatewayTransactionId: string;
  gatewayOrderId: string;
  isSimulation: boolean;
  simulationNote: string;
  paymentUrl?: string;
  qrString?: string;
  qrImageUrl?: string;
  vaNumber?: string;
  vaBank?: string;
  billerCode?: string;
  billKey?: string;
  expiresAt?: string;
  status: 'Menunggu Pembayaran' | 'Sedang Diproses';
}

export interface NormalizedGatewayStatus {
  transactionStatus: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Berhasil' | 'Kedaluwarsa' | 'Gagal';
  billStatus: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Lunas' | 'Kedaluwarsa' | 'Gagal';
  paidAt?: string;
  gatewayTransactionId?: string;
  grossAmount?: number;
  paymentType?: string;
}

/**
 * Standalone Digital Payment Simulation Status (Zero Midtrans / External Key Dependencies)
 */
export function getGatewayStatus(_baseUrlFallback?: string): PaymentGatewayStatus {
  return {
    configured: true,
    activeProvider: 'simulasi',
    mode: 'simulation',
    simulationReady: true,
    providers: {
      midtrans: {
        configured: false,
        hasServerKey: false,
        hasClientKey: false,
        isProduction: false,
        webhookUrl: '',
      },
      xendit: {
        configured: false,
        hasSecretKey: false,
        hasWebhookToken: false,
        isProduction: false,
        webhookUrl: '',
      },
    },
    missingEnvVars: [],
  };
}

function createSimulatedGatewayTransaction(params: {
  transactionCode: string;
  bill: PembayaranIuranRecord;
  user: SafeUser;
  method: DigitalPaymentMethod;
  channel: string;
}): GatewayCreateResult {
  const ch = params.channel.toLowerCase().trim();
  const grossAmount = Math.round(Number(params.bill.nominal));
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const digest = crypto
    .createHash('sha256')
    .update(`${params.transactionCode}:${params.bill.id}:${params.user.id}`)
    .digest('hex');
  const numericTail = String(parseInt(digest.slice(0, 10), 16)).padStart(10, '0').slice(0, 10);

  if (params.method === 'QRIS' || ch === 'qris') {
    const qrPayload = [
      '000201',
      '010212',
      `26580014ID.SIMRW08.SIM011893600008${numericTail}`,
      '52048999',
      '5303360',
      `540${String(grossAmount).length}${grossAmount}`,
      '5802ID',
      '5922SIM-RW 08 (SIMULASI)',
      '6010KOTA DEPOK',
      `62240120${params.transactionCode.slice(-16)}`,
      '6304SIMU',
    ].join('');

    return {
      gatewayProvider: 'simulasi',
      gatewayTransactionId: `SIM-QRIS-${digest.slice(0, 10).toUpperCase()}`,
      gatewayOrderId: params.transactionCode,
      isSimulation: true,
      simulationNote: 'QRIS SIMULASI — TIDAK DAPAT DIGUNAKAN UNTUK TRANSAKSI UANG SUNGGUHAN.',
      qrString: qrPayload,
      expiresAt,
      status: 'Menunggu Pembayaran',
    };
  }

  if (params.method === 'Virtual Account') {
    const bankCodeMap: Record<string, { prefix: string; bank: string }> = {
      bca: { prefix: '88081', bank: 'BCA (Simulasi)' },
      bca_va: { prefix: '88081', bank: 'BCA (Simulasi)' },
      bni: { prefix: '88082', bank: 'BNI (Simulasi)' },
      bni_va: { prefix: '88082', bank: 'BNI (Simulasi)' },
      bri: { prefix: '88083', bank: 'BRI / BRIVA (Simulasi)' },
      bri_va: { prefix: '88083', bank: 'BRI / BRIVA (Simulasi)' },
      mandiri: { prefix: '88084', bank: 'Mandiri VA (Simulasi)' },
      mandiri_va: { prefix: '88084', bank: 'Mandiri VA (Simulasi)' },
    };
    const bankInfo = bankCodeMap[ch] || { prefix: '88080', bank: `${ch.toUpperCase()} (Simulasi)` };
    const vaNumber = `${bankInfo.prefix}${numericTail}`;

    return {
      gatewayProvider: 'simulasi',
      gatewayTransactionId: `SIM-VA-${digest.slice(0, 10).toUpperCase()}`,
      gatewayOrderId: params.transactionCode,
      isSimulation: true,
      simulationNote: 'PEMBAYARAN SIMULASI (Virtual Account) — Tidak menggunakan transaksi uang sungguhan.',
      vaNumber,
      vaBank: bankInfo.bank,
      ...(ch.includes('mandiri') ? { billerCode: '70008 (SIMULASI)', billKey: vaNumber } : {}),
      expiresAt,
      status: 'Menunggu Pembayaran',
    };
  }

  // E-Wallet (Simulasi)
  const walletLabel = ch.toUpperCase();
  return {
    gatewayProvider: 'simulasi',
    gatewayTransactionId: `SIM-EW-${digest.slice(0, 10).toUpperCase()}`,
    gatewayOrderId: params.transactionCode,
    isSimulation: true,
    simulationNote: `PEMBAYARAN SIMULASI (E-Wallet ${walletLabel}) — Tidak menggunakan transaksi uang sungguhan.`,
    billKey: `EW-${walletLabel}-${numericTail.slice(0, 8)}`,
    vaBank: `${walletLabel} (Simulasi)`,
    expiresAt,
    status: 'Menunggu Pembayaran',
  };
}

/**
 * Generates an independent simulation payment transaction (QRIS Simulasi Mandiri / VA / E-Wallet)
 * without calling Midtrans or requiring any external API keys.
 */
export async function createGatewayTransaction(params: {
  transactionCode: string;
  bill: PembayaranIuranRecord;
  user: SafeUser;
  method: DigitalPaymentMethod;
  channel: string;
  preferredProvider?: 'simulasi' | 'midtrans' | 'xendit';
  baseUrl?: string;
}): Promise<GatewayCreateResult> {
  const grossAmount = Math.round(Number(params.bill.nominal));
  if (!Number.isFinite(grossAmount) || grossAmount < 1000) {
    throw new GatewayApiError('Nominal tagihan tidak valid untuk transaksi (minimum Rp 1.000).', 400);
  }

  return createSimulatedGatewayTransaction({
    transactionCode: params.transactionCode,
    bill: params.bill,
    user: params.user,
    method: params.method,
    channel: params.channel,
  });
}
