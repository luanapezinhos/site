/* ===== Configurações da landing (edite aqui) ===== */
const CFG = {
  whats: '554899437560',                       // DDI + DDD + número, só dígitos
  msg: 'Oi, Lu! Vim pelo site e quero saber do Acesso Total à galeria 💙',
  insta: '',                                   // cole o link do Instagram quando criar (ex.: https://instagram.com/seuuser)
  preco: 'Valor combinado no WhatsApp'         // ex.: 'R$ 00,00 por mês'
};
/* ================================================== */
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.wa').forEach(a => {
  a.href = `https://wa.me/${CFG.whats}?text=${encodeURIComponent(CFG.msg)}`;
  a.target = '_blank'; a.rel = 'noopener';
});
const ig = $('#ig');
if (CFG.insta) { ig.href = CFG.insta; ig.target = '_blank'; ig.rel = 'noopener'; }
else { ig.removeAttribute('href'); ig.classList.add('off'); ig.insertAdjacentHTML('beforeend', ' <small>em breve</small>'); }
$('#preco').textContent = CFG.preco;

$('#gate-yes').onclick = () => {
  try { localStorage.setItem('age18', '1'); } catch (e) {}
  $('#gate').hidden = true;
};

const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.rv').forEach(el => io.observe(el));

function countUp(el, to) {
  if (reduce || to < 2) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 1200;
  (function step(t) {
    const p = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* Contador real: lê stats.json, gerado por contar.sh */
fetch('stats.json?' + Date.now()).then(r => r.json()).then(s => {
  if (!(s.fotos + s.videos > 0)) return;
  const band = $('#contador'); band.hidden = false;
  const vals = { fotos: s.fotos, videos: s.videos, cats: 9 };
  const go = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return;
    band.querySelectorAll('b').forEach(b => countUp(b, vals[b.dataset.k]));
    go.disconnect();
  }, { threshold: .4 });
  go.observe(band);
  if (s.atualizado) $('#upd').textContent = 'Atualizado em ' + s.atualizado.split('-').reverse().join('/');
}).catch(() => {});
