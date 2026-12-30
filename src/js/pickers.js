import { escapeHtml, formatBillDateTime } from './calculator.js';
import { ICONS } from './icons.js';

// ==================== COLOR MATH UTILITIES ====================

export function normalizeHex(raw, fallback = '#0f766e') {
  const s = String(raw || '').trim();
  const clean = s.startsWith('#') ? s.slice(1) : s;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return '#' + clean.toLowerCase();
  }
  return fallback;
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex, '#000000').slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function hexToHsv(hex) {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s, v };
}

export function hsvToHex(h, s, v) {
  const hn = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hn < 60) [rn, gn, bn] = [c, x, 0];
  else if (hn < 120) [rn, gn, bn] = [x, c, 0];
  else if (hn < 180) [rn, gn, bn] = [0, c, x];
  else if (hn < 240) [rn, gn, bn] = [0, x, c];
  else if (hn < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  const toHex = (n) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rn)}${toHex(gn)}${toHex(bn)}`;
}

// ==================== MODERN FIELD RENDERERS ====================

export function renderModernColorFieldHtml({
  name,
  id = `cp-${name}`,
  label,
  value,
  swatches = ['#0f766e', '#1d4ed8', '#0f172a', '#047857', '#b45309', '#4338ca', '#dc2626', '#64748b'],
  description = '',
}) {
  const hex = normalizeHex(value, swatches[0] || '#0f766e');
  const swatchData = escapeHtml(JSON.stringify(swatches));

  return `
    <div class="modern-color-field" data-color-field="${escapeHtml(name)}">
      ${label ? `<label for="${escapeHtml(id)}-hex" class="block text-xs font-medium text-slate-700 mb-1.5">${escapeHtml(label)}</label>` : ''}
      <div class="flex items-center gap-2 h-10 px-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white focus-within:bg-white focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15 transition-all">
        <button
          type="button"
          data-cp-trigger="${escapeHtml(name)}"
          data-cp-swatches="${swatchData}"
          aria-label="Open color picker for ${escapeHtml(label || name)}"
          class="w-6 h-6 rounded-lg border border-black/15 shrink-0 cursor-pointer transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          style="background-color: ${escapeHtml(hex)}"
        ></button>
        <input
          type="text"
          id="${escapeHtml(id)}-hex"
          data-cp-hex="${escapeHtml(name)}"
          value="${escapeHtml(hex.toUpperCase())}"
          maxlength="7"
          spellcheck="false"
          autocomplete="off"
          class="w-full min-w-0 bg-transparent border-0 p-0 text-xs font-mono font-medium uppercase tracking-wide text-slate-800 focus:outline-none tabular-nums"
        />
        <button
          type="button"
          data-cp-trigger="${escapeHtml(name)}"
          data-cp-swatches="${swatchData}"
          title="Pick color"
          class="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
        >${ICONS.pipette}</button>
        <input type="hidden" id="${escapeHtml(id)}" name="${escapeHtml(name)}" value="${escapeHtml(hex)}" data-cp-value="${escapeHtml(name)}" />
      </div>
      ${description ? `<p class="mt-1 text-xs text-slate-400">${escapeHtml(description)}</p>` : ''}
    </div>
  `;
}

export function renderModernMonthFieldHtml({
  id,
  name = '',
  value,
  label = '',
  lang = 'en',
  compact = false,
}) {
  const isBn = lang === 'bn';
  const normalized = /^\d{4}-\d{2}/.test(String(value || ''))
    ? String(value).slice(0, 7)
    : (() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      })();
  const display = formatBillDateTime(normalized, lang);
  const triggerCls = compact
    ? 'h-9 px-2.5 text-xs rounded-lg bg-slate-50/80 hover:bg-white'
    : 'h-10 px-3 text-sm rounded-xl bg-slate-50/70 hover:bg-white';

  return `
    <div class="modern-month-field" data-month-field="${escapeHtml(id)}">
      ${label ? `<label for="${escapeHtml(id)}-trigger" class="block text-xs font-medium text-slate-700 mb-1.5">${escapeHtml(label)}</label>` : ''}
      <input type="hidden" id="${escapeHtml(id)}" ${name ? `name="${escapeHtml(name)}"` : ''} value="${escapeHtml(normalized)}" />
      <button
        type="button"
        id="${escapeHtml(id)}-trigger"
        data-mp-trigger="${escapeHtml(id)}"
        data-mp-lang="${escapeHtml(lang)}"
        aria-haspopup="dialog"
        class="w-full ${triggerCls} border border-slate-200 flex items-center justify-between gap-2 text-slate-800 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
      >
        <span class="inline-flex items-center gap-2 min-w-0">
          <span class="text-slate-400">${ICONS.calendar}</span>
          <span data-mp-label="${escapeHtml(id)}" class="font-mono font-medium truncate tabular-nums">${escapeHtml(display || (isBn ? 'মাস নির্বাচন' : 'Select month'))}</span>
        </span>
        <span class="text-slate-400">${ICONS.chevronDown}</span>
      </button>
    </div>
  `;
}

export function formatShortDate(dateStr, lang = 'en') {
  if (!dateStr) return '';
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function renderModernDateFieldHtml({
  id,
  name = '',
  value = '',
  label = '',
  placeholder = '',
  lang = 'en',
  compact = false,
}) {
  const isBn = lang === 'bn';
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : '';
  const display = clean
    ? formatShortDate(clean, lang)
    : placeholder || (isBn ? 'তারিখ নির্বাচন করুন' : 'All dates');
  const triggerCls = compact
    ? 'h-9 px-2.5 text-xs rounded-lg bg-slate-50/80 hover:bg-white'
    : 'h-10 px-3 text-sm rounded-xl bg-slate-50/70 hover:bg-white';

  return `
    <div class="modern-date-field" data-date-field="${escapeHtml(id)}">
      ${label ? `<label for="${escapeHtml(id)}-trigger" class="block text-xs font-medium text-slate-700 mb-1.5">${escapeHtml(label)}</label>` : ''}
      <input type="hidden" id="${escapeHtml(id)}" ${name ? `name="${escapeHtml(name)}"` : ''} value="${escapeHtml(clean)}" />
      <div class="flex items-center gap-1">
        <button
          type="button"
          id="${escapeHtml(id)}-trigger"
          data-dp-trigger="${escapeHtml(id)}"
          data-dp-lang="${escapeHtml(lang)}"
          aria-haspopup="dialog"
          class="w-full ${triggerCls} border border-slate-200 flex items-center justify-between gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer ${clean ? 'text-slate-900' : 'text-slate-500'}"
        >
          <span class="inline-flex items-center gap-2 min-w-0">
            <span class="text-slate-400">${ICONS.calendar}</span>
            <span data-dp-label="${escapeHtml(id)}" class="font-mono font-medium truncate tabular-nums whitespace-nowrap">${escapeHtml(display)}</span>
          </span>
          <span class="text-slate-400">${ICONS.chevronDown}</span>
        </button>
        ${
          clean
            ? `<button
                type="button"
                data-dp-clear="${escapeHtml(id)}"
                title="${isBn ? 'তারিখ মুছুন' : 'Clear date'}"
                class="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >${ICONS.x}</button>`
            : ''
        }
      </div>
    </div>
  `;
}

// ==================== POPOVER CONTROLLER ====================

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গ', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];

function ensurePortal() {
  let portal = document.getElementById('modern-picker-portal');
  if (!portal) {
    portal = document.createElement('div');
    portal.id = 'modern-picker-portal';
    document.body.appendChild(portal);
  }
  return portal;
}

function positionPopover(popoverEl, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const popRect = popoverEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = rect.left;
  if (left + popRect.width > vw - 12) {
    left = Math.max(12, vw - popRect.width - 12);
  }
  left = Math.max(12, left);

  let top = rect.bottom + 8;
  if (top + popRect.height > vh - 12 && rect.top > popRect.height + 16) {
    top = rect.top - popRect.height - 8;
  }
  top = Math.max(12, Math.min(vh - popRect.height - 12, top));

  popoverEl.style.left = `${Math.round(left)}px`;
  popoverEl.style.top = `${Math.round(top)}px`;
}

export function initModernPickers($, { onColorChange, onMonthChange, onDateChange } = {}) {
  let active = null; // { type: 'color'|'month'|'date', key, anchorEl, ... }

  function closePopover() {
    if (!active) return;
    const portal = document.getElementById('modern-picker-portal');
    if (portal) portal.innerHTML = '';
    active = null;
  }

  function applyColorToField(fieldName, hex, syncPopover = false) {
    const clean = normalizeHex(hex, '#0f766e');
    const $hidden = $(`[data-cp-value="${fieldName}"]`);
    const $hexInput = $(`[data-cp-hex="${fieldName}"]`);
    const $swatchBtn = $(`[data-cp-trigger="${fieldName}"]`).first();
    $hidden.val(clean);
    if (document.activeElement !== $hexInput[0]) {
      $hexInput.val(clean.toUpperCase());
    }
    $swatchBtn.css('background-color', clean);

    if (syncPopover && active && active.type === 'color' && active.key === fieldName) {
      const rgb = hexToRgb(clean);
      const $pop = $('#modern-picker-popover');
      $pop.find('[data-cp-pop-preview]').css('background-color', clean);
      $pop.find('[data-cp-pop-rgb]').text(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
      const popHex = $pop.find('[data-cp-pop-hex]')[0];
      if (popHex && document.activeElement !== popHex) {
        popHex.value = clean.toUpperCase();
      }
    }

    if (typeof onColorChange === 'function') {
      onColorChange(fieldName, clean);
    }
  }

  function renderColorPopover() {
    if (!active || active.type !== 'color') return;
    const { key, hsv, swatches, anchorEl } = active;
    const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
    const rgb = hexToRgb(currentHex);
    const portal = ensurePortal();

    portal.innerHTML = `
      <div
        id="modern-picker-popover"
        role="dialog"
        aria-label="Color Picker"
        class="modern-popover fixed z-50 w-[264px] p-3.5 rounded-2xl border border-slate-200 bg-white shadow-xl space-y-3"
      >
        <div
          id="cp-sv-area"
          class="relative w-full h-[144px] rounded-xl cursor-crosshair select-none overflow-hidden border border-black/10"
          style="background-color: hsl(${hsv.h}, 100%, 50%);"
        >
          <div class="absolute inset-0" style="background: linear-gradient(to right, #fff, rgba(255,255,255,0));"></div>
          <div class="absolute inset-0" style="background: linear-gradient(to top, #000, rgba(0,0,0,0));"></div>
          <div
            id="cp-sv-cursor"
            class="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-md pointer-events-none"
            style="left: ${Math.round(hsv.s * 100)}%; top: ${Math.round((1 - hsv.v) * 100)}%; background-color: ${currentHex};"
          ></div>
        </div>

        <div class="flex items-center gap-2.5">
          <div
            data-cp-pop-preview="1"
            class="w-8 h-8 rounded-lg border border-black/15 shrink-0"
            style="background-color: ${currentHex}"
          ></div>
          <input
            id="cp-hue-slider"
            type="range"
            min="0"
            max="360"
            step="1"
            value="${Math.round(hsv.h)}"
            aria-label="Hue"
            class="modern-hue-slider w-full"
          />
        </div>

        <div class="flex items-center justify-between gap-2">
          <input
            type="text"
            data-cp-pop-hex="1"
            value="${currentHex.toUpperCase()}"
            maxlength="7"
            spellcheck="false"
            class="w-24 h-8 px-2.5 text-xs font-mono font-medium uppercase rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none tabular-nums"
          />
          <span data-cp-pop-rgb="1" class="text-[11px] font-mono text-slate-500 tabular-nums">
            rgb(${rgb.r}, ${rgb.g}, ${rgb.b})
          </span>
        </div>

        <div class="grid grid-cols-8 gap-1.5 pt-2 border-t border-slate-100">
          ${swatches
            .map(
              (sw) => `
            <button
              type="button"
              data-cp-pop-swatch="${escapeHtml(sw)}"
              title="${escapeHtml(sw)}"
              class="w-6 h-6 rounded-md border transition-transform hover:scale-110 cursor-pointer ${
                normalizeHex(sw) === currentHex
                  ? 'ring-2 ring-offset-1 ring-slate-900 border-white'
                  : 'border-black/15'
              }"
              style="background-color: ${escapeHtml(sw)}"
            ></button>`
            )
            .join('')}
        </div>

        <div class="flex items-center justify-between pt-1">
          <span class="text-[11px] text-slate-400">Live preview active</span>
          <button
            type="button"
            id="mp-popover-done"
            class="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >Done</button>
        </div>
      </div>
    `;

    positionPopover(document.getElementById('modern-picker-popover'), anchorEl);

    const svArea = document.getElementById('cp-sv-area');
    const cursor = document.getElementById('cp-sv-cursor');

    function updateSvFromClient(clientX, clientY) {
      const r = svArea.getBoundingClientRect();
      const s = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      const v = Math.max(0, Math.min(1, 1 - (clientY - r.top) / r.height));
      active.hsv.s = s;
      active.hsv.v = v;
      const hex = hsvToHex(active.hsv.h, s, v);
      cursor.style.left = `${(s * 100).toFixed(1)}%`;
      cursor.style.top = `${((1 - v) * 100).toFixed(1)}%`;
      cursor.style.backgroundColor = hex;
      applyColorToField(key, hex, true);
    }

    let dragging = false;
    svArea.addEventListener('pointerdown', (e) => {
      dragging = true;
      svArea.setPointerCapture(e.pointerId);
      updateSvFromClient(e.clientX, e.clientY);
    });
    svArea.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateSvFromClient(e.clientX, e.clientY);
    });
    svArea.addEventListener('pointerup', () => {
      dragging = false;
    });
  }

  function renderMonthPopover() {
    if (!active || active.type !== 'month') return;
    const { key, viewYear, selectedYm, lang, anchorEl } = active;
    const isBn = lang === 'bn';
    const months = isBn ? MONTHS_BN : MONTHS_EN;
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const portal = ensurePortal();

    portal.innerHTML = `
      <div
        id="modern-picker-popover"
        role="dialog"
        aria-label="Select Month and Year"
        class="modern-popover fixed z-50 w-[264px] p-3.5 rounded-2xl border border-slate-200 bg-white shadow-xl space-y-3"
      >
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            data-mp-year-step="-1"
            aria-label="Previous year"
            class="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >${ICONS.chevronLeft}</button>
          <span class="text-sm font-semibold font-mono text-slate-900 tabular-nums">${viewYear}</span>
          <button
            type="button"
            data-mp-year-step="1"
            aria-label="Next year"
            class="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >${ICONS.chevronRight}</button>
        </div>

        <div class="grid grid-cols-3 gap-1.5">
          ${months
            .map((mName, idx) => {
              const ym = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
              const isSelected = ym === selectedYm;
              const isCurrent = ym === currentYm;
              return `
                <button
                  type="button"
                  data-mp-pick="${ym}"
                  class="h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-white shadow-xs'
                      : isCurrent
                        ? 'bg-slate-100 text-slate-900 ring-1 ring-slate-300 hover:bg-slate-200/70'
                        : 'text-slate-700 hover:bg-slate-100'
                  }"
                  ${isSelected ? 'style="background-color: var(--brand-accent, #0f766e)"' : ''}
                >${mName}</button>
              `;
            })
            .join('')}
        </div>

        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            data-mp-pick="${prevYm}"
            class="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >${isBn ? 'পূর্ববর্তী মাস' : 'Prev Month'}</button>
          <button
            type="button"
            data-mp-pick="${currentYm}"
            class="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >${isBn ? 'চলতি মাস' : 'This Month'}</button>
        </div>
      </div>
    `;

    positionPopover(document.getElementById('modern-picker-popover'), anchorEl);
  }

  function renderDatePopover() {
    if (!active || active.type !== 'date') return;
    const { viewYear, viewMonth, selectedDate, lang, anchorEl } = active;
    const isBn = lang === 'bn';
    const months = isBn ? MONTHS_BN : MONTHS_EN;
    const weekdays = isBn ? WEEKDAYS_BN : WEEKDAYS_EN;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({
        day: d,
        dateStr: `${py}-${String(pm + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        muted: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        muted: false,
      });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({
        day: nextDay,
        dateStr: `${ny}-${String(nm + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`,
        muted: true,
      });
      nextDay++;
    }

    const portal = ensurePortal();
    portal.innerHTML = `
      <div
        id="modern-picker-popover"
        role="dialog"
        aria-label="Select Date"
        class="modern-popover fixed z-50 w-[276px] p-3.5 rounded-2xl border border-slate-200 bg-white shadow-xl space-y-3"
      >
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            data-dp-month-step="-1"
            aria-label="Previous month"
            class="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >${ICONS.chevronLeft}</button>
          <span class="text-sm font-semibold text-slate-900 tabular-nums">${months[viewMonth]} ${viewYear}</span>
          <button
            type="button"
            data-dp-month-step="1"
            aria-label="Next month"
            class="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >${ICONS.chevronRight}</button>
        </div>

        <div class="grid grid-cols-7 gap-1 text-center">
          ${weekdays.map((w) => `<span class="text-[11px] font-medium text-slate-400 py-1">${w}</span>`).join('')}
          ${cells
            .map((cell) => {
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              return `
                <button
                  type="button"
                  data-dp-pick="${cell.dateStr}"
                  class="h-8 w-8 mx-auto rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-white font-semibold'
                      : isToday
                        ? 'bg-slate-100 text-slate-900 font-semibold ring-1 ring-slate-300'
                        : cell.muted
                          ? 'text-slate-300 hover:bg-slate-50 hover:text-slate-600'
                          : 'text-slate-700 hover:bg-slate-100'
                  }"
                  ${isSelected ? 'style="background-color: var(--brand-accent, #0f766e)"' : ''}
                >${cell.day}</button>
              `;
            })
            .join('')}
        </div>

        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            data-dp-pick=""
            class="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >${isBn ? 'সব তারিখ' : 'Clear'}</button>
          <button
            type="button"
            data-dp-pick="${todayStr}"
            class="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >${isBn ? 'আজ' : 'Today'}</button>
        </div>
      </div>
    `;

    positionPopover(document.getElementById('modern-picker-popover'), anchorEl);
  }

  // ---- Color Picker Events ----
  $(document).on('click', '[data-cp-trigger]', function (e) {
    e.stopPropagation();
    const fieldName = $(this).attr('data-cp-trigger');
    if (active && active.type === 'color' && active.key === fieldName) {
      closePopover();
      return;
    }
    let swatches = ['#0f766e', '#1d4ed8', '#0f172a', '#047857', '#b45309', '#4338ca', '#dc2626', '#64748b'];
    try {
      const parsed = JSON.parse($(this).attr('data-cp-swatches') || '[]');
      if (Array.isArray(parsed) && parsed.length) swatches = parsed;
    } catch {
      // use defaults
    }
    const currentHex = normalizeHex($(`[data-cp-value="${fieldName}"]`).val(), '#0f766e');
    active = {
      type: 'color',
      key: fieldName,
      hsv: hexToHsv(currentHex),
      swatches,
      anchorEl: $(this).closest('.modern-color-field')[0] || this,
    };
    renderColorPopover();
  });

  $(document).on('input', '#cp-hue-slider', function () {
    if (!active || active.type !== 'color') return;
    active.hsv.h = Number($(this).val()) || 0;
    const hex = hsvToHex(active.hsv.h, active.hsv.s, active.hsv.v);
    const svArea = document.getElementById('cp-sv-area');
    const cursor = document.getElementById('cp-sv-cursor');
    if (svArea) svArea.style.backgroundColor = `hsl(${active.hsv.h}, 100%, 50%)`;
    if (cursor) cursor.style.backgroundColor = hex;
    applyColorToField(active.key, hex, true);
  });

  $(document).on('click', '[data-cp-pop-swatch]', function () {
    if (!active || active.type !== 'color') return;
    const hex = normalizeHex($(this).attr('data-cp-pop-swatch'), '#0f766e');
    active.hsv = hexToHsv(hex);
    applyColorToField(active.key, hex, true);
    renderColorPopover();
  });

  $(document).on('input', '[data-cp-pop-hex]', function () {
    if (!active || active.type !== 'color') return;
    const raw = String($(this).val() || '').trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(raw)) {
      const hex = normalizeHex(raw);
      active.hsv = hexToHsv(hex);
      const svArea = document.getElementById('cp-sv-area');
      const cursor = document.getElementById('cp-sv-cursor');
      const hue = document.getElementById('cp-hue-slider');
      if (svArea) svArea.style.backgroundColor = `hsl(${active.hsv.h}, 100%, 50%)`;
      if (hue) hue.value = String(active.hsv.h);
      if (cursor) {
        cursor.style.left = `${(active.hsv.s * 100).toFixed(1)}%`;
        cursor.style.top = `${((1 - active.hsv.v) * 100).toFixed(1)}%`;
        cursor.style.backgroundColor = hex;
      }
      applyColorToField(active.key, hex, true);
    }
  });

  $(document).on('input', '[data-cp-hex]', function () {
    const fieldName = $(this).attr('data-cp-hex');
    const raw = String($(this).val() || '').trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(raw) || /^#?[0-9a-fA-F]{3}$/.test(raw)) {
      const hex = normalizeHex(raw);
      applyColorToField(fieldName, hex, true);
      if (active && active.type === 'color' && active.key === fieldName) {
        active.hsv = hexToHsv(hex);
        renderColorPopover();
      }
    }
  });

  $(document).on('blur', '[data-cp-hex]', function () {
    const fieldName = $(this).attr('data-cp-hex');
    const saved = normalizeHex($(`[data-cp-value="${fieldName}"]`).val(), '#0f766e');
    $(this).val(saved.toUpperCase());
  });

  $(document).on('click', '#mp-popover-done', function () {
    closePopover();
  });

  // ---- Month Picker Events ----
  $(document).on('click', '[data-mp-trigger]', function (e) {
    e.stopPropagation();
    const id = $(this).attr('data-mp-trigger');
    if (active && active.type === 'month' && active.key === id) {
      closePopover();
      return;
    }
    const lang = $(this).attr('data-mp-lang') || 'en';
    const currentVal = String($(`#${id}`).val() || '').trim();
    const m = currentVal.match(/^(\d{4})-(\d{2})/);
    const now = new Date();
    active = {
      type: 'month',
      key: id,
      viewYear: m ? Number(m[1]) : now.getFullYear(),
      selectedYm: m ? `${m[1]}-${m[2]}` : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      lang,
      anchorEl: this,
    };
    renderMonthPopover();
  });

  $(document).on('click', '[data-mp-year-step]', function () {
    if (!active || active.type !== 'month') return;
    active.viewYear += Number($(this).attr('data-mp-year-step')) || 0;
    renderMonthPopover();
  });

  $(document).on('click', '[data-mp-pick]', function () {
    if (!active || active.type !== 'month') return;
    const ym = String($(this).attr('data-mp-pick') || '');
    const id = active.key;
    const lang = active.lang;
    const $hidden = $(`#${id}`);
    $hidden.val(ym).trigger('change');
    $(`[data-mp-label="${id}"]`).text(formatBillDateTime(ym, lang));
    closePopover();
    if (typeof onMonthChange === 'function') {
      onMonthChange(id, ym);
    }
  });

  // ---- Date Picker Events ----
  $(document).on('click', '[data-dp-trigger]', function (e) {
    e.stopPropagation();
    const id = $(this).attr('data-dp-trigger');
    if (active && active.type === 'date' && active.key === id) {
      closePopover();
      return;
    }
    const lang = $(this).attr('data-dp-lang') || 'en';
    const currentVal = String($(`#${id}`).val() || '').trim();
    const m = currentVal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const now = new Date();
    active = {
      type: 'date',
      key: id,
      viewYear: m ? Number(m[1]) : now.getFullYear(),
      viewMonth: m ? Number(m[2]) - 1 : now.getMonth(),
      selectedDate: m ? currentVal : '',
      lang,
      anchorEl: this,
    };
    renderDatePopover();
  });

  $(document).on('click', '[data-dp-month-step]', function () {
    if (!active || active.type !== 'date') return;
    const step = Number($(this).attr('data-dp-month-step')) || 0;
    active.viewMonth += step;
    if (active.viewMonth < 0) {
      active.viewMonth = 11;
      active.viewYear -= 1;
    } else if (active.viewMonth > 11) {
      active.viewMonth = 0;
      active.viewYear += 1;
    }
    renderDatePopover();
  });

  $(document).on('click', '[data-dp-pick]', function () {
    if (!active || active.type !== 'date') return;
    const dateStr = String($(this).attr('data-dp-pick') || '');
    const id = active.key;
    const $hidden = $(`#${id}`);
    $hidden.val(dateStr).trigger('change');
    closePopover();
    if (typeof onDateChange === 'function') {
      onDateChange(id, dateStr);
    }
  });

  $(document).on('click', '[data-dp-clear]', function (e) {
    e.stopPropagation();
    const id = $(this).attr('data-dp-clear');
    $(`#${id}`).val('').trigger('change');
    if (typeof onDateChange === 'function') {
      onDateChange(id, '');
    }
  });

  // ---- Dismiss on outside click / Escape / resize ----
  $(document).on('mousedown', function (e) {
    if (!active) return;
    const $t = $(e.target);
    if ($t.closest('#modern-picker-popover').length) return;
    if ($t.closest('[data-cp-trigger], [data-mp-trigger], [data-dp-trigger]').length) return;
    closePopover();
  });

  $(document).on('keydown', function (e) {
    if (e.key === 'Escape' && active) closePopover();
  });

  $(window).on('resize scroll', function () {
    if (!active) return;
    const pop = document.getElementById('modern-picker-popover');
    if (pop && active.anchorEl && document.body.contains(active.anchorEl)) {
      positionPopover(pop, active.anchorEl);
    } else {
      closePopover();
    }
  });

  return { closePopover };
}
