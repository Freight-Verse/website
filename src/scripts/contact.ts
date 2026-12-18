import { isEmail } from '../contact-rules';

interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
}
declare global {
  interface Window { turnstile?: Turnstile }
}

const form = document.getElementById('contact-form') as HTMLFormElement;
const done = document.getElementById('contact-done')!;
const alertBox = form.querySelector<HTMLElement>('[data-alert]')!;
const note = form.querySelector<HTMLElement>('[data-note]')!;
const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const label = form.querySelector('[data-send-label]')!;
const controls = [...form.querySelectorAll<HTMLInputElement>('.in')];

/* Turnstile: loaded the first time someone uses the form, so it costs nothing at page load. */
let widget: Promise<string> | undefined;
let token = '';
let waiting: ((ok: boolean) => void) | undefined;

function loadTurnstile() {
  widget ??= new Promise<string>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onerror = () => reject(new Error('Turnstile did not load'));
    script.onload = () =>
      resolve(
        window.turnstile!.render(form.querySelector<HTMLElement>('[data-turnstile]')!, {
          sitekey: form.dataset.sitekey,
          action: 'contact',
          appearance: 'interaction-only',
          size: 'flexible',
          callback: (t: string) => {
            token = t;
            waiting?.(true);
          },
          'expired-callback': () => (token = ''),
          'error-callback': () => {
            waiting?.(false);
            return true;
          },
        }),
      );
    document.head.append(script);
  });
  widget.catch(() => (widget = undefined)); // let Try Again load it afresh
  return widget;
}
form.addEventListener('focusin', () => void loadTurnstile().catch(() => {}), { once: true });

async function getToken() {
  await loadTurnstile();
  if (!token) {
    const ok = await new Promise<boolean>((resolve) => {
      waiting = resolve;
      setTimeout(() => resolve(false), 60_000); // long enough to complete a visible check
    });
    waiting = undefined;
    if (!ok) throw new Error('No Turnstile token');
  }
  return token;
}

/* Validation */
const checks: Record<string, (v: string) => boolean> = { name: Boolean, email: isEmail, message: Boolean };
function check(el: HTMLInputElement) {
  const rule = checks[el.name];
  if (!rule) return true;
  const ok = rule(el.value.trim());
  el.setAttribute('aria-invalid', String(!ok));
  document.getElementById(`e-${el.name}`)!.hidden = ok;
  return ok;
}
for (const el of controls) {
  el.addEventListener('input', () => {
    if (el.getAttribute('aria-invalid') === 'true') check(el);
  });
}

let busy = false;
function setBusy(on: boolean) {
  busy = on;
  form.setAttribute('aria-busy', String(on));
  controls.forEach((el) => (el.disabled = on));
  button.classList.toggle('busy', on);
  if (on) button.setAttribute('aria-disabled', 'true');
  else button.removeAttribute('aria-disabled');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const bad = controls.filter((el) => !check(el));
  if (bad.length) return bad[0].focus();

  const data = Object.fromEntries(new FormData(form));
  alertBox.hidden = true;
  setBusy(true);
  label.textContent = 'Sending…';
  note.textContent = 'Fields are locked until it finishes.';
  try {
    const body = JSON.stringify({ ...data, token: await getToken() });
    const res = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(20_000),
    });
    const result = (await res.json()) as { ok: boolean };
    if (!res.ok || !result.ok) throw new Error(`Contact form: ${res.status}`);
    setBusy(false);
    label.textContent = 'Send Message';
    note.textContent = '';
    form.reset();
    form.hidden = true;
    done.hidden = false;
    done.focus();
  } catch {
    setBusy(false);
    alertBox.hidden = false;
    label.textContent = 'Try Again';
    note.textContent = 'What you typed is kept.';
    button.focus();
  } finally {
    // A token works once.
    token = '';
    widget?.then((id) => window.turnstile?.reset(id)).catch(() => {});
  }
});

done.querySelector('[data-again]')!.addEventListener('click', () => {
  done.hidden = true;
  form.hidden = false;
  controls[0].focus();
});
