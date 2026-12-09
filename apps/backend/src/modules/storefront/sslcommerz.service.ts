import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

const MERCHANT_API = '/validator/api/merchantTransIDvalidationAPI.php';

type GatewayResponse = {
  APIConnect?: string;
  status?: string;
  tran_id?: string;
  trans_id?: string;
  bank_tran_id?: string;
  val_id?: string;
  amount?: string;
  currency_type?: string;
  currency_amount?: string;
  risk_level?: string | number;
  GatewayPageURL?: string;
  refund_ref_id?: string;
  element?: GatewayResponse[];
};

@Injectable()
export class SslcommerzService {
  get settings() {
    const id = process.env.SSLCOMMERZ_STORE_ID?.trim();
    const password = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
    const restaurantId = process.env.STOREFRONT_RESTAURANT_ID?.trim();
    const live = process.env.SSLCOMMERZ_MODE === 'live';
    const publicUrl = process.env.PUBLIC_BASE_URL?.trim();
    if (!id || !password || !restaurantId || !publicUrl) return null;
    try {
      const url = new URL(publicUrl);
      const loopbackSandbox =
        !live &&
        process.env.NODE_ENV !== 'production' &&
        url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname);
      if (
        (!loopbackSandbox && url.protocol !== 'https:') ||
        url.username ||
        url.password
      )
        return null;
      return { id, password, restaurantId, publicOrigin: url.origin, live };
    } catch {
      return null;
    }
  }

  returnUrl(branchId: string, orderId: string) {
    const settings = this.settings;
    if (!settings)
      throw new ServiceUnavailableException('Payment is unavailable');
    const url = new URL(
      `/shop/${encodeURIComponent(branchId)}`,
      settings.publicOrigin,
    );
    url.searchParams.set('order', orderId);
    return url.toString();
  }

  async start(fields: Record<string, string>) {
    const data = await this.call('/gwprocess/v4/api.php', fields, 'POST');
    if (data.status === 'FAILED') return null;
    if (data.status !== 'SUCCESS' || !data.GatewayPageURL) this.unavailable();
    let url: URL;
    try {
      url = new URL(data.GatewayPageURL);
    } catch {
      return this.unavailable();
    }
    const host = url.hostname;
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (host !== 'sslcommerz.com' && !host.endsWith('.sslcommerz.com'))
    ) {
      this.unavailable();
    }
    return url.toString();
  }

  validate(validationId: string) {
    return this.call('/validator/api/validationserverAPI.php', {
      val_id: validationId,
      v: '1',
    });
  }

  async transaction(transactionId: string) {
    const data = await this.call(MERCHANT_API, {
      tran_id: transactionId,
      v: '1',
    });
    if (data.APIConnect !== 'DONE') return [];
    return Array.isArray(data.element) ? data.element : [];
  }

  requestRefund(
    bankReference: string,
    transactionId: string,
    amount: string,
    reason: string,
  ) {
    return this.call(MERCHANT_API, {
      bank_tran_id: bankReference,
      refund_trans_id: `R${transactionId}`,
      refund_amount: amount,
      refund_remarks: reason,
      v: '1',
    });
  }

  refundStatus(reference: string) {
    return this.call(MERCHANT_API, { refund_ref_id: reference });
  }

  private async call(
    path: string,
    params: Record<string, string>,
    method = 'GET',
  ): Promise<GatewayResponse> {
    const config = this.settings;
    if (!config)
      throw new ServiceUnavailableException('Payment is unavailable');
    const host = config.live
      ? 'securepay.sslcommerz.com'
      : 'sandbox.sslcommerz.com';
    const url = new URL(path, `https://${host}`);
    const fields = new URLSearchParams({
      ...params,
      store_id: config.id,
      store_passwd: config.password,
      format: 'json',
    });
    if (method === 'GET') url.search = fields.toString();
    try {
      const response = await fetch(url, {
        method,
        body: method === 'POST' ? fields : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) this.unavailable();
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || Array.isArray(data))
        this.unavailable();
      return data;
    } catch {
      return this.unavailable();
    }
  }

  private unavailable(): never {
    throw new BadGatewayException(
      'SSLCOMMERZ could not confirm the request. Check the order status before trying again.',
    );
  }
}
