import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createHeroScene } from './scene.js';

gsap.registerPlugin(ScrollTrigger);
window.__laminaReady = true;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* =========================================================
   SMOOTH SCROLL (Lenis + GSAP ticker)
   ========================================================= */
const lenis = new Lenis({ duration: 1.2, smoothWheel: !reduced, wheelMultiplier: 0.9 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();

$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const target = a.getAttribute('href');
    if (target.length < 2) return;
    e.preventDefault();
    lenis.scrollTo(target === '#top' ? 0 : target, { duration: 1.6 });
  });
});

/* =========================================================
   TEXT SPLITTING
   ========================================================= */
function splitChars(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  return [...text].map((ch) => {
    const s = document.createElement('span');
    s.className = 'char';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? ' ' : ch;
    el.appendChild(s);
    return s;
  });
}

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  return words.map((w) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = w;
    el.appendChild(s);
    el.appendChild(document.createTextNode(' '));
    return s;
  });
}

const heroChars = $$('.hero__title [data-split]').map(splitChars);
const footerChars = splitChars($('.footer__giant [data-split]'));

/* =========================================================
   HERO 3D
   ========================================================= */
let hero3d = null;
try { hero3d = createHeroScene($('.hero__canvas')); } catch (err) { console.warn('WebGL indisponível', err); }

/* =========================================================
   PRELOADER → INTRO
   ========================================================= */
function intro() {
  const count = $('.preloader__count');
  const counter = { v: 0 };
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  gsap.set(heroChars.flat(), { yPercent: 110 });
  gsap.set('.reveal-up', { y: 30, opacity: 0 });
  gsap.set('.nav', { yPercent: -100 });

  tl.to(counter, {
    v: 100, duration: reduced ? 0.3 : 2.2, ease: 'power3.inOut',
    onUpdate: () => { count.textContent = String(Math.round(counter.v)).padStart(3, '0'); },
  })
    .to('.preloader__bar span', { scaleX: 1, duration: reduced ? 0.3 : 2.2, ease: 'power3.inOut' }, 0)
    .to('.preloader__inner', { yPercent: -30, opacity: 0, duration: 0.6, ease: 'power3.in' })
    .to('.preloader__panels span', { yPercent: -100, duration: 1, stagger: 0.07, ease: 'expo.inOut' }, '-=0.2')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('.preloader').style.display = 'none';
      lenis.start();
    })
    .to({ p: 0 }, { p: 1, duration: 2.4, ease: 'none', onUpdate() { hero3d?.setIntro(this.targets()[0].p); } }, '-=1.1')
    .to(heroChars.flat(), { yPercent: 0, duration: 1.3, stagger: 0.035, ease: 'expo.out' }, '<0.1')
    .to('.nav', { yPercent: 0, duration: 1 }, '<0.3')
    .to('.reveal-up', { y: 0, opacity: 1, duration: 1, stagger: 0.08 }, '<0.2');
}
intro();

/* =========================================================
   HERO SCROLL PARALLAX
   ========================================================= */
ScrollTrigger.create({
  trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
  onUpdate: (self) => hero3d?.setScroll(self.progress),
});
gsap.to('.hero__title', {
  yPercent: -25, scale: 0.92, opacity: 0.2, ease: 'none',
  scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
});
gsap.to('.hero__title .line--outline', {
  xPercent: 12, ease: 'none',
  scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
});

/* =========================================================
   NAV: hide on scroll down, solid after hero + progress bar
   ========================================================= */
const nav = $('.nav');
const progressBar = $('.progress span');
let lastY = 0;
lenis.on('scroll', ({ scroll, limit }) => {
  nav.classList.toggle('is-hidden', scroll > lastY && scroll > 300);
  nav.classList.toggle('is-solid', scroll > 80);
  lastY = scroll;
  progressBar.style.transform = `scaleX(${limit ? scroll / limit : 0})`;
});

/* =========================================================
   MARQUEE — velocity reactive
   ========================================================= */
const rows = $$('.marquee__row').map((row, i) => ({ track: $('.marquee__track', row), x: 0, w: 0, dir: i % 2 ? 1 : -1 }));
const measureMarquee = () => rows.forEach((r) => { r.w = r.track.scrollWidth / 2; });
measureMarquee();
window.addEventListener('resize', measureMarquee);
document.fonts?.ready.then(measureMarquee);

let boost = 0, scrollDir = 1;
gsap.ticker.add((_, dt) => {
  const v = lenis.velocity || 0;
  if (Math.abs(v) > 0.5) scrollDir = Math.sign(v);
  boost += (Math.min(Math.abs(v), 40) - boost) * 0.08;
  rows.forEach((r) => {
    if (!r.w) return;
    r.x += r.dir * scrollDir * (1 + boost * 0.6) * dt * 0.06;
    r.x = (((r.x % r.w) + r.w) % r.w) - r.w;
    r.track.style.transform = `translate3d(${r.x}px,0,0) skewX(${-scrollDir * Math.min(boost, 20) * 0.4}deg)`;
  });
});

/* =========================================================
   MANIFESTO — word-by-word fill
   ========================================================= */
const words = splitWords($('[data-words]'));
gsap.to(words, {
  opacity: 1, stagger: 0.1, ease: 'none',
  scrollTrigger: { trigger: '.manifesto', start: 'top 70%', end: 'bottom 60%', scrub: 1 },
});

/* =========================================================
   SERVICES — pinned horizontal scroll
   ========================================================= */
const track = $('.services__track');
const hDistance = () => track.scrollWidth - window.innerWidth;
const horizontal = gsap.to(track, {
  x: () => -hDistance(), ease: 'none',
  scrollTrigger: {
    trigger: '.services', start: 'top top', end: () => '+=' + hDistance(),
    pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
    onUpdate: (self) => gsap.set('.services__bar span', { scaleX: self.progress }),
  },
});

$$('.card').forEach((card) => {
  ScrollTrigger.create({
    trigger: card, containerAnimation: horizontal, start: 'left 85%',
    onEnter: () => card.classList.add('is-in'),
  });
  gsap.fromTo(card, { rotate: 4, y: 60 }, {
    rotate: -2, y: -20, ease: 'none',
    scrollTrigger: { trigger: card, containerAnimation: horizontal, start: 'left right', end: 'right left', scrub: true },
  });
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
  card.addEventListener('click', () => {
    const chip = $(`.chip[data-value="${card.dataset.service}"]`);
    chip?.click();
    lenis.scrollTo('#agendar', { duration: 1.8 });
  });
});

/* =========================================================
   STATS — counters
   ========================================================= */
$$('[data-count]').forEach((el) => {
  const end = parseFloat(el.dataset.count);
  const dec = parseInt(el.dataset.decimals || '0', 10);
  const suffix = el.dataset.suffix || '';
  const obj = { v: 0 };
  const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suffix;
  el.textContent = fmt(0);
  gsap.to(obj, {
    v: end, duration: 2.4, ease: 'expo.out',
    scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    onUpdate: () => { el.textContent = fmt(obj.v); },
  });
});

/* =========================================================
   RITUAL — heading line reveal + stacking cards
   ========================================================= */
const ritualTitle = $('[data-reveal-lines]');
ritualTitle.innerHTML = ritualTitle.innerHTML
  .split(/<br\s*\/?>/i)
  .map((l) => `<span class="l"><span>${l}</span></span>`)
  .join('');
gsap.from('.ritual__head .l > span', {
  yPercent: 110, duration: 1.2, stagger: 0.12, ease: 'expo.out',
  scrollTrigger: { trigger: '.ritual__head', start: 'top 75%' },
});

const rcards = $$('.rcard');
rcards.forEach((card, i) => {
  const next = rcards[i + 1];
  if (!next) return;
  gsap.to(card, {
    scale: 0.9 - (rcards.length - i) * 0.015, filter: 'brightness(0.45)', ease: 'none',
    scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 15%', scrub: true },
  });
});
gsap.from('.rcard__n', {
  yPercent: 40, opacity: 0, stagger: 0.2, ease: 'expo.out', duration: 1.4,
  scrollTrigger: { trigger: '.ritual__stack', start: 'top 80%' },
});

/* =========================================================
   TEAM — cursor-following preview
   ========================================================= */
const preview = $('.preview');
const pInner = $('.preview__inner');
const pX = gsap.quickTo(preview, 'x', { duration: 0.6, ease: 'power3' });
const pY = gsap.quickTo(preview, 'y', { duration: 0.6, ease: 'power3' });
const pR = gsap.quickTo(preview, 'rotation', { duration: 0.8, ease: 'power3' });
let lastPX = 0;

if (finePointer) {
  window.addEventListener('pointermove', (e) => {
    pX(e.clientX); pY(e.clientY);
    pR(gsap.utils.clamp(-15, 15, (e.clientX - lastPX) * 0.6));
    lastPX = e.clientX;
  });
  $$('.member').forEach((m) => {
    m.addEventListener('pointerenter', () => {
      $('.preview__initial').textContent = m.dataset.name[0];
      $('.preview__role').textContent = `${m.dataset.name} — ${m.dataset.role}`;
      pInner.style.setProperty('--pc', m.dataset.color);
      gsap.to(preview, { opacity: 1, scale: 1, duration: 0.5, ease: 'expo.out' });
      gsap.fromTo('.preview__initial', { yPercent: 60 }, { yPercent: 0, duration: 0.7, ease: 'expo.out' });
    });
    m.addEventListener('pointerleave', () => gsap.to(preview, { opacity: 0, scale: 0.6, duration: 0.4, ease: 'power3.out' }));
  });
}
gsap.from('.member', {
  yPercent: 60, opacity: 0, stagger: 0.1, duration: 1.2, ease: 'expo.out',
  scrollTrigger: { trigger: '.team__list', start: 'top 80%' },
});

/* =========================================================
   GENERIC REVEALS
   ========================================================= */
$$('.booking__head .big, .services__intro .big').forEach((el) => {
  gsap.from(el, {
    yPercent: 30, opacity: 0, duration: 1.4, ease: 'expo.out',
    scrollTrigger: { trigger: el, start: 'top 85%' },
  });
});
gsap.set(footerChars, { yPercent: 100 });
gsap.to(footerChars, {
  yPercent: 0, stagger: 0.06, duration: 1.4, ease: 'expo.out',
  scrollTrigger: { trigger: '.footer__giant', start: 'top 95%' },
});

/* =========================================================
   CURSOR + MAGNETIC
   ========================================================= */
if (finePointer) {
  const cursor = $('.cursor');
  const cText = $('.cursor__text');
  const dX = gsap.quickTo('.cursor__dot', 'x', { duration: 0.1 });
  const dY = gsap.quickTo('.cursor__dot', 'y', { duration: 0.1 });
  const rX = gsap.quickTo('.cursor__ring', 'x', { duration: 0.45, ease: 'power3' });
  const rY = gsap.quickTo('.cursor__ring', 'y', { duration: 0.45, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { dX(e.clientX); dY(e.clientY); rX(e.clientX); rY(e.clientY); });

  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], [data-hover], a, button, input');
    cursor.classList.remove('is-hover', 'is-text');
    if (!t) return;
    if (t.dataset.cursor) { cText.textContent = t.dataset.cursor; cursor.classList.add('is-text'); }
    else cursor.classList.add('is-hover');
  });

  $$('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    el.addEventListener('pointerleave', () => { gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.35)' }); });
  });
}

/* =========================================================
   LIVE CLOCK (São Paulo)
   ========================================================= */
const clockEl = $('[data-clock]');
const tick = () => {
  clockEl.textContent = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date());
};
tick();
setInterval(tick, 1000);

/* =========================================================
   BOOKING
   ========================================================= */
const state = { service: null, price: 0, day: null, dayLabel: null, time: null };
const sum = (k) => $(`[data-sum="${k}"]`);

function bump(el) { gsap.fromTo(el, { scale: 0.9 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' }); }

function updateSummary() {
  sum('service').textContent = state.service || '—';
  sum('day').textContent = state.dayLabel || '—';
  sum('time').textContent = state.time || '—';
  const priceEl = sum('price');
  const from = { v: parseInt(priceEl.textContent.replace(/\D/g, ''), 10) || 0 };
  gsap.to(from, { v: state.price, duration: 0.8, ease: 'expo.out', onUpdate: () => { priceEl.textContent = `R$ ${Math.round(from.v)}`; } });
}

function selectIn(group, btn) {
  $$('button', group).forEach((b) => b.classList.toggle('is-active', b === btn));
  bump(btn);
}

// Services
const serviceGroup = $('[data-group="service"]');
$$('.chip', serviceGroup).forEach((chip) => {
  chip.addEventListener('click', () => {
    selectIn(serviceGroup, chip);
    state.service = chip.dataset.value;
    state.price = parseInt(chip.dataset.price, 10);
    updateSummary();
  });
});

// Days (next 10 open days, Sunday closed)
const dayGroup = $('[data-group="day"]');
const timeGroup = $('[data-group="time"]');
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' });
const d = new Date();
let added = 0;
while (added < 10) {
  if (d.getDay() !== 0) {
    const date = new Date(d);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'day';
    b.innerHTML = `<small>${added === 0 ? 'hoje' : weekday.format(date).replace('.', '')}</small><strong>${String(date.getDate()).padStart(2, '0')}</strong>`;
    b.addEventListener('click', () => {
      selectIn(dayGroup, b);
      state.day = date.toDateString();
      state.dayLabel = longDate.format(date);
      state.time = null;
      renderTimes(date);
      updateSummary();
    });
    dayGroup.appendChild(b);
    added++;
  }
  d.setDate(d.getDate() + 1);
}

// Times — pseudo-random "booked" slots seeded per day
function renderTimes(date) {
  timeGroup.innerHTML = '';
  let seed = date.getDate() * 31 + date.getMonth() * 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const btns = [];
  for (let h = 9; h < 21; h++) {
    for (const m of [0, 30]) {
      const label = `${String(h).padStart(2, '0')}:${m ? '30' : '00'}`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'time';
      b.textContent = label;
      const past = isToday && (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes()));
      b.disabled = past || rand() < 0.3;
      b.addEventListener('click', () => { selectIn(timeGroup, b); state.time = label; updateSummary(); });
      timeGroup.appendChild(b);
      btns.push(b);
    }
  }
  gsap.from(btns, { y: 20, opacity: 0, stagger: 0.015, duration: 0.6, ease: 'expo.out' });
}
timeGroup.innerHTML = '<span class="mono" style="color:var(--muted)">Escolha um dia primeiro →</span>';

// Submit
const form = $('.booking__form');
const msg = $('.summary__msg');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.elements.name;
  const phone = form.elements.phone;
  $$('.field').forEach((f) => f.classList.remove('is-error'));

  const missing = [];
  if (!state.service) missing.push('serviço');
  if (!state.day) missing.push('dia');
  if (!state.time) missing.push('horário');
  if (!name.value.trim()) { missing.push('nome'); name.closest('.field').classList.add('is-error'); }
  if (phone.value.replace(/\D/g, '').length < 10) { missing.push('WhatsApp'); phone.closest('.field').classList.add('is-error'); }

  if (missing.length) {
    msg.textContent = `Falta: ${missing.join(', ')}`;
    gsap.fromTo('.summary', { x: -10 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
    return;
  }
  msg.textContent = '';
  openSuccess(name.value.trim().split(' ')[0]);
});

const success = $('.success');
function openSuccess(firstName) {
  $('.success__detail').textContent = `${firstName}, seu ${state.service} está garantido — ${state.dayLabel} às ${state.time}. Chega 5 min antes que a toalha já vai estar quente.`;
  $('.success__code').textContent = `CÓDIGO · LMN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  success.classList.add('is-open');
  success.setAttribute('aria-hidden', 'false');
  lenis.stop();
  gsap.timeline()
    .to(success, { clipPath: 'circle(150% at 50% 50%)', duration: 1.1, ease: 'expo.inOut' })
    .from('.success__inner > *', { y: 60, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out' }, '-=0.4');
}
$('.success__close').addEventListener('click', () => {
  gsap.to(success, {
    clipPath: 'circle(0% at 50% 50%)', duration: 0.9, ease: 'expo.inOut',
    onComplete: () => { success.classList.remove('is-open'); success.setAttribute('aria-hidden', 'true'); lenis.start(); },
  });
});

/* =========================================================
   REFRESH after fonts load (layout-dependent triggers)
   ========================================================= */
document.fonts?.ready.then(() => ScrollTrigger.refresh());
window.addEventListener('load', () => ScrollTrigger.refresh());
