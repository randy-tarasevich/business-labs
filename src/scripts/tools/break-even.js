// Break-Even Lab
// Break-even units = Fixed costs / (Price - Variable cost per unit)

import { money, niceMax, svgEl, cssVar, onThemeChange, setTone, wireReveals, setBox, tidyOnBlur, fitRange } from '../lib/util.js';
import { BTN_GHOST } from '../lib/ui.js';

const PRESETS = [
  { name: 'Lemonade stand', price: 2, vc: 0.5, fc: 150, q: 140 },
  { name: 'T-shirt shop', price: 20, vc: 8, fc: 1200, q: 120 },
  { name: 'Food truck', price: 12, vc: 5, fc: 6000, q: 950 },
  { name: 'Phone case startup', price: 25, vc: 9, fc: 4000, q: 200 },
];
const FIELDS = ['price', 'vc', 'fc', 'q'];

// Lesson mode: ?lesson=<key> swaps in one lesson's scenarios so a teacher can switch between them
// with one click while projecting. `cap` is the most units the business can handle, drawn as its own
// line. `tests` are one-click what-ifs for the class discussion. The lesson plan lives in teacher notes.
export const LESSONS = {
  marcus: {
    unit: 'details',
    qLabel: 'Expected sales',
    qHint: 'How many details Marcus expects to sell at this price (his sales forecast). The dashed line on the chart.',
    qAria: 'Expected sales in details',
    presets: [
      { name: 'Ava (example)', price: 12, vc: 4, fc: 200, q: 40, unit: 'bracelets' },
      { name: 'Version A', price: 100, vc: 20, fc: 1200, q: 40, cap: 48 },
      { name: 'Version B', price: 100, vc: 25, fc: 1200, q: 14, cap: 48 },
      { name: 'Version C', price: 100, vc: 30, fc: 2000, q: 8, cap: 24 },
    ],
    tests: [
      { label: 'Try a $120 price', price: 120 },
      { label: 'Bundle: $90 a detail', price: 90 },
    ],
  },
};
const lessonKey = new URLSearchParams(location.search).get('lesson');

export function initBreakEven(root) {
  const $ = (sel) => root.querySelector(sel);
  const r = (name) => root.querySelector(`[data-r="${name}"]`);
  const lesson = Object.hasOwn(LESSONS, lessonKey ?? '') ? LESSONS[lessonKey] : null;
  const presets = lesson ? lesson.presets : PRESETS;
  let state = { ...presets[0] };
  let activePreset = 0;

  const presetWrap = $('[data-presets]');
  presets.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = p.name;
    b.addEventListener('click', () => {
      activePreset = i;
      state = { ...p };
      syncInputs();
      render();
    });
    presetWrap.appendChild(b);
  });

  if (lesson) {
    presetWrap.setAttribute('aria-label', 'Lesson scenarios');
    const qBox = $('#be-q');
    root.querySelector('label[for="be-q"]').textContent = lesson.qLabel;
    qBox.parentElement.lastElementChild.textContent = lesson.qHint;
    $('#be-q-n').setAttribute('aria-label', lesson.qAria);
    // One-click what-ifs for the discussion. They change the price box like a student would.
    const tests = document.createElement('div');
    tests.className = 'flex flex-wrap gap-2';
    tests.setAttribute('role', 'group');
    tests.setAttribute('aria-label', 'Quick tests');
    lesson.tests.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = BTN_GHOST;
      b.textContent = t.label;
      b.addEventListener('click', () => {
        const num = $('#be-price-n');
        num.value = String(t.price);
        num.dispatchEvent(new Event('input', { bubbles: true }));
        num.dispatchEvent(new Event('change', { bubbles: true }));
      });
      tests.appendChild(b);
    });
    presetWrap.after(tests);
    // A season maximum key entry, and no lemonade-stand questions, challenges, or predictions:
    // those are written for the regular examples, which this mode replaces.
    const key = document.createElement('span');
    key.innerHTML = '<i class="w-[18px] h-[3px] rounded-[2px] inline-block bg-warn"></i>Season maximum';
    root.querySelector('[data-chart]').closest('div').previousElementSibling.appendChild(key);
    root.querySelectorAll('[data-projector-collapse]').forEach((el) => { el.hidden = true; });
    document.querySelectorAll('[data-challenges], [data-predictions]').forEach((el) => { el.hidden = true; });
  }

  FIELDS.forEach((f) => {
    const range = $(`#be-${f}`);
    const num = $(`#be-${f}-n`);
    tidyOnBlur(num);
    range.addEventListener('input', () => {
      state[f] = parseFloat(range.value) || 0;
      activePreset = -1;
      syncInputs(f);
      render();
    });
    num.addEventListener('input', () => {
      const v = parseFloat(num.value);
      if (Number.isNaN(v) || v < 0) return;
      state[f] = v;
      activePreset = -1;
      if (v > parseFloat(range.max)) range.max = Math.ceil(v * 1.5);
      range.value = v;
      syncPresetButtons();
      render();
    });
  });

  function syncPresetButtons() {
    [...presetWrap.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === activePreset)));
  }

  // No skip means a preset or the starting example is loading, so size the sliders to it.
  // Price and variable cost share one scale, so students can slide the cost up to the price.
  function syncInputs(skip) {
    if (skip === undefined) {
      FIELDS.forEach((f) => fitRange($(`#be-${f}`), f === 'vc' ? state.price : state[f]));
    }
    FIELDS.forEach((f) => {
      const range = $(`#be-${f}`);
      if (state[f] > parseFloat(range.max)) range.max = Math.ceil(state[f] * 1.5);
      if (f !== skip) range.value = state[f];
      setBox($(`#be-${f}-n`), state[f]);
    });
    syncPresetButtons();
  }

  function render() {
    const { price: P, vc: V, fc: F, q: Q, cap } = state;
    const U = state.unit || lesson?.unit || 'units';
    const cm = P - V;
    const be = cm > 0 ? F / cm : Infinity;
    const beUnits = Math.ceil(be);
    const profit = P * Q - (F + V * Q);
    const n = (x) => x.toLocaleString('en-US');

    r('units').previousElementSibling.textContent = `Break-even ${U}`;
    r('units').textContent = Number.isFinite(be) ? n(beUnits) : 'Never';
    r('dollars').textContent = Number.isFinite(be) ? money(beUnits * P, 0) : '–';
    r('cm').textContent = money(cm, 2);
    r('profit-k').textContent = `${profit >= 0 ? 'Profit' : 'Loss'} at ${n(Q)} ${U}`;
    r('profit').textContent = money(profit, 0);
    setTone(r('profit-box'), profit >= 0 ? 'good' : 'bad');

    const verdict = r('verdict');
    if (!Number.isFinite(be)) {
      setTone(verdict, 'bad');
      verdict.textContent = 'Each sale costs as much as (or more than) you charge for it, so you can never break even. Raise the price or cut the variable cost.';
    } else if (Q >= beUnits) {
      setTone(verdict, 'good');
      verdict.textContent = `At ${n(Q)} ${U} you're past break-even by ${n(Q - beUnits)} ${U}, for a profit of ${money(profit, 0)}.`;
    } else {
      setTone(verdict, 'bad');
      verdict.textContent = `At ${n(Q)} ${U} you're still ${n(beUnits - Q)} ${U} short of break-even, for a loss of ${money(-profit, 0)}.`;
    }
    if (Number.isFinite(be) && cap && cap < beUnits) {
      verdict.textContent += ` Even the season maximum of ${n(cap)} ${U} can't reach break-even.`;
    }

    const head = `Break-even ${U} = Fixed costs ÷ (Price − Variable cost)`;
    r('formula').innerHTML = Number.isFinite(be)
      ? `${head}<span>= ${money(F, 0)} ÷ (${money(P, 2)} − ${money(V, 2)}) = ${money(F, 0)} ÷ ${money(cm, 2)} = ${n(Math.round(be * 100) / 100)} → round up to ${n(beUnits)}</span>`
      : `${head}<span>= ${money(F, 0)} ÷ ${money(cm, 2)} → no break-even (margin is zero or negative)</span>`;

    drawChart({ P, V, F, Q, be, cap, U });

    // What the chart shows, in words, for screen readers.
    const forecast = `${lesson ? 'Expected sales' : 'Your forecast'} of ${n(Q)} ${U} is ${profit >= 0 ? `a profit of ${money(profit, 0)}` : `a loss of ${money(-profit, 0)}`}.`;
    $('[data-chart]').setAttribute('aria-label', Number.isFinite(be)
      ? `Break-even chart. The revenue and cost lines cross at ${n(beUnits)} ${U}, or ${money(beUnits * P, 0)} in sales. Below that is a loss, above it is a profit. ${forecast}${cap ? ` The season maximum is ${n(cap)} ${U}.` : ''}`
      : `Break-even chart. The revenue line never rises above the cost line, so there is no break-even point. ${forecast}`);
  }

  function drawChart({ P, V, F, Q, be, cap, U }) {
    const svg = $('[data-chart]');
    svg.replaceChildren();
    const W = 640, H = 360, L = 64, R = 18, T = 16, B = 40;
    const xMax = niceMax(Math.max(Number.isFinite(be) ? be * 1.8 : 0, Q * 1.15, cap ? cap * 1.15 : 0, 10));
    const yMax = niceMax(Math.max(P * xMax, F + V * xMax, 10));
    const x = (u) => L + (u / xMax) * (W - L - R);
    const y = (d) => H - B - (d / yMax) * (H - T - B);
    const add = (tag, attrs, text) => svg.appendChild(svgEl(tag, attrs, text));

    for (let i = 0; i <= 5; i++) {
      const yv = (yMax * i) / 5;
      add('line', { x1: L, x2: W - R, y1: y(yv), y2: y(yv), stroke: cssVar('--grid'), 'stroke-width': 1 });
      add('text', { x: L - 8, y: y(yv) + 4, 'text-anchor': 'end' }, money(yv, 0));
      const xv = (xMax * i) / 5;
      add('text', { x: x(xv), y: H - B + 18, 'text-anchor': 'middle' }, Math.round(xv).toLocaleString('en-US'));
    }
    add('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle' }, `${U[0].toUpperCase()}${U.slice(1)} sold`);

    if (Number.isFinite(be)) {
      const poly = (top, bottom) => [...top, ...bottom.reverse()].map((p) => p.join(',')).join(' ');
      add('polygon', { points: poly([[x(0), y(0)], [x(be), y(P * be)]], [[x(0), y(F)], [x(be), y(F + V * be)]]), fill: cssVar('--bad-soft') });
      add('polygon', { points: poly([[x(be), y(P * be)], [x(xMax), y(P * xMax)]], [[x(be), y(F + V * be)], [x(xMax), y(F + V * xMax)]]), fill: cssVar('--good-soft') });
      add('text', { x: x(be * 0.35), y: y(F * 0.6 + P * be * 0.15), 'text-anchor': 'middle', style: `fill:${cssVar('--bad')};font-weight:500` }, 'LOSS');
      const px = Math.min(xMax * 0.9, be + (xMax - be) * 0.7);
      add('text', { x: x(px), y: y(((P + V) / 2) * px + F / 2) + 4, 'text-anchor': 'middle', style: `fill:${cssVar('--good')};font-weight:500` }, 'PROFIT');
    }

    add('line', { x1: x(0), x2: x(xMax), y1: y(F), y2: y(F), stroke: cssVar('--muted'), 'stroke-width': 1, 'stroke-dasharray': '2 4' });
    add('text', { x: W - R - 4, y: y(F) - 6, 'text-anchor': 'end' }, `Fixed costs ${money(F, 0)}`);
    add('line', { x1: x(0), y1: y(F), x2: x(xMax), y2: y(F + V * xMax), stroke: cssVar('--bad'), 'stroke-width': 2.5 });
    add('line', { x1: x(0), y1: y(0), x2: x(xMax), y2: y(P * xMax), stroke: cssVar('--good'), 'stroke-width': 2.5 });

    if (Q <= xMax) {
      add('line', { x1: x(Q), x2: x(Q), y1: T, y2: H - B, stroke: cssVar('--ink'), 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.6 });
      add('text', { x: x(Q) + 5, y: T + 10 }, lesson ? 'expected' : 'forecast');
    }

    if (cap && cap <= xMax) {
      add('line', { x1: x(cap), x2: x(cap), y1: T, y2: H - B, stroke: cssVar('--warn'), 'stroke-width': 2, 'stroke-dasharray': '8 4' });
      add('text', { x: x(cap) + 5, y: T + 24, style: `fill:${cssVar('--warn')};font-weight:600` }, 'season max');
    }

    if (Number.isFinite(be) && be <= xMax) {
      add('circle', { cx: x(be), cy: y(P * be), r: 6, fill: cssVar('--accent'), stroke: cssVar('--panel'), 'stroke-width': 2 });
      // Label goes above and to the left of the dot: both lines fall away to the left of break-even,
      // so that corner is always clear. If the dot is too close to the y-axis for the label to fit,
      // it goes below and to the right instead. The panel-colored halo keeps it readable if the
      // forecast or fixed-cost line passes behind it.
      const LABEL_W = 170;
      const left = x(be) - 10 - LABEL_W > L;
      add('text', {
        x: left ? x(be) - 10 : x(be) + 8,
        y: left ? Math.max(y(P * be) - 14, T + 12) : Math.min(y(P * be) + 22, H - B - 6),
        'text-anchor': left ? 'end' : 'start',
        stroke: cssVar('--panel'), 'stroke-width': 4, 'stroke-linejoin': 'round', 'paint-order': 'stroke',
        style: `fill:${cssVar('--accent')};font-weight:600;font-size:12px`,
      }, `Break-even: ${Math.ceil(be).toLocaleString('en-US')} ${U}`);
    }
  }

  wireReveals(root);
  onThemeChange(render);
  syncInputs();
  render();
}
