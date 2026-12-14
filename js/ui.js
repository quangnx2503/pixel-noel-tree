// Bảng điều khiển: dựng các nút từ config, gắn sự kiện, đồng bộ trạng thái.
import { TREE_THEMES, LIGHT_PALETTES, LIGHT_MODES, PIXEL_MODES, DECO_COLORS, ITEMS, TOPPERS, ICONS } from './config.js';

export function pixelSVG(pattern, palette, size = 28) {
  const h = pattern.length;
  const w = pattern[0].length;
  let rects = '';
  pattern.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const c = palette[ch];
      if (c) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`;
    });
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

const HINTS = {
  view:  '<b>Kéo</b> để xoay · <b>Cuộn</b> để phóng to · <b>Click</b> vào đồ trang trí để tương tác',
  place: '<b>Click</b> lên cành cây để treo đồ · Hộp quà đặt trên <b>mặt tuyết</b> · <kbd>Esc</kbd> để thoát',
  erase: '<b>Click</b> vào đồ trang trí để gỡ · <kbd>Esc</kbd> để thoát',
};

export function initUI(settings, onChange, actions) {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  // ---------- Dựng nội dung động
  $('#itemGroup').innerHTML = Object.entries(ITEMS)
    .map(([k, v]) => `<button class="item" data-value="${k}" title="${v.name}">${pixelSVG(ICONS[k].pattern, ICONS[k].palette, 26)}<span>${v.name}</span></button>`)
    .join('');

  $('#colorGroup').innerHTML =
    DECO_COLORS.map((c) => `<button class="swatch" data-value="${c}" style="--c:${c}" aria-label="Màu ${c}"></button>`).join('') +
    `<label class="swatch custom" title="Chọn màu bất kỳ"><input type="color" id="customColor" aria-label="Màu tùy chọn"><span>+</span></label>`;

  $('#themeGroup').innerHTML = Object.entries(TREE_THEMES)
    .map(([k, v]) => `<button class="theme" data-value="${k}" title="${v.name}"><span class="theme-swatch">${v.leaves.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span>${v.name}</span></button>`)
    .join('');

  $('#lightModeGroup').innerHTML = Object.entries(LIGHT_MODES)
    .map(([k, v]) => `<button data-value="${k}">${v}</button>`)
    .join('');

  $('#paletteGroup').innerHTML = Object.entries(LIGHT_PALETTES)
    .map(([k, v]) => `<button class="chip" data-value="${k}"><span class="dots">${v.colors.map((c) => `<i style="--c:${c}"></i>`).join('')}</span><span>${v.name}</span></button>`)
    .join('');

  $('#topperGroup').innerHTML = Object.entries(TOPPERS)
    .map(([k, v]) => `<button class="item" data-value="${k}" title="${v.name}">${pixelSVG(v.pattern, { '#': v.color }, 24)}<span>${v.name}</span></button>`)
    .join('');

  $('#pixelGroup').innerHTML = Object.entries(PIXEL_MODES)
    .map(([k, v]) => `<button data-value="${k}">${v.name}</button>`)
    .join('');

  // ---------- Sự kiện
  $$('[data-group]').forEach((group) => {
    const key = group.dataset.group;
    group.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (!b || !group.contains(b)) return;
      onChange(key, b.dataset.value);
    });
  });

  $$('[data-setting]').forEach((input) => {
    const key = input.dataset.setting;
    const evt = input.type === 'range' ? 'input' : 'change';
    input.addEventListener(evt, () => onChange(key, input.type === 'checkbox' ? input.checked : parseFloat(input.value)));
  });

  $('#customColor').addEventListener('input', (e) => onChange('color', e.target.value));

  $('#btnShot').addEventListener('click', actions.screenshot);
  $('#btnReset').addEventListener('click', actions.reset);

  const panel = $('#panel');
  const toggle = $('#panelToggle');
  const setPanel = (open) => {
    panel.classList.toggle('closed', !open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  setPanel(window.innerWidth > 760);
  toggle.addEventListener('click', () => setPanel(panel.classList.contains('closed')));

  // ---------- Đồng bộ
  function sync() {
    $$('[data-group]').forEach((group) => {
      const v = String(settings[group.dataset.group]).toLowerCase();
      group.querySelectorAll('button[data-value]').forEach((b) => {
        const on = b.dataset.value.toLowerCase() === v;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });

    $$('[data-setting]').forEach((input) => {
      const v = settings[input.dataset.setting];
      if (input.type === 'checkbox') input.checked = !!v;
      else input.value = v;
      const out = document.querySelector(`output[data-for="${input.dataset.setting}"]`);
      if (out) out.textContent = `${Math.round(v * 100)}%`;
    });

    const custom = $('.swatch.custom');
    const isPreset = DECO_COLORS.includes(settings.color.toLowerCase());
    custom.classList.toggle('active', !isPreset);
    custom.style.setProperty('--c', settings.color);
    $('#customColor').value = settings.color;

    $('#placeOptions').hidden = settings.tool !== 'place';
    $('#lightNote').hidden = settings.item !== 'light';
    document.body.dataset.tool = settings.tool;
    document.body.classList.toggle('crt', settings.pixel === '8bit');
    $('#hint').innerHTML = HINTS[settings.tool];
  }

  // ---------- Tooltip / toast / stats
  const tip = $('#tooltip');
  function tooltip(text, x, y, tone = '') {
    if (!text) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.textContent = text;
    tip.dataset.tone = tone;
    const pad = 16;
    const w = tip.offsetWidth;
    const left = Math.min(x + pad, window.innerWidth - w - 8);
    tip.style.transform = `translate(${left}px, ${y + pad}px)`;
  }

  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function setStats(counts) {
    $('#stats').innerHTML = Object.entries(ITEMS)
      .map(([k, v]) => `<span>${pixelSVG(ICONS[k].pattern, ICONS[k].palette, 14)}<b>${counts[k] || 0}</b> ${v.name.toLowerCase()}</span>`)
      .join('');
  }

  function hideLoader() {
    const l = $('#loader');
    l.classList.add('done');
    setTimeout(() => l.remove(), 700);
  }

  sync();
  return { sync, tooltip, toast, setStats, hideLoader };
}
