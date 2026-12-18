// Legacy bearer sessions live only in the current storefront tab.
let token: string | undefined;

export function setCustomerToken(next?: string): void {
  token = next;
}

export function customerFetch(url: string, options: RequestInit = {}): Promise<Response> {
  if (!token) return fetch(url, options);
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer '+token);
  return fetch(url, { ...options, headers });
}
