import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { buildEmail, validate, type Env } from '../../src/worker/contact.ts';
import worker from '../../src/worker/index.ts';

const good = { type: 'Product Demo', name: 'Jordan Lee', email: 'jordan@company.com', company: 'Acme', message: 'Hello', subject_line: '', token: 'tok' };
const realFetch = globalThis.fetch;
let human: () => Promise<Response>;
let siteverify: Record<string, string>[];
beforeEach(() => {
  siteverify = [];
  human = async () => Response.json({ success: true });
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    siteverify.push(JSON.parse(init.body as string));
    return human();
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

function setup(opts: { limited?: boolean; dbFails?: boolean; mailFails?: boolean } = {}) {
  const sql: { q: string; args: unknown[] }[] = [];
  const mail: ReturnType<typeof buildEmail>[] = [];
  const pending: Promise<unknown>[] = [];
  const env = {
    TURNSTILE_SECRET_KEY: 'secret',
    CONTACT_LIMIT: { limit: async () => ({ success: !opts.limited }) },
    DB: { prepare: (q: string) => ({ bind: (...args: unknown[]) => ({ run: async () => { if (opts.dbFails) throw new Error('db'); sql.push({ q, args }); } }) }) },
    EMAIL: { send: async (m: never) => { if (opts.mailFails) throw new Error('mail'); mail.push(m); } },
    ASSETS: { fetch: async () => new Response('asset') },
  } as unknown as Env;
  const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p) } as unknown as ExecutionContext;
  const send = async (body: unknown, init: RequestInit = {}) => {
    const req = new Request('https://freightverse.io/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', 'User-Agent': 'UA' },
      body: typeof body === 'string' ? body : JSON.stringify(body), ...init,
    });
    Object.defineProperty(req, 'cf', { value: { country: 'US' } });
    const res = await worker.fetch(req as never, env, ctx);
    await Promise.all(pending);
    return { status: res.status, body: (await res.json()) as { ok: boolean; error?: string; fields?: string[] } };
  };
  return { send, sql, mail };
}

test('saves the message, sends one email and records it', async () => {
  const t = setup();
  assert.deepEqual(await t.send(good), { status: 200, body: { ok: true } });
  assert.equal(t.sql.length, 2);
  assert.match(t.sql[0].q, /^INSERT INTO contact_submissions/);
  assert.deepEqual(t.sql[0].args.slice(2), ['Product Demo', 'Jordan Lee', 'jordan@company.com', 'Acme', 'Hello', 'US', 'UA']);
  assert.match(t.sql[1].q, /SET notified_at/);
  assert.equal(t.sql[1].args[1], t.sql[0].args[0]);
  assert.equal(t.mail.length, 1);
  assert.equal(t.mail[0].to, 'hello@freightverse.io');
  assert.equal(t.mail[0].replyTo, 'jordan@company.com');
  assert.equal(t.mail[0].subject, 'New Product Demo from Jordan Lee');
  assert.deepEqual(siteverify, [{ secret: 'secret', response: 'tok', remoteip: '203.0.113.9' }]);
});

test('rate limited: nothing else runs', async () => {
  const t = setup({ limited: true });
  assert.equal((await t.send(good)).status, 429);
  assert.equal(siteverify.length + t.sql.length + t.mail.length, 0);
});

test('honeypot: looks successful, saves and sends nothing', async () => {
  const t = setup();
  assert.deepEqual(await t.send({ ...good, subject_line: 'spam' }), { status: 200, body: { ok: true } });
  assert.equal(siteverify.length + t.sql.length + t.mail.length, 0);
});

test('invalid input is rejected with the field names', async () => {
  const t = setup();
  const res = await t.send({ ...good, type: 'Other', name: ' ', email: 'jordan@', company: 'x'.repeat(151), message: 'x'.repeat(5001) });
  assert.equal(res.status, 422);
  assert.deepEqual(res.body.fields, ['type', 'name', 'email', 'company', 'message']);
  assert.equal(siteverify.length + t.sql.length, 0);
});

test('Turnstile: missing, rejected and unreachable', async () => {
  const t = setup();
  assert.equal((await t.send({ ...good, token: undefined })).status, 403);
  human = async () => Response.json({ success: false });
  assert.equal((await t.send(good)).status, 403);
  human = async () => { throw new Error('network'); };
  assert.equal((await t.send(good)).status, 503);
  assert.equal(t.sql.length + t.mail.length, 0);
});

test('database failure: an error, and no email', async () => {
  const t = setup({ dbFails: true });
  assert.equal((await t.send(good)).status, 500);
  assert.equal(t.mail.length, 0);
});

test('email failure: still a success, left without notified_at', async () => {
  const t = setup({ mailFails: true });
  assert.equal((await t.send(good)).status, 200);
  assert.equal(t.sql.length, 1);
});

test('bad requests', async () => {
  const t = setup();
  assert.equal((await t.send('{nope')).status, 400);
  assert.equal((await t.send('[]')).status, 400);
  assert.equal((await t.send({ ...good, message: 'x'.repeat(40_000) })).status, 400);
  assert.equal((await t.send('a=b', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status, 415);
  assert.equal((await t.send(undefined as never, { method: 'GET', body: undefined })).status, 405);
});

test('header injection and HTML are neutralised', () => {
  const { data } = validate({ ...good, name: 'A\r\nBcc: x@y.com', message: '<img src=x onerror=1>\n"hi"' });
  const mail = buildEmail('id', data!, null);
  assert.equal(mail.subject, 'New Product Demo from A Bcc: x@y.com');
  assert.ok(!mail.html.includes('<img'));
  assert.equal(validate({ ...good, email: 'a@b.com\r\nBcc: x@y.com' }).errors[0], 'email');
  assert.equal(validate({ ...good, email: 'a@b.com, c@d.com' }).errors[0], 'email');
});
