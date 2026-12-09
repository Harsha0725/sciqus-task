const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Hamburger menu
const menuBtn = $('#menuBtn'), sidebar = $('#sidebar'), overlay = $('#overlay');
const toggleMenu = open => {
  sidebar.classList.toggle('open', open);
  overlay.classList.toggle('show', open);
  menuBtn.setAttribute('aria-expanded', open);
};
menuBtn.addEventListener('click', () => toggleMenu(!sidebar.classList.contains('open')));
overlay.addEventListener('click', () => toggleMenu(false));
$$('a', sidebar).forEach(a => a.addEventListener('click', () => toggleMenu(false)));
document.addEventListener('keydown', e => e.key === 'Escape' && toggleMenu(false));
addEventListener('resize', () => innerWidth > 768 && toggleMenu(false));

// Header shadow on scroll
const header = $('.header');
addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 10), { passive: true });

// Staggered reveal on scroll
const reveals = $$('.reveal');
reveals.forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 0.12}s`));
const revealIO = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
}), { threshold: 0.12 });
reveals.forEach(el => revealIO.observe(el));

// Sidebar works as a filter: "All" shows everything, any other link shows only that container
const grid = $('.grid'), links = $$('a', sidebar);
function setFilter(id, scroll = true) {
  const key = id && id !== 'all' && $('#' + id) ? id : 'all';
  grid.classList.toggle('filtered', key !== 'all');
  $$('.card').forEach(c => {
    const on = key !== 'all' && c.id === key;
    c.classList.toggle('show', on);
    if (on) c.classList.add('in');
  });
  links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + key));
  try { history.replaceState(null, '', key === 'all' ? location.pathname + location.search : '#' + key); } catch {}
  if (scroll) scrollTo({ top: 0, behavior: 'smooth' });
}
links.forEach(l => l.addEventListener('click', e => { e.preventDefault(); setFilter(l.getAttribute('href').slice(1)); }));
setFilter(location.hash.slice(1), false);

// Reusable slider: containers 1, 3 and 6
$$('.slider').forEach(slider => {
  const track = $('.track', slider), slides = [...track.children], total = slides.length;
  const dotsBox = $('.dots', slider), bar = $('.progress i', slider);
  const auto = +slider.dataset.auto || 0;
  let i = 0, timer, paused = false;

  const go = n => {
    i = (n + total) % total;
    track.style.transform = `translateX(-${i * 100}%)`;
    slides.forEach((s, k) => s.classList.toggle('active', k === i));
    if (dotsBox) [...dotsBox.children].forEach((d, k) => d.classList.toggle('active', k === i));
    if (bar) { bar.classList.remove('run'); void bar.offsetWidth; if (auto) bar.classList.add('run'); }
  };
  const restart = () => {
    clearInterval(timer);
    if (auto && !paused) timer = setInterval(() => go(i + 1), auto);
  };

  $('.prev', slider)?.addEventListener('click', () => { go(i - 1); restart(); });
  $('.next', slider)?.addEventListener('click', () => { go(i + 1); restart(); });

  if (dotsBox) slides.forEach((_, k) => {
    const d = document.createElement('button');
    d.setAttribute('aria-label', `Go to slide ${k + 1}`);
    d.onclick = () => { go(k); restart(); };
    dotsBox.appendChild(d);
  });
  if (bar && auto) bar.style.setProperty('--t', auto + 'ms');

  // Pause on hover, swipe on touch, arrow keys when focused
  slider.addEventListener('mouseenter', () => { paused = true; clearInterval(timer); bar?.style.setProperty('animation-play-state', 'paused'); });
  slider.addEventListener('mouseleave', () => { paused = false; go(i); restart(); bar?.style.removeProperty('animation-play-state'); });
  let x0 = 0;
  slider.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
  slider.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); restart(); }
  });
  slider.tabIndex = 0;
  slider.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { go(i + 1); restart(); }
    if (e.key === 'ArrowLeft') { go(i - 1); restart(); }
  });
  go(0); restart();
});

// Container 5: buttons A and B
const seasons = {
  A: ['Green hills & waterfalls', 'The Sahyadri range turns lush and misty from June to September.', ['Lonavala', 'Malshej Ghat', 'Bhandardara']],
  B: ['Cool days & open roads', 'October to February is ideal for caves, beaches and vineyards.', ['Ajanta & Ellora', 'Konkan coast', 'Nashik']]
};
const wk = { A: 'Malshej Ghat|Bhandardara|Lonavala|Western Ghats', B: 'Ajanta Caves|Ellora Caves|Konkan' }, lc = { A: 'images/monsoon.jpg', B: 'images/winter.jpg' };
const panel = $('#panel');
$$('.tabs button').forEach(btn => btn.addEventListener('click', () => {
  $$('.tabs button').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', b === btn); });
  const [t, p, chips] = seasons[btn.dataset.t];
  $('#c5title').textContent = t;
  $('#c5text').textContent = p;
  const img = $('#c5img'); img.dataset.wiki = wk[btn.dataset.t]; img.dataset.local = lc[btn.dataset.t]; addPhoto(img, 500);
  $('#c5chips').innerHTML = chips.map(c => `<span>${c}</span>`).join('');
  panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
}));

// Photos: your own file in /images first, then the Wikipedia lead image for the place
const cache = {};
const tryImg = src => new Promise((ok, no) => {
  const im = new Image(); im.alt = ''; im.onload = () => ok(im); im.onerror = no; im.src = src;
});
async function summary(title) {
  if (!cache[title]) {
    try {
      const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
      cache[title] = r.ok ? await r.json() : {};
    } catch { cache[title] = {}; }
  }
  return cache[title];
}
async function candidates(title, w) {
  const d = await summary(title), t = d.thumbnail?.source;
  return [t && t.replace(/\/\d+px-/, `/${w}px-`), t, d.originalimage?.source].filter(Boolean);
}
async function addPhoto(el, w = 500) {
  el.querySelector(':scope > .ph')?.remove();
  let im;
  if (el.dataset.local) { try { im = await tryImg(el.dataset.local); } catch {} }
  // "Title A|Title B" = try each Wikipedia article until one has a photo
  for (const title of (el.dataset.wiki || '').split('|')) {
    if (im) break;
    for (const u of await candidates(title, w)) { try { im = await tryImg(u); break; } catch {} }
  }
  if (!im) return;              // keeps the gradient artwork if nothing loads
  im.className = 'ph';
  el.prepend(im);
  requestAnimationFrame(() => im.classList.add('ok'));
}
$$('[data-wiki]').forEach(el => addPhoto(el, el.classList.contains('slide') ? 960 : 500));