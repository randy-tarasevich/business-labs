// Class Timer: a projector countdown with optional on-screen steps.
import { beep, setTone } from '../lib/util.js';
import { TIMER_PRESETS } from './timer-presets.js';

const CIRC = 2 * Math.PI * 88;

// Main color while the clock runs, picked by the tool's props.color ('good' green by default, or 'accent' blue).
const MAIN = {
  good: { banner: 'bg-good-soft', step: 'data-[step=now]:border-good data-[step=now]:before:bg-good data-[step=now]:before:border-good', ring: 'var(--good)' },
  accent: { banner: 'bg-accent/15', step: 'data-[step=now]:border-accent data-[step=now]:before:bg-accent data-[step=now]:before:border-accent', ring: 'var(--accent)' },
};
// Banner over the steps: main color while running, warn in the last minute or after halftime, bad at time's up.
const BANNER = 'rounded-xl py-3.5 px-[18px] text-[clamp(18px,2.2vw,26px)] font-bold tone-warn:bg-warn-soft tone-bad:bg-bad tone-bad:text-panel';
// Numbered steps. The current step gets data-step="now", finished ones data-step="past".
const STEPS = 'list-none m-0 p-0 grid gap-2 [counter-reset:s]';
const STEP =
  'grid grid-cols-[44px_minmax(0,1fr)] gap-3 items-center bg-panel border border-line rounded-[10px] py-2.5 px-3.5 text-[clamp(16px,1.8vw,22px)] transition-[border-color,opacity] duration-300 [counter-increment:s] ' +
  'before:content-[counter(s)] before:w-9 before:h-9 before:rounded-full before:grid before:place-items-center before:font-mono before:font-semibold before:text-[18px] before:leading-[normal] before:bg-bg before:border before:border-line ' +
  'data-[step=now]:border-2 data-[step=now]:before:text-panel data-[step=past]:opacity-55';
const INFO = 'bg-panel border border-line rounded-xl py-4 px-[18px] text-[clamp(17px,2vw,24px)] leading-[1.4] grid gap-2';

export function initClassTimer(root) {
  const $ = (sel) => root.querySelector(sel);
  const segments = TIMER_PRESETS[root.dataset.preset] ?? Object.values(TIMER_PRESETS)[0];
  const main = MAIN[root.dataset.color] ?? MAIN.good;

  const ring = $('[data-ring]');
  ring.setAttribute('stroke-dasharray', CIRC);

  let seg, total, remaining, running = false, endAt = 0, raf = 0, fired = {}, soundOn = true;

  segments.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.tab;
    b.dataset.id = s.id;
    b.addEventListener('click', () => choose(s));
    $('[data-tabs]').appendChild(b);
  });

  // Projector view (?embed=1): shrink the whole timer until it fits on one screen, so the clock,
  // every step, and the Start button are visible without scrolling. Normal pages are left alone.
  function fit() {
    if (!document.documentElement.classList.contains('embed')) return;
    // With a zoom set on the timer itself, its box is measured in screen pixels, the same units as
    // innerHeight, even though projector view also zooms the page (global.css).
    const bottom = () => root.getBoundingClientRect().bottom;
    let z = 1;
    root.style.zoom = '1';
    while (bottom() > window.innerHeight - 8 && z > 0.5) {
      z -= 0.02;
      root.style.zoom = String(z);
    }
  }
  window.addEventListener('resize', fit);
  document.fonts?.ready.then(fit);

  function choose(s) {
    seg = s;
    total = s.secs;
    remaining = total;
    running = false;
    fired = {};
    cancelAnimationFrame(raf);
    $('[data-go]').textContent = 'Start';
    [...$('[data-tabs]').children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === s.id)));
    $('[data-title]').textContent = s.title;
    $('[data-half]').style.display = s.kind === 'steps' ? '' : 'none';

    const side = $('[data-side]');
    side.replaceChildren();
    const banner = document.createElement('div');
    banner.className = `${BANNER} ${main.banner}`;
    banner.dataset.banner = '';
    side.appendChild(banner);

    if (s.kind === 'steps') {
      const ol = document.createElement('ol');
      ol.className = STEPS;
      ol.dataset.steps = '';
      s.steps.forEach(([title, detail]) => {
        const li = document.createElement('li');
        li.className = `${STEP} ${main.step}`;
        li.innerHTML = `<div><b class="block">${title}</b><span class="block text-muted text-[0.8em] leading-snug">${detail}</span></div>`;
        ol.appendChild(li);
      });
      side.appendChild(ol);
    } else {
      const info = document.createElement('div');
      info.className = INFO;
      info.innerHTML = s.html;
      side.appendChild(info);
    }
    draw();
    fit();
  }

  const fmt = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  function draw() {
    const elapsed = total - remaining;
    const started = running || elapsed > 0;
    const frac = Math.max(0, Math.min(1, remaining / total));
    const m = seg.messages;
    const banner = $('[data-banner]');

    ring.setAttribute('stroke-dashoffset', CIRC * (1 - frac));
    ring.style.stroke = remaining <= 0 ? 'var(--bad)' : remaining <= 60 ? 'var(--warn)' : main.ring;
    $('[data-time]').textContent = fmt(remaining);

    let text, tone = '', sub = running ? 'remaining' : 'Paused';
    if (remaining <= 0) { text = m.end; tone = 'bad'; sub = 'Time'; }
    else if (!started) { text = m.ready; sub = 'Ready'; }
    else if (remaining <= 60) { text = m.lastMinute; tone = 'warn'; }
    else if (seg.kind === 'steps' && elapsed >= total / 2 && m.half) { text = m.half; tone = 'warn'; }
    else { text = m.running; }
    setTone(banner, tone);
    banner.textContent = text;
    $('[data-sub]').textContent = sub;

    if (seg.kind === 'steps') {
      let cur = 0;
      seg.stepStarts.forEach((t, i) => { if (elapsed >= t) cur = i; });
      [...$('[data-steps]').children].forEach((li, i) => {
        li.dataset.step = started ? (i === cur ? 'now' : i < cur ? 'past' : '') : '';
      });
    }
  }

  function tick() {
    remaining = (endAt - Date.now()) / 1000;
    const elapsed = total - remaining;
    if (soundOn && seg.kind === 'steps' && elapsed >= total / 2 && !fired.half) { fired.half = true; beep(1); }
    if (soundOn && remaining <= 60 && total > 120 && !fired.min) { fired.min = true; beep(1); }
    if (remaining <= 0) {
      remaining = 0;
      running = false;
      $('[data-go]').textContent = 'Start';
      if (soundOn && !fired.end) beep(3);
      fired.end = true;
      draw();
      return;
    }
    draw();
    raf = requestAnimationFrame(tick);
  }

  function toggle() {
    if (remaining <= 0) return;
    if (running) {
      running = false;
      cancelAnimationFrame(raf);
      $('[data-go]').textContent = 'Resume';
      draw();
    } else {
      running = true;
      endAt = Date.now() + remaining * 1000;
      $('[data-go]').textContent = 'Pause';
      tick();
    }
  }

  $('[data-go]').addEventListener('click', toggle);
  $('[data-reset]').addEventListener('click', () => choose(seg));
  $('[data-plus]').addEventListener('click', () => {
    remaining += 60;
    total += 60;
    if (running) endAt += 60000;
    if (remaining > 60) fired.min = false;
    fired.end = false;
    draw();
  });
  $('[data-sound]').addEventListener('click', (e) => {
    soundOn = !soundOn;
    e.currentTarget.textContent = soundOn ? 'Chime on' : 'Chime off';
    e.currentTarget.setAttribute('aria-pressed', String(soundOn));
  });
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    if (e.key === 'r' || e.key === 'R') choose(seg);
  });

  choose(segments.find((s) => s.default) ?? segments[0]);
}
