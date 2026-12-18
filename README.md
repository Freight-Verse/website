# freightverse.io

The FreightVerse website: a static [Astro](https://astro.build) site on Cloudflare Workers, with one Worker route
(`POST /api/contact`) for the contact form. The design spec is in [`design/`](design/).

## Local development

Needs Node 22 or later. Tests also need Google Chrome.

```bash
npm install
npm run dev                     # pages only, live reload: http://localhost:4321

cp .dev.vars.example .dev.vars  # Cloudflare's public test secret
npm run preview                 # full site with the Worker and a local D1: http://localhost:8787
```

Locally, nothing is emailed: Wrangler writes each message to `.wrangler/tmp/email/`.

| Path | What it is |
|---|---|
| `src/pages`, `src/components` | Pages and sections |
| `src/styles/global.css` | Design tokens and all styles |
| `src/scripts` | Menus, tabs, copy, video and viewer, contact form |
| `src/worker` | The contact form Worker |
| `src/contact-rules.ts` | Field limits and email check, shared by page and Worker |
| `migrations` | D1 schema |
| `public/_headers` | Security headers and cache rules |

### Tests

```bash
npm run check            # types
npm run test:worker      # Worker: every success and failure path
npm run test:e2e         # Playwright + axe, at 1440 and 390
npm run test:lighthouse  # run alone: other work on the computer lowers the score
```

The browser and Lighthouse tests need the site on port 4321. Playwright starts it; for Lighthouse, start it first with
`npm run build && npm run db:local && npx wrangler dev --port 4321 --env-file .dev.vars.example`.

### Regenerating assets

Generated files are committed, so deploying needs none of these tools.

| Command | Makes | Needs |
|---|---|---|
| `npm run assets:images` | Screenshot crops, from `assets-src/` (Vecto v0.1.0) | |
| `npm run assets:videos` | MP4, WebM and posters, from `design/demo-clips/` | ffmpeg |
| `npm run assets:brand` | Favicons and `public/og.png` | Google Chrome |
| `scripts/fonts.sh` | Latin font subsets | Python, `fonttools`, `brotli` |

## Cloudflare setup (once)

> **Never change the MX records on `freightverse.io` itself.** Email runs on Google Workspace. Don't onboard Email
> Routing: it needs those records. Email *Sending*, below, doesn't.

Sign in with `npx wrangler login`.

### 1. D1

```bash
npx wrangler d1 create freightverse-website
```

Put the printed `database_id` in `wrangler.jsonc`, then create the table:

```bash
npm run db:remote
```

### 2. Turnstile

Dashboard → **Turnstile** → **Add widget**. Hostname `freightverse.io`, mode **Managed**, pre-clearance off.

- The **site key** goes in `.env` as `PUBLIC_TURNSTILE_SITE_KEY` (`cp .env.example .env`).
- The **secret key** is set in the Deploy section. Never put it in a file.

### 3. Email Sending

1. **Protect Workspace mail first.** On 18 December 2026 the domain had no SPF and no DMARC record. If there is no DMARC
   record, Cloudflare adds one with `p=reject`, which can make other servers reject Workspace mail that isn't signed.
   In Google Admin, check that Gmail's DKIM status is "Authenticating email". Then, in Cloudflare → **DNS**, add:

   | Type | Name | Content |
   |---|---|---|
   | TXT | `@` | `v=spf1 include:_spf.google.com ~all` |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` |

   If anything else sends mail as `@freightverse.io`, add it to the SPF record too.
2. **Compute → Email Service → Email Sending → Onboard Domain** → `freightverse.io`. Review the records before you accept:
   they must be on `cf-bounce` only, and `_dmarc` must stay as you set it.
3. Add `hello@freightverse.io` as a **destination address** and click the link in the email it receives. The free plan only
   sends to verified addresses.

Notifications come from `website@freightverse.io`. It needs no mailbox; replies go to the visitor.

### 4. Web Analytics

Dashboard → **Web Analytics** → **Add a site** → `freightverse.io`. Under **Manage site**, choose **Enable with JS Snippet
installation**, so the script isn't added twice. Put the token from the snippet in `.env` as `PUBLIC_CF_BEACON_TOKEN`.

## Deploy

```bash
npm run deploy
npx wrangler secret put TURNSTILE_SECRET_KEY   # first time only
```

`npm run deploy` stops if a key is missing, is a test key, or the database id is still the placeholder. The form shows its
error message until the secret is set.

**Custom domain:** `wrangler.jsonc` attaches the Worker to `freightverse.io`, and Cloudflare adds the web DNS record for it.
That doesn't affect MX. To send `www` to the main address, add a proxied `AAAA` record `www` → `100::`, then use
**Rules → Redirect Rules** to redirect `www.freightverse.io/*` to `https://freightverse.io/${1}` with status 301.

**Check after the first deploy:** send a message through the form. It should reach `hello@freightverse.io`, and Reply
should go to the address you typed.

To go back to the previous version: `npx wrangler rollback`.

## Contact messages

```bash
# latest messages
npx wrangler d1 execute freightverse-website --remote --command \
  "SELECT created_at, name, email, message FROM contact_submissions ORDER BY created_at DESC LIMIT 20"

# saved, but the notification email wasn't sent
npx wrangler d1 execute freightverse-website --remote --command \
  "SELECT * FROM contact_submissions WHERE notified_at IS NULL"
```

The privacy policy promises deletion within 24 months of the last contact. Nothing does this automatically: delete
old messages from both the database and the hello@ mailbox.

```sh
# replace <id> with the message's id
npx wrangler d1 execute freightverse-website --remote --command \
  "DELETE FROM contact_submissions WHERE id = '<id>'"
```

The rate limit is 5 messages a minute per IP address. Cloudflare counts it per location, so it is approximate.

## Before launch

- [ ] Turn on **private vulnerability reporting** in the Vecto repo (Settings → Security). The footer links to it.

## Licenses

Inter and JetBrains Mono are under the SIL Open Font License; see `src/assets/fonts/`.
