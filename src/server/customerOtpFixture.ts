export async function completeCustomerOtp(response: Response, dir: string, email: string,
  verify: (body: { challenge: string; code: string }) => Promise<Response>) {
  const data = await response.clone().json();
  if (data.status !== 'otp') return response;
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const row = readFileSync(join(dir, 'auth-mail.jsonl'), 'utf8').trim().split('\n').reverse()
    .map(line => JSON.parse(line)).find(entry => entry.email === email && entry.subject === 'Kode masuk FAZCH');
  return verify({ challenge: data.challenge, code: row.message });
}
