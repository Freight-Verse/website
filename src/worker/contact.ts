import { isEmail, LIMITS, TYPES } from '../contact-rules.ts';

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  EMAIL: SendEmail;
  CONTACT_LIMIT: RateLimit;
  TURNSTILE_SECRET_KEY: string;
}

export interface Submission { type: string; name: string; email: string; company: string | null; message: string }

const TO = 'hello@freightverse.io';
const FROM = { email: 'website@freightverse.io', name: 'FreightVerse Website' };
const MAX_BODY = 32 * 1024;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export async function handleContact(request: Request, env: Env, ctx: Pick<ExecutionContext, 'waitUntil'>): Promise<Response> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.CONTACT_LIMIT.limit({ key: ip });
  if (!success) return json({ ok: false, error: 'rate_limited' }, 429, { 'Retry-After': '60' });

  // Requiring JSON also means other sites can't post here without a CORS preflight, which is never allowed.
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ ok: false, error: 'content_type' }, 415);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);

  // Honeypot: people never see this field. Answer as if it worked, so bots learn nothing.
  if (body.subject_line) return json({ ok: true });

  const { data, errors } = validate(body);
  if (!data) return json({ ok: false, error: 'invalid', fields: errors }, 422);

  const human = await verifyTurnstile(body.token, ip, env.TURNSTILE_SECRET_KEY);
  if (human === 'unavailable') return json({ ok: false, error: 'unavailable' }, 503);
  if (!human) return json({ ok: false, error: 'verification' }, 403);

  const id = crypto.randomUUID();
  const country = (request.cf?.country as string | undefined) ?? null;
  try {
    await env.DB.prepare(
      'INSERT INTO contact_submissions (id, created_at, type, name, email, company, message, country, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(id, new Date().toISOString(), data.type, data.name, data.email, data.company, data.message, country, request.headers.get('User-Agent')?.slice(0, 512) ?? null)
      .run();
  } catch (e) {
    console.error('contact: could not save', errorCode(e));
    return json({ ok: false, error: 'server' }, 500);
  }

  // The message is safe in D1, so the visitor doesn't wait for (or fail on) the notification.
  ctx.waitUntil(notify(env, id, data, country));
  return json({ ok: true });
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return null;
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** One line, no control characters: these values end up in email headers. */
const line = (v: unknown) => text(v).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim();

export function validate(body: Record<string, unknown>): { data?: Submission; errors: string[] } {
  const type = line(body.type);
  const name = line(body.name);
  const email = text(body.email);
  const company = line(body.company);
  const message = text(body.message).replace(/\r\n?/g, '\n');
  const errors: string[] = [];
  if (!(TYPES as readonly string[]).includes(type)) errors.push('type');
  if (!name || name.length > LIMITS.name) errors.push('name');
  if (!isEmail(email)) errors.push('email');
  if (company.length > LIMITS.company) errors.push('company');
  if (!message || message.length > LIMITS.message) errors.push('message');
  return errors.length ? { errors } : { data: { type, name, email, company: company || null, message }, errors };
}

async function verifyTurnstile(token: unknown, ip: string, secret: string): Promise<boolean | 'unavailable'> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  if (!secret) {
    console.error('contact: TURNSTILE_SECRET_KEY is not set');
    return 'unavailable';
  }
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    const result = (await res.json()) as { success: boolean; 'error-codes'?: string[] };
    if (!result.success) console.warn('contact: Turnstile rejected', result['error-codes']);
    return result.success === true;
  } catch (e) {
    console.error('contact: Turnstile unreachable', errorCode(e));
    return 'unavailable';
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function buildEmail(id: string, d: Submission, country: string | null) {
  const rows: [string, string][] = [
    ['Inquiry Type', d.type],
    ['Name', d.name],
    ['Work Email', d.email],
    ['Company', d.company ?? '-'],
    ['Country', country ?? '-'],
  ];
  return {
    to: TO,
    from: FROM,
    replyTo: d.email,
    subject: `New ${d.type} from ${d.name}`,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${d.message}\n\nSubmission ${id}`,
    html: `<table cellpadding="4">${rows
      .map(([k, v]) => `<tr><td><strong>${k}</strong></td><td>${escape(v)}</td></tr>`)
      .join('')}</table><p style="white-space:pre-wrap">${escape(d.message)}</p><p style="color:#5F6269;font-size:12px">Submission ${id}</p>`,
  };
}

async function notify(env: Env, id: string, data: Submission, country: string | null) {
  try {
    await env.EMAIL.send(buildEmail(id, data, country));
    await env.DB.prepare('UPDATE contact_submissions SET notified_at = ? WHERE id = ?').bind(new Date().toISOString(), id).run();
  } catch (e) {
    console.error('contact: notification failed for', id, errorCode(e));
  }
}

/** Codes only: error messages can contain what the visitor typed. */
const errorCode = (e: unknown) => (e as { code?: string })?.code ?? (e as Error)?.name ?? 'unknown';
