import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export interface AuthMail {
  email: string;
  subject: string;
  message: string;
  url?: string;
}

export interface OutboxItem {
  id: string;
  payload: string;
  expiresAt: number;
}

export type MailSender = (id: string, entry: AuthMail) => Promise<'sent' | 'retry' | 'rejected'>;

export function resendSender(from: string, apiKey: string, transport = fetch): MailSender {
  return async (id, entry) => {
    try {
      const response = await transport('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(4_000),
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': id },
        body: JSON.stringify({
          from, to: [entry.email], subject: entry.subject,
          text: [entry.message, entry.url].filter(Boolean).join('\n\n'),
        }),
      });
      await response.body?.cancel();
      if (response.ok) return 'sent';
      return response.status >= 500 || [408, 409, 429].includes(response.status) ? 'retry' : 'rejected';
    } catch {
      return 'retry';
    }
  };
}

function associatedData(installation: string, id: string): Buffer {
  return Buffer.from(`${installation}/${id}`, 'utf8');
}

export function sealMail(key: Buffer, installation: string, entry: AuthMail, expiresAt: number): OutboxItem {
  const id = randomUUID();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(associatedData(installation, id));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(entry), 'utf8'), cipher.final()]);
  return { id, expiresAt, payload: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url') };
}

function openMail(key: Buffer, installation: string, id: string, payload: string): AuthMail {
  const bytes = Buffer.from(payload, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  decipher.setAAD(associatedData(installation, id));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'));
}

export async function deliverNextMail(pool: Pool, installation: string, key: Buffer, send: MailSender) {
  const lease = randomUUID();
  const expired = await pool.query(`
    with discarded as (
      delete from fazch_auth.outbox where installation_id = $1
        and (lease is null or available_at <= now())
        and (expires_at <= now() or attempts >= 6)
      returning case when expires_at <= now() then 'expired' else 'attempts_exhausted' end as reason
    )
    insert into fazch_auth.mail_failure (installation_id, day, reason, total)
    select $1, (now() at time zone 'UTC')::date, reason, count(*) from discarded group by reason
    on conflict (installation_id, day, reason) do update
      set total = fazch_auth.mail_failure.total + excluded.total`, [installation]);
  const { rows: [mail] } = await pool.query<{ id: string; payload: string; attempts: number }>(`
    update fazch_auth.outbox set lease = $2, available_at = now() + interval '1 minute', attempts = attempts + 1
    where id = (
      select id from fazch_auth.outbox
      where installation_id = $1 and available_at <= now() and expires_at > now() and attempts < 6
      order by available_at, id limit 1 for update skip locked
    ) returning id, payload, attempts`, [installation, lease]);
  if (!mail) return expired.rowCount ? 'failed' : 'empty';
  let entry: AuthMail;
  try {
    entry = openMail(key, installation, mail.id, mail.payload);
  } catch {
    await discardFailure('invalid_payload');
    return 'failed';
  }
  let result: Awaited<ReturnType<MailSender>>;
  try {
    result = await send(mail.id, entry);
  } catch {
    result = 'retry';
  }
  if (result === 'retry' && mail.attempts < 6) {
    await pool.query(`update fazch_auth.outbox set lease = null, available_at = now() + $4 * interval '1 second'
      where installation_id = $1 and id = $2 and lease = $3`, [installation, mail.id, lease, 15 * 2 ** mail.attempts]);
    return 'retry';
  }
  if (result === 'sent') {
    await pool.query('delete from fazch_auth.outbox where installation_id = $1 and id = $2 and lease = $3', [installation, mail.id, lease]);
    return 'sent';
  }
  await discardFailure(result === 'retry' ? 'attempts_exhausted' : 'rejected');
  return 'failed';

  async function discardFailure(reason: 'invalid_payload' | 'attempts_exhausted' | 'rejected') {
    await pool.query(`
      with discarded as (
        delete from fazch_auth.outbox where installation_id = $1 and id = $2 and lease = $3
        returning installation_id
      )
      insert into fazch_auth.mail_failure (installation_id, day, reason, total)
      select installation_id, (now() at time zone 'UTC')::date, $4, 1 from discarded
      on conflict (installation_id, day, reason) do update
        set total = fazch_auth.mail_failure.total + excluded.total`, [installation, mail.id, lease, reason]);
  }
}
