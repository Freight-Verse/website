// Recordings play only while in view; tapping one (or a screenshot) on a phone opens the full-screen viewer.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const viewer = document.getElementById('viewer') as HTMLDialogElement;
const syncs: (() => void)[] = [];
const syncAll = () => syncs.forEach((sync) => sync());

function bindToggle(btn: HTMLButtonElement, video: HTMLVideoElement, state: HTMLElement) {
  const show = () => {
    state.dataset.paused = String(video.paused);
    btn.setAttribute('aria-label', video.paused ? 'Play recording' : 'Pause recording');
  };
  video.addEventListener('play', show);
  video.addEventListener('pause', show);
  show();
}
const play = (video: HTMLVideoElement) => void video.play().catch(() => {}); // blocked autoplay leaves the Play button showing

for (const clip of document.querySelectorAll<HTMLElement>('[data-clip]')) {
  const video = clip.querySelector('video')!;
  const btn = clip.querySelector<HTMLButtonElement>('[data-toggle]')!;
  let inView = false;
  let stopped = false; // paused by the visitor: stays paused
  const sync = () => {
    if (inView && !stopped && !reduced.matches && !viewer.open) play(video);
    else video.pause();
  };
  syncs.push(sync);
  bindToggle(btn, video, clip);
  video.addEventListener('playing', () => video.classList.add('on'));
  btn.addEventListener('click', () => {
    stopped = !video.paused;
    sync();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }, { threshold: 0.25 }).observe(clip);
}
reduced.addEventListener('change', syncAll);

const body = viewer.querySelector<HTMLElement>('.zoombody')!;
const closeBtn = viewer.querySelector<HTMLButtonElement>('[data-viewer-close]')!;
const toggle = viewer.querySelector<HTMLButtonElement>('[data-viewer-toggle]')!;
const currentVideo = () => body.querySelector('video');

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
  btn.addEventListener('click', () => {
    const d = btn.dataset;
    const isVideo = !!d.mp4 && !reduced.matches;
    document.getElementById('viewer-title')!.textContent = d.title!;
    const el = document.createElement(isVideo ? 'video' : 'img');
    el.width = Number(d.w);
    el.height = Number(d.h);
    if (el instanceof HTMLVideoElement) {
      Object.assign(el, { muted: true, loop: true, playsInline: true, poster: d.img });
      el.setAttribute('aria-label', d.title!);
      for (const [src, type] of [[d.webm!, 'video/webm'], [d.mp4!, 'video/mp4']]) {
        el.append(Object.assign(document.createElement('source'), { src, type }));
      }
      bindToggle(toggle, el, toggle);
    } else {
      el.src = d.img!;
      el.alt = d.title!;
    }
    toggle.hidden = !isVideo;
    body.replaceChildren(el);
    viewer.showModal();
    body.scrollTo(0, 0);
    closeBtn.focus();
    syncAll();
    if (el instanceof HTMLVideoElement) play(el);
  });
}

toggle.addEventListener('click', () => {
  const video = currentVideo();
  if (video?.paused) play(video);
  else video?.pause();
});
closeBtn.addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => {
  body.replaceChildren();
  syncAll();
});
viewer.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const stops = [toggle, closeBtn, body].filter((el) => !el.hidden);
  const i = stops.indexOf(document.activeElement as HTMLButtonElement);
  e.preventDefault();
  stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
});
