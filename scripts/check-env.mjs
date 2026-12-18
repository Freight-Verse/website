// Stops a deploy that would ship test keys or a placeholder database.
import { readFileSync } from 'node:fs';
import { loadEnv } from 'vite';

const env = { ...loadEnv('production', process.cwd(), 'PUBLIC_'), ...process.env };
const problems = [];
if (!env.PUBLIC_TURNSTILE_SITE_KEY || /^[123]x0{10}/.test(env.PUBLIC_TURNSTILE_SITE_KEY)) problems.push('PUBLIC_TURNSTILE_SITE_KEY is missing or a test key (.env)');
if (!env.PUBLIC_CF_BEACON_TOKEN) problems.push('PUBLIC_CF_BEACON_TOKEN is missing (.env)');
if (readFileSync('wrangler.jsonc', 'utf8').includes('00000000-0000-0000-0000-000000000000')) problems.push('database_id in wrangler.jsonc is still the placeholder');
if (problems.length) {
  console.error(`Not ready to deploy:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
