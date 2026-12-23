import { Sheet, EM, glyph, thing, rgb } from './sheet.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sheet = null;

/* The two timelines */
const frame = $('#original iframe');
function show(era, jump) {
  root.dataset.era = era;
  for (const a of $$('nav a')) a.toggleAttribute('aria-current', a.hash === '#' + era);
  if (era === '2020') frame.src ||= frame.dataset.src;
  document.title = era === '2020' ? 'Neumorphism as we made it in 2020 | Dev24' : 'Neumorphism, from two CSS shadows to one lit sheet | Dev24';
  if (sheet) { sheet.off = era === '2020'; sheet.touch(); }
  if (jump) scrollTo({ top: 0, behavior: 'instant' });
}
for (const a of $$('a[href="#2020"], a[href="#2026"]')) a.addEventListener('click', (event) => {
  event.preventDefault();
  history.pushState(null, '', a.hash);
  show(a.hash.slice(1), true);
});
addEventListener('popstate', () => show(['#2020', '#story'].includes(location.hash) ? '2020' : '2026'));
show(root.dataset.era);
$('a[href="#story"]').addEventListener('click', (event) => { event.preventDefault(); $('#story').scrollIntoView(); });

/* Contrast, as the accessibility guidelines measure it */
const bright = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [bright(a), bright(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(1) + ' to 1'; };
$('#ratio').textContent = contrast('#926082', '#48233c');

/* 2020: the pill, line by line */
const LINES = [
  ['The colour of the page', 'background: #48233c;'],
  ['Corners as round as they go', 'border-radius: calc(150px / 3.5);'],
  ['Light from the top left', 'box-shadow: -6px -6px 6px #926082,'],
  ['Dark on the other side', '6px 6px 6px #1b1b1b;'],
  ['After a click the shadows go inside', 'inset 6px 6px 6px #926082, inset -6px -6px 6px #1b1b1b'],
];
const pill = $('.table i');
const buttons = LINES.map(([name, code], i) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.append(name, Object.assign(document.createElement('code'), { textContent: code }));
  b.onclick = () => build(i);
  li.append(b);
  $('#steps').append(li);
  return b;
});
function build(at) {
  buttons.forEach((b, i) => { b.classList.toggle('in', i <= at); b.toggleAttribute('aria-current', i === at); });
  const inside = at === 4;
  Object.assign(pill.style, {
    background: inside ? 'linear-gradient(-145deg, #926082, #48233c)' : '#48233c',
    outline: at < 2 ? '2px dashed #ffffff55' : '0',
    width: inside ? '200px' : '100px',
    height: inside ? '200px' : '300px',
    borderRadius: at < 1 ? '0' : inside ? '50%' : '86px',
    boxShadow: inside ? 'inset 12px 12px 12px #926082, inset -12px -12px 12px #1b1b1b' : [at >= 2 ? '-12px -12px 12px #926082' : '0 0 0 #0000', at >= 3 ? '12px 12px 12px #1b1b1b' : '0 0 0 #0000'].join(', '),
  });
}
build(3);
for (const input of $$('#walk input')) { const set = () => input.parentNode.style.setProperty('--t', input.value / 1000); input.oninput = set; set(); }

/* 2026 */
const spring = (at, k = 200, c = 17) => ({ at, to: at, v: 0, step(dt) {
  for (let i = 0; i < 4; i++) { this.v += ((this.to - this.at) * k - this.v * c) * (dt / 4); this.at += (this.v * dt) / 4; }
  if (calm.matches || (Math.abs(this.v) < 0.01 && Math.abs(this.to - this.at) < 0.002)) { this.at = this.to; this.v = 0; return false; }
  return true;
} });

const FORMS = [['flat', 'Raised'], ['dome', 'Dome'], ['dish', 'Dish'], ['ring', 'Ring'], ['terraces', 'Terraces'], ['cone', 'Cone'], ['groove', 'Groove'], ['ripples', 'Ripples'], ['knob', 'Knob'], ['ribs', 'Ribs'], ['studs', 'Studs'], ['twist', 'Twist']];
for (const [form, name] of FORMS) {
  const li = document.createElement('li');
  li.innerHTML = `<button type="button" aria-pressed="false"><i data-c data-z="24" data-form="${form}" data-b="17" ${['flat', 'dish', 'ribs', 'studs'].includes(form) ? 'data-r="54"' : 'data-round'}></i>${name}</button>`;
  $('#grid').append(li);
}

async function start() {
  await document.fonts.load('700 100px Outfit');
  sheet = new Sheet($('#sheet canvas'));
  root.classList.add('gl');
  sheet.off = root.dataset.era === '2020';
  Object.assign(window, { sheet });
  const all = [];
  const moving = (dt) => { let busy = false; for (const [s, set] of all) { const on = s.step(dt || 1 / 60); if (on || s.was !== s.at) { set(s.at); s.was = s.at; busy = true; } } return busy; };
  const stir = () => sheet.run(moving);
  const track = (s, set) => { all.push([s, set]); s.was = s.at; return s; };

  /* The lamp */
  const bulb = $('#lamp');
  const seat = () => { bulb.style.translate = `${sheet.lamp.x}px ${sheet.lamp.y}px`; };
  const lampX = track(spring(sheet.lamp.x, 70, 15), (v) => { sheet.lamp.x = v; seat(); });
  const lampY = track(spring(sheet.lamp.y, 70, 15), (v) => { sheet.lamp.y = v; seat(); });
  const lampZ = track(spring(210, 120, 18), (v) => { sheet.lamp.z = v; });
  const flash = track(spring(1, 120, 18), (v) => { sheet.flash[3] = v; });
  seat();
  const hang = (x, y) => { lampX.to = x; lampY.to = y; stir(); };
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch' && (event.clientX || event.clientY)) hang(event.clientX, event.clientY); }, { passive: true });
  bulb.addEventListener('pointerdown', (event) => {
    bulb.setPointerCapture(event.pointerId);
    const move = (e) => hang(e.clientX, e.clientY);
    bulb.addEventListener('pointermove', move);
    bulb.addEventListener('lostpointercapture', () => bulb.removeEventListener('pointermove', move), { once: true });
  });

  /* Fingers in the rubber */
  let slot = 0;
  const dips = Array.from({ length: 8 }, (_, i) => track(spring(0, 380, 11), (v) => { sheet.pokes[i * 4 + 2] = v; }));
  const poke = (x, y) => { slot = (slot + 1) % 8; sheet.pokes[slot * 4] = x; sheet.pokes[slot * 4 + 1] = y; dips[slot].to = 26; stir(); return slot; };
  const letGo = (i) => {
    dips[i].to = 0;
    stir();
    if (calm.matches) return;
    const at = i * 4;
    sheet.waves[at] = 9;
    sheet.waves[at + 1] = 0;
    sheet.run((dt) => { sheet.waves[at + 1] += dt; if (sheet.waves[at + 1] > 1.9) { sheet.waves[at] = 0; return false; } return true; });
  };
  let finger = null;
  const bare = (event) => !event.target.closest('button, input, label, a, #lamp') && event.target.closest('#now');
  addEventListener('pointerdown', (event) => { if (event.pointerType !== 'touch' && !event.button && bare(event)) finger = poke(event.pageX, event.pageY); });
  addEventListener('pointermove', (event) => { if (finger === null) return; getSelection()?.removeAllRanges(); sheet.pokes[finger * 4] = event.pageX; sheet.pokes[finger * 4 + 1] = event.pageY; }, { passive: true });
  for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => { if (finger !== null) letGo(finger); finger = null; });
  addEventListener('click', (event) => { if (event.pointerType === 'touch' && bare(event)) { const i = poke(event.pageX, event.pageY); setTimeout(() => letGo(i), 160); } });

  /* The title comes up through the sheet */
  const WORD = [...'Neumorphism'];
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = '700 100px Outfit';
  const wide = (ch) => pen.measureText(ch).width / 100;
  const rise = WORD.map(() => spring(calm.matches ? 1 : 0, 60, 9));
  rise.forEach((s) => track(s, () => {}));
  rise.forEach((s, i) => setTimeout(() => { s.to = 1; stir(); }, 250 + i * 70));
  sheet.stages.set('title', ({ x, y, w, h }, push) => {
    const rows = w < 700 ? [WORD.slice(0, 3), WORD.slice(3, 7), WORD.slice(7)] : [WORD];
    const size = Math.min(...rows.map((r) => (w * 0.9) / r.reduce((sum, ch) => sum + wide(ch), 0)), (h / rows.length) * 1.15);
    let n = 0;
    rows.forEach((r, k) => {
      let at = x - (r.reduce((sum, ch) => sum + wide(ch), 0) * size) / 2;
      for (const ch of r) {
        const s = rise[n++].at;
        push({ x: at + (wide(ch) * size) / 2, y: y + (k - (rows.length - 1) / 2) * size * 0.95, w: size * EM, h: size * EM, kind: glyph(sheet, ch), c: [0, 0, 0], z: s * Math.min(30, size * 0.16), n: 2.1 });
        at += wide(ch) * size;
      }
    });
  });

  /* Things behind the sheet */
  const air = track(spring(0.35, 90, 14), () => {});
  sheet.stages.set('things', ({ x, y, w, h }, push) => {
    const phone = w < 700;
    const out = 1 - air.at;
    const size = phone ? w * 0.37 : Math.min(h * 0.92, w * 0.19);
    ['key', 'leaf', 'scissors', 'nut', 'clip', 'spoon'].forEach((name, i) => {
      const px = phone ? x + ((i % 3) - 1) * w * 0.32 : x + (i - 2.5) * w * 0.158;
      const py = phone ? y + (i < 3 ? -0.24 : 0.26) * h : y + Math.sin(i * 2.1) * h * 0.05;
      push({ x: px, y: py, w: size, h: size, turn: Math.sin(i * 3.3 + 1) * 0.45, kind: thing(sheet, name), c: [0, 0, 0], z: size * (0.045 + out * 0.075), n: 1.15 + out * out * 4.4 });
    });
  });
  const slider = (input, set) => { const go = () => { input.parentNode.style.setProperty('--v', (input.value - input.min) / (input.max - input.min)); set(+input.value); stir(); sheet.touch(); }; input.addEventListener('input', go); go(); };
  slider($('#air'), (v) => { air.to = v / 100; });

  /* A piece goes in or out */
  const height = (el, z, glow) => {
    const p = el.sheet ||= { z: +el.dataset.z || 0, glow: el.dataset.lamp === 'on' ? 1 : 0 };
    p.move ||= track(spring(p.z, 210, 13), (v) => { p.z = v; });
    p.move.to = z;
    if (glow !== undefined) p.glow = glow;
    stir();
    sheet.touch();
  };
  for (const b of $$('#grid button')) b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); height($('i', b), on ? -24 : 24); });
  for (const b of $$('.key')) b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    height($('i', b), on ? -12 : 17);
    if ($('em', b)) height($('em', b), on ? 1 : -3, on ? 1 : 0);
  });

  /* The panel */
  sheet.stages.set('clock', ({ x, y, w }, push) => {
    const now = new Date();
    const R = w / 2;
    const s = now.getSeconds();
    const m = now.getMinutes() + s / 60;
    const h = now.getHours() + m / 60;
    const part = (angle, from, to, thick, z, lamp) => { const mid = (from + to) / 2; push({ x: x + Math.sin(angle) * mid * R, y: y - Math.cos(angle) * mid * R, w: thick * R, h: (to - from) * R, turn: angle, r: thick * R * 0.5, c: lamp ? sheet.lit : [0, 0, 0], finish: lamp ? 1 : 0, z, n: thick * R * 0.42 }); };
    for (let i = 0; i < 12; i++) part((i / 6) * Math.PI, i % 3 ? 0.75 : 0.66, 0.84, i % 3 ? 0.075 : 0.1, 8);
    part((h / 6) * Math.PI, -0.1, 0.44, 0.13, 13);
    part((m / 30) * Math.PI, -0.1, 0.62, 0.1, 13);
    part((s / 30) * Math.PI, 0.6, 0.72, 0.05, 2, true);
    push({ x, y, w: R * 0.24, h: R * 0.24, r: 99, c: [0, 0, 0], z: 8, n: R * 0.08 });
  });
  setInterval(() => { const r = $('.clock').getBoundingClientRect(); if (!sheet.off && !document.hidden && r.bottom > 0 && r.top < innerHeight) sheet.touch(); }, 1000);

  const dial = (input, set) => {
    const el = input.closest('.dial');
    const min = +input.min; const max = +input.max;
    const go = () => { el.style.setProperty('--turn', ((input.value - min) / (max - min)) * 270 - 135 + 'deg'); set(+input.value); stir(); sheet.touch(); };
    input.addEventListener('input', go);
    input.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      input.focus({ focusVisible: false });
      input.setPointerCapture(event.pointerId);
      const r = $('i', el).getBoundingClientRect();
      const move = (e) => {
        const angle = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180) / Math.PI;
        input.value = min + ((Math.max(-135, Math.min(135, angle)) + 135) / 270) * (max - min);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      input.addEventListener('pointermove', move);
      input.addEventListener('lostpointercapture', () => input.removeEventListener('pointermove', move), { once: true });
    });
    go();
  };
  dial($('#tall'), (v) => { lampZ.to = v; });
  dial($('#bright'), (v) => { flash.to = v / 100; });

  sheet.lit = rgb('#ff9ad0');
  const MADE = { rubber: [0.62, 0], satin: [0.12, 0], felt: [1, 1] };
  const colour = [0, 1, 2].map((i) => track(spring(sheet.sheet[i], 60, 16), (v) => { sheet.sheet[i] = v; }));
  const made = [0, 1].map((i) => track(spring(sheet.finish[i], 60, 16), (v) => { sheet.finish[i] = Math.max(0, Math.min(1, v)); }));
  const relief = track(spring(1, 90, 14), (v) => { sheet.relief = v; });
  let page = '#48233c';
  const numbers = () => {
    const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
    $('#r1').textContent = `Its bright edge has a contrast of about ${contrast(page === '#48233c' ? '#926082' : mix(page, 210, 0.36), page)}`;
    $('#r2').textContent = `The lamp has ${contrast('#ff9ad0', page)}`;
  };
  numbers();
  $('#board').addEventListener('input', (event) => {
    const { name, id, value, checked } = event.target;
    if (name === 'sheet') { page = value; rgb(value).forEach((c, i) => { colour[i].to = c; }); root.style.setProperty('--page', value); numbers(); }
    if (name === 'made') { MADE[value].forEach((c, i) => { made[i].to = c; }); $('.tabs').style.setProperty('--at', Object.keys(MADE).indexOf(value)); }
    if (id === 'relief') { relief.to = checked ? 1 : 0; height($('.switch em'), checked ? 1 : -3, checked ? 1 : 0); }
    stir();
  });
  document.addEventListener('transitionrun', (event) => { if (!event.target.closest('#now')) return; let left = 0.6; sheet.run((dt) => (left -= dt) > 0); });

  slider($('#eyes'), (v) => { const k = v / 100; $('#haze').style.backdropFilter = $('#haze').style.webkitBackdropFilter = v ? `blur(${k * 9}px) contrast(${1 - k * 0.62}) brightness(${1 - k * 0.3})` : 'none'; });
  sheet.touch();
}
start().catch((error) => { console.warn(error); root.classList.remove('gl'); sheet = null; });
