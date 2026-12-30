{
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = q => document.querySelector(q);

/* Each line plays once, the first time it is properly in view.
   Without JavaScript, or with reduced motion, the finished state is what shows. */
if (!calm) {
  const played = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    played.unobserve(e.target);
    const part = e.target.closest('.play');
    setTimeout(() => {
      part.classList.remove('pre');
      if (part.matches('.air')) clearAir();
    }, part.matches('.hb') ? 1500 : 800);
  }), { threshold: .55 });
  document.querySelectorAll('.play').forEach(p => {
    p.classList.add('pre');
    played.observe(p.querySelector('.line'));
  });
}

/* ModelBump: the next model due to be switched off, from ModelBump's own registry.
   The list below is the fallback if the registry can't be reached. */
const known = [
  ['OpenAI', 'gpt-5.1', '2027-04-01', 'gpt-6-sol'],
  ['Google', 'gemini-3.1-flash-lite', '2027-05-07', 'gemini-3.5-flash-lite'],
  ['Google', 'gemini-embedding-001', '2028-05-14', 'gemini-embedding-2'],
];
const REG = 'https://raw.githubusercontent.com/imhammad/modelbump/main/src/modelbump/registry/data/';
const readRegistry = (who, text) => text.split(/\n\s*- id: /).slice(1).map(b => {
  const f = k => (b.match(new RegExp('^\\s+' + k + ':\\s*["\']?([^\\s"\'#]+)', 'm')) || [])[1];
  return [who, b.split('\n')[0].trim().replace(/["']/g, ''), f('shutdown'), f('replacement')];
});
function showNext(list) {
  const d = new Date(), today = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const next = list.filter(m => m[1] && m[3] && m[3] !== 'null' && /^\d{4}-\d\d-\d\d$/.test(m[2] || '') && m[2] >= today && m[1].length < 24 && m[3].length < 24)
    .sort((a, b) => a[2].localeCompare(b[2]) || a[1].length - b[1].length)[0];
  if (!next) return;
  const [who, id, off, to] = next;
  const date = new Date(off + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#old').textContent = id;
  $('#new').textContent = to;
  $('#swap-text').textContent = `Your app runs on ${id}, replaced by ${to}.`;
  $('#when').textContent = `${who} switches ${id} off on ${date} and recommends ${to}.`;
  $('.mb .big').classList.toggle('long', Math.max(id.length, to.length) > 14);
}
showNext(known);
Promise.all([['OpenAI', 'openai'], ['Google', 'google'], ['Anthropic', 'anthropic']].map(([who, f]) =>
  fetch(REG + f + '.yaml').then(r => { if (!r.ok) throw r.status; return r.text(); }).then(t => readRegistry(who, t))
)).then(all => showNext(all.flat())).catch(() => {});

/* AirSight: 14 specks for each unit of dust. The air clears from 67 to 12. */
const canvas = $('.air canvas'), g = canvas.getContext('2d');
const specks = Array.from({ length: 67 * 14 }, () => ({
  x: Math.random(), y: Math.random(), r: .8 + Math.random() ** 3 * 5, v: .2 + Math.random(), o: .12 + Math.random() * .4,
}));
let level = calm ? 12 : 67, onScreen = false, W = 0, H = 0;
function paint(t) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#7c5a22';
  const n = level * 14 * Math.max(.35, Math.min(1, W * H / 1.2e6));
  for (let i = 0; i < specks.length && i < n; i++) {
    const p = specks[i];
    g.globalAlpha = p.o * Math.min(1, n - i);
    g.beginPath();
    g.arc(((p.x + t * p.v * 6e-6) % 1) * W, p.y * H + Math.sin(t / 2400 + i) * 5, p.r, 0, 7);
    g.fill();
  }
}
function drift(t) { if (onScreen) { paint(t); requestAnimationFrame(drift); } }
function clearAir() {
  const start = performance.now(), out = $('#fix');
  (function step(t) {
    const u = Math.min(1, Math.max(0, (t - start - 900) / 2100)), e = 1 - (1 - u) ** 3;
    level = 67 - 55 * e;
    out.textContent = Math.round(level);
    if (u < 1) requestAnimationFrame(step);
  })(start);
}
new ResizeObserver(() => {
  const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  W = r.width; H = r.height;
  canvas.width = W * d; canvas.height = H * d;
  g.setTransform(d, 0, 0, d, 0, 0);
  paint(0);
}).observe(canvas);
new IntersectionObserver(e => {
  const was = onScreen;
  onScreen = e[e.length - 1].isIntersecting && !calm;
  if (onScreen && !was) requestAnimationFrame(drift);
}).observe(canvas);

/* Engram: which project this visitor has looked at longest. Kept in memory only. */
const seen = {}, parts = [...document.querySelectorAll('[data-name]')];
let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = Math.min(1, (now - last) / 1000);
  last = now;
  if (document.hidden) return;
  const mid = innerHeight / 2;
  const here = parts.find(p => { const r = p.getBoundingClientRect(); return r.top < mid && r.bottom > mid; });
  if (!here || here.dataset.name === 'Engram') return;
  seen[here.dataset.name] = (seen[here.dataset.name] || 0) + dt;
  const [name, s] = Object.entries(seen).sort((a, b) => b[1] - a[1])[0];
  if (s < 2) return;
  $('#mem').textContent = `You spent ${Math.round(s)} seconds on ${name}, longer than on anything else here.`;
  $('#mem-note').hidden = false;
}, 500);
}
