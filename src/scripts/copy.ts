const live = document.createElement('div');
live.className = 'sr';
live.setAttribute('role', 'status');
document.body.append(live);

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const text = btn.querySelector('[data-copy-text]')!;
  const label = btn.getAttribute('aria-label')!;
  let timer = 0;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy!);
    } catch {
      // No clipboard access: select the commands so they can be copied by hand.
      getSelection()?.selectAllChildren(btn.closest('.codebox')!.querySelector('.code')!);
      return;
    }
    const set = (ok: boolean) => {
      btn.classList.toggle('ok', ok);
      text.textContent = ok ? 'Copied' : 'Copy';
      btn.setAttribute('aria-label', ok ? 'Copied' : label);
      live.textContent = ok ? 'Copied' : '';
    };
    set(true);
    clearTimeout(timer);
    timer = window.setTimeout(() => set(false), 1600);
  });
}
