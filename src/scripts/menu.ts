function disclosure(btn: HTMLButtonElement, panel: HTMLElement, root: HTMLElement, onToggle?: (open: boolean) => void) {
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    onToggle?.(open);
  };
  btn.addEventListener('click', () => set(!!panel.hidden));
  panel.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) set(false);
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !root.contains(e.target as Node)) set(false);
  });
  root.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !root.contains(e.relatedTarget as Node)) set(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panel.hidden) return;
    set(false);
    btn.focus();
  });
}

const products = document.querySelector<HTMLElement>('[data-menu]')!;
disclosure(products.querySelector('button')!, document.getElementById('products-menu')!, products);

const burger = document.querySelector<HTMLButtonElement>('.menubtn')!;
disclosure(burger, document.getElementById('mobile-menu')!, document.querySelector<HTMLElement>('.head')!, (open) =>
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'),
);

const head = document.querySelector('.head')!;
const onScroll = () => head.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const heroButtons = head.matches('.cta-off') && document.querySelector('.hero-btns');
if (heroButtons) {
  // The top 64px are behind the navbar.
  new IntersectionObserver(([e]) => head.classList.toggle('cta-off', e.isIntersecting), { rootMargin: '-64px 0px 0px' }).observe(heroButtons);
}
