import { createHash } from 'crypto';
import { GatewayError } from './adapter';
import { gatewayFetch } from './http';
import { sslcommerzAdapter } from './sslcommerz.adapter';

jest.mock('./http', () => ({
  gatewayFetch: jest.fn(),
}));

const mockedFetch = gatewayFetch as jest.MockedFunction<typeof gatewayFetch>;

const ctx = {
  mode: 'TEST' as const,
  credentials: {
    storeId: 'pos6b19658728c1e',
    storePassword: 'mgU9EQaviche',
  },
};

describe('sslcommerzAdapter', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('validates sandbox connection successfully', async () => {
    mockedFetch.mockResolvedValueOnce({ APIConnect: 'DONE', no_of_trans_found: 0 });
    const res = await sslcommerzAdapter.testConnection(ctx);
    expect(res.ok).toBe(true);
    expect(mockedFetch).toHaveBeenCalledWith(
      expect.stringContaining('https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php'),
      expect.any(Object),
    );
  });

  it('reports invalid credentials when SSLCommerz rejects connection test', async () => {
    mockedFetch.mockResolvedValueOnce({ APIConnect: 'FAILED', failedreason: 'Invalid store credentials' });
    const res = await sslcommerzAdapter.testConnection(ctx);
    expect(res.ok).toBe(false);
    expect(res.message).toContain('Invalid store credentials');
  });

  it('creates a hosted checkout session and returns GatewayPageURL', async () => {
    mockedFetch.mockResolvedValueOnce({
      status: 'SUCCESS',
      sessionkey: 'sess-123',
      GatewayPageURL: 'https://sandbox.sslcommerz.com/EasyCheckOut/sess-123',
    });

    const res = await sslcommerzAdapter.createPayment(ctx, {
      reference: 'gp-1',
      amountMinor: 55000,
      currency: 'BDT',
      description: 'UrbanBite Order #101',
      returnUrl: 'http://localhost:3000/pay/return?gp=gp-1',
      notifyUrl: 'http://localhost:3000/api/v1/payment-gateways/webhook/sslcommerz/TEST',
      customer: { name: 'Asif', phone: '01711008123' },
    });

    expect(res.providerRef).toBe('gp-1');
    expect(res.checkoutUrl).toBe('https://sandbox.sslcommerz.com/EasyCheckOut/sess-123');
    expect(mockedFetch).toHaveBeenCalledWith(
      'https://sandbox.sslcommerz.com/gwprocess/v4/api.php',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('throws GatewayError when gateway init fails', async () => {
    mockedFetch.mockResolvedValueOnce({
      status: 'FAILED',
      failedreason: 'Gateway temporarily unreachable',
    });

    await expect(
      sslcommerzAdapter.createPayment(ctx, {
        reference: 'gp-2',
        amountMinor: 50000,
        currency: 'BDT',
        description: 'Order',
        returnUrl: 'http://localhost:3000/pay/return?gp=gp-2',
        notifyUrl: 'http://localhost:3000/api/v1/payment-gateways/webhook/sslcommerz/TEST',
      }),
    ).rejects.toThrow(GatewayError);
  });

  it('parses VALID status from merchant validation API as PAID', async () => {
    mockedFetch.mockResolvedValueOnce({
      APIConnect: 'DONE',
      element: [
        {
          status: 'VALID',
          tran_id: 'gp-1',
          val_id: 'val-99',
          bank_tran_id: 'bank-77',
          amount: '550.00',
          currency: 'BDT',
        },
      ],
    });

    const status = await sslcommerzAdapter.fetchStatus(ctx, 'gp-1');
    expect(status.state).toBe('PAID');
    expect(status.paidMinor).toBe(55000);
    expect(status.providerPaymentId).toBe('bank-77');
  });

  it('verifies MD5 webhook signature cleanly', () => {
    const md5 = (s: string) => createHash('md5').update(s).digest('hex');
    const storePassHash = md5('mgU9EQaviche');
    const rawSigned = `amount=550.00&status=VALID&store_passwd=${storePassHash}&tran_id=gp-1`;
    const verifySign = md5(rawSigned);

    const verified = sslcommerzAdapter.verifyWebhook(
      ctx,
      {},
      new URLSearchParams({
        tran_id: 'gp-1',
        val_id: 'val-1',
        status: 'VALID',
        amount: '550.00',
        verify_key: 'amount,status,tran_id',
        verify_sign: verifySign,
      }).toString(),
    );

    expect(verified).toEqual({ eventId: 'val-1', providerRef: 'gp-1' });
  });
});
