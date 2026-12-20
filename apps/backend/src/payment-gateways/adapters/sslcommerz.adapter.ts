import { createHash } from 'crypto';
import {
  GatewayError,
  type CreatePaymentInput,
  type CreatePaymentResult,
  type GatewayContext,
  type PaymentGatewayAdapter,
  type RemoteStatus,
  type TestOutcome,
  type VerifiedWebhook,
} from './adapter';
import { gatewayFetch } from './http';
import { fromMinor, toMinor } from '../money';
import { safeEqual } from './signature';

const hostFor = (mode: 'TEST' | 'LIVE') =>
  mode === 'LIVE'
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';

const form = (pairs: [string, string][]) =>
  pairs
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

const md5 = (s: string) => createHash('md5').update(s).digest('hex');

interface SslInitResponse {
  status?: string;
  failedreason?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
}

interface SslValidationItem {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string;
  store_amount?: string;
  currency?: string;
  bank_tran_id?: string;
  error?: string;
}

interface SslMerchantQueryResponse {
  APIConnect?: string;
  no_of_trans_found?: number;
  element?: SslValidationItem[];
  failedreason?: string;
  status?: string;
}

function parseSslBody(rawBody: string): Record<string, string> {
  const trimmed = rawBody.trim();
  if (trimmed.startsWith('{')) {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v != null) out[k] = String(v);
    }
    return out;
  }
  const params = new URLSearchParams(rawBody);
  const out: Record<string, string> = {};
  for (const [k, v] of params.entries()) {
    out[k] = v;
  }
  return out;
}

export const sslcommerzAdapter: PaymentGatewayAdapter = {
  key: 'sslcommerz',
  name: 'SSLCommerz',
  docsUrl: 'https://developer.sslcommerz.com/doc/v4/',
  integration: 'SSLCommerz Hosted Payment Gateway (Sandbox & Live)',
  settleInTestMode: true,
  limitations: [
    'Sandbox mode uses SSLCommerz Sandbox (sandbox.sslcommerz.com) and settles test orders so the full flow can be verified end-to-end.',
    'Refunds are handled from the SSLCommerz merchant portal.',
  ],
  fields: [
    {
      key: 'storeId',
      label: 'Store ID',
      secret: false,
      required: true,
      help: 'Your SSLCommerz Store ID (e.g. pos6b19658728c1e for Sandbox).',
    },
    {
      key: 'storePassword',
      label: 'Store Password',
      secret: true,
      required: true,
      help: 'Your SSLCommerz Store Password / API Secret.',
    },
  ],

  async testConnection(ctx): Promise<TestOutcome> {
    const storeId = ctx.credentials.storeId?.trim();
    const storePassword = ctx.credentials.storePassword?.trim();
    if (!storeId || !storePassword) {
      return { ok: false, message: 'Store ID and Store Password are required.' };
    }
    try {
      const host = hostFor(ctx.mode);
      const url = `${host}/validator/api/merchantTransIDvalidationAPI.php?tran_id=URBANBITE_PING&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePassword)}&format=json`;
      const res = await gatewayFetch<SslMerchantQueryResponse>(url, {
        timeoutMs: 12_000,
      });
      if (
        res?.APIConnect === 'FAILED' ||
        res?.status === 'FAILED' ||
        /invalid|credential|password|store/i.test(res?.failedreason ?? '')
      ) {
        return {
          ok: false,
          message:
            res.failedreason ||
            'SSLCommerz rejected the Store ID or Store Password.',
        };
      }
      return {
        ok: true,
        message: `Connected to SSLCommerz (${ctx.mode === 'LIVE' ? 'Live' : 'Sandbox'}).`,
      };
    } catch (e) {
      return {
        ok: false,
        message:
          e instanceof GatewayError
            ? e.message
            : 'Could not reach SSLCommerz API.',
      };
    }
  },

  async createPayment(
    ctx,
    i: CreatePaymentInput,
  ): Promise<CreatePaymentResult> {
    const storeId = ctx.credentials.storeId?.trim();
    const storePassword = ctx.credentials.storePassword?.trim();
    if (!storeId || !storePassword) {
      throw new GatewayError('SSLCommerz Store ID and Store Password are missing');
    }

    const host = hostFor(ctx.mode);
    const origin = new URL(i.returnUrl).origin;
    const gp = encodeURIComponent(i.reference);
    const amount = fromMinor(i.amountMinor, i.currency).toFixed(2);
    const phone =
      i.customer?.phone?.replace(/[^0-9+]/g, '').slice(0, 20) || '01700000000';

    const body = form([
      ['store_id', storeId],
      ['store_passwd', storePassword],
      ['total_amount', amount],
      ['currency', i.currency.toUpperCase()],
      ['tran_id', i.reference],
      [
        'success_url',
        `${origin}/api/v1/payment-gateways/sslcommerz/callback/success?gp=${gp}`,
      ],
      [
        'fail_url',
        `${origin}/api/v1/payment-gateways/sslcommerz/callback/fail?gp=${gp}`,
      ],
      [
        'cancel_url',
        `${origin}/api/v1/payment-gateways/sslcommerz/callback/cancel?gp=${gp}`,
      ],
      ['ipn_url', i.notifyUrl],
      ['shipping_method', 'NO'],
      ['product_name', i.description.slice(0, 250)],
      ['product_category', 'Restaurant Food'],
      ['product_profile', 'non-physical-goods'],
      ['cus_name', (i.customer?.name || 'Guest').slice(0, 50)],
      ['cus_email', (i.customer?.email || 'guest@urbanbite.local').slice(0, 50)],
      ['cus_add1', 'Road No 123, Dhaka'],
      ['cus_city', 'Dhaka'],
      ['cus_postcode', '1200'],
      ['cus_country', 'Bangladesh'],
      ['cus_phone', phone],
      ['value_a', i.reference],
    ]);

    const res = await gatewayFetch<SslInitResponse>(
      `${host}/gwprocess/v4/api.php`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        timeoutMs: 15_000,
      },
    );

    if (!res || res.status !== 'SUCCESS' || !res.GatewayPageURL) {
      throw new GatewayError(
        res?.failedreason ||
          'SSLCommerz could not start this payment. You can pay cash at the counter instead.',
      );
    }

    return {
      providerRef: i.reference,
      checkoutUrl: res.GatewayPageURL,
    };
  },

  async fetchStatus(ctx, providerRef, providerPaymentId): Promise<RemoteStatus> {
    const storeId = ctx.credentials.storeId?.trim();
    const storePassword = ctx.credentials.storePassword?.trim();
    if (!storeId || !storePassword) {
      throw new GatewayError('SSLCommerz credentials are missing');
    }

    const host = hostFor(ctx.mode);
    const valId = providerPaymentId?.trim();
    if (valId) {
      const valUrl = `${host}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePassword)}&v=1&format=json`;
      const valRes = await gatewayFetch<SslValidationItem & { APIConnect?: string; failedreason?: string }>(valUrl, {
        timeoutMs: 12_000,
      }).catch(() => null);
      if (valRes && valRes.APIConnect !== 'FAILED' && valRes.status) {
        const currency = (valRes.currency || 'BDT').toUpperCase();
        const amountNum = Number(valRes.amount ?? 0);
        const minor = Number.isFinite(amountNum) ? toMinor(amountNum, currency) : 0;
        const st = valRes.status.toUpperCase();
        let state: RemoteStatus['state'] = 'PENDING';
        if (st === 'VALID' || st === 'VALIDATED') state = 'PAID';
        else if (st === 'FAILED') state = 'FAILED';
        else if (st === 'CANCELLED' || st === 'EXPIRED') state = 'EXPIRED';
        return {
          state,
          paidMinor: state === 'PAID' ? minor : 0,
          requestedMinor: minor,
          currency,
          reference: valRes.tran_id ?? providerRef,
          providerPaymentId: valRes.bank_tran_id || valRes.val_id || valId,
        };
      }
    }

    const url = `${host}/validator/api/merchantTransIDvalidationAPI.php?tran_id=${encodeURIComponent(providerRef)}&store_id=${encodeURIComponent(storeId)}&store_passwd=${encodeURIComponent(storePassword)}&format=json`;
    const res = await gatewayFetch<SslMerchantQueryResponse>(url, {
      timeoutMs: 12_000,
    });

    if (res?.APIConnect === 'FAILED') {
      throw new GatewayError(
        res.failedreason || 'SSLCommerz validation API rejected the request',
      );
    }

    const items = Array.isArray(res?.element) ? res.element : [];
    const match =
      items.find(
        (el) => el.status === 'VALID' || el.status === 'VALIDATED',
      ) ?? items[0];

    if (!match) {
      return {
        state: 'PENDING',
        paidMinor: 0,
        requestedMinor: 0,
        currency: 'BDT',
        reference: providerRef,
        providerPaymentId: null,
      };
    }

    const currency = (match.currency || 'BDT').toUpperCase();
    const amountNum = Number(match.amount ?? 0);
    const minor = Number.isFinite(amountNum) ? toMinor(amountNum, currency) : 0;
    const status = (match.status ?? '').toUpperCase();

    let state: RemoteStatus['state'] = 'PENDING';
    if (status === 'VALID' || status === 'VALIDATED') state = 'PAID';
    else if (status === 'FAILED') state = 'FAILED';
    else if (status === 'CANCELLED' || status === 'EXPIRED') state = 'EXPIRED';

    return {
      state,
      paidMinor: state === 'PAID' ? minor : 0,
      requestedMinor: minor,
      currency,
      reference: match.tran_id ?? providerRef,
      providerPaymentId: match.bank_tran_id || match.val_id || null,
    };
  },

  verifyWebhook(ctx, _headers, rawBody): VerifiedWebhook {
    const storePassword = ctx.credentials.storePassword?.trim();
    if (!storePassword) {
      throw new GatewayError('SSLCommerz store password is not configured');
    }
    const data = parseSslBody(rawBody);
    const verifySign = data.verify_sign;
    const verifyKey = data.verify_key;
    if (!verifySign || !verifyKey) {
      throw new GatewayError('Missing SSLCommerz IPN signature');
    }
    const keys = verifyKey
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const pairs: Record<string, string> = {
      store_passwd: md5(storePassword),
    };
    for (const k of keys) {
      if (data[k] !== undefined) pairs[k] = data[k];
    }
    const sorted = Object.keys(pairs)
      .sort()
      .map((k) => `${k}=${pairs[k]}`)
      .join('&');
    const expected = md5(sorted);
    if (!safeEqual(verifySign.toLowerCase(), expected.toLowerCase())) {
      throw new GatewayError('SSLCommerz IPN signature mismatch');
    }
    const tranId = data.tran_id || data.value_a || null;
    const eventId = data.val_id || `${tranId ?? 'unknown'}:${data.status ?? ''}`;
    return {
      eventId,
      providerRef: tranId,
    };
  },
};
