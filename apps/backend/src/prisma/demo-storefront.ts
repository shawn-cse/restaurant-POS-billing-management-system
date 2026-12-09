export const DEMO_STOREFRONT_ACCOUNT_ID = 'demo-storefront-customer';

export function localDemoStorefrontEnabled() {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.DISABLE_DEMO_BOOTSTRAP === 'true' ||
    process.env.SSLCOMMERZ_MODE === 'live'
  ) {
    return false;
  }

  const publicUrl = process.env.PUBLIC_BASE_URL?.trim();
  if (!publicUrl) return true;

  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(
      new URL(publicUrl).hostname,
    );
  } catch {
    return false;
  }
}
