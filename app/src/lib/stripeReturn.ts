export type StripeReturnPage = 'gallery' | 'settings';

export function stripeReturnPage(value: unknown): StripeReturnPage {
  return value === 'settings' ? 'settings' : 'gallery';
}

export function stripeConnectUrls(origin: string, page: StripeReturnPage) {
  return {
    refresh_url: `${origin}/api/stripe/connect/refresh?to=${page}`,
    return_url: `${origin}/${page}`,
  };
}
