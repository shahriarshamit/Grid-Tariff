import {
  CONSUMER_CATEGORIES,
  getCategoriesByTier,
  getCategoryById,
  getDistributorById,
  getTierById,
  METER_RENT_PRESETS,
  POWER_DISTRIBUTORS,
  VOLTAGE_TIERS,
} from './tariffs.js';
import {
  escapeHtml,
  formatMoney,
  formatNumber,
} from './calculator.js';
import { ICONS } from './icons.js';

function getNextSlabInsight(category, result, lang) {
  const isBn = lang === 'bn';
  if (category.rateType !== 'slab' || result.totalUnits <= 0) return null;
  const u = result.totalUnits;
  const thresholds = [
    { limit: 50, nextRate: 5.26 },
    { limit: 75, nextRate: 8.5 },
    { limit: 200, nextRate: 9.1 },
    { limit: 300, nextRate: 9.62 },
    { limit: 400, nextRate: 15.01 },
    { limit: 600, nextRate: 17.35 },
  ];
  const next = thresholds.find((t) => u <= t.limit);
  if (!next) {
    return isBn
      ? 'আপনি সর্বোচ্চ স্ল্যাবে (৬০১+ ইউনিট) অবস্থান করছেন।'
      : 'Consumption is in the highest slab (601+ units).';
  }
  const diff = next.limit - u;
  return isBn
    ? `পরবর্তী ধাপে (৳${formatNumber(next.nextRate, 'bn')}/ইউনিট) যেতে আর ${formatNumber(diff, 'bn')} ইউনিট বাকি।`
    : `${formatNumber(diff, 'en')} kWh remaining before next tier (৳${next.nextRate.toFixed(2)}/kWh).`;
}

export function getPairDiffText(pair, inputMode, lang) {
  if (inputMode !== 'readings') return '';
  const prevRaw = String(pair.previous || '').trim();
  const currRaw = String(pair.current || '').trim();
  if (currRaw === '') return '';
  const prevNum = parseFloat(prevRaw || '0');
  const currNum = parseFloat(currRaw || '0');
  if (Number.isNaN(prevNum) || Number.isNaN(currNum) || currNum < prevNum) {
    return '';
  }
  const diff = currNum - prevNum;
  return `${formatNumber(diff, lang)} ${lang === 'bn' ? 'ইউনিট' : 'kWh'}`;
}

export function renderBillStatementHtml(state, result) {
  const { lang, sanctionedLoadKw, includeVat, billLabel, justSaved } = state;
  const isBn = lang === 'bn';
  const distributor = getDistributorById(state.selectedDistributorId);
  const tier = getTierById(state.selectedTierId);
  const category = getCategoryById(state.selectedCategoryId);
  const loadNum = Math.max(0, parseFloat(sanctionedLoadKw) || 0);
  const slabInsight = getNextSlabInsight(category, result, lang);

  const errorsHtml = !result.isValid
    ? `<div class="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
        ${result.validationErrors
          .map((err) => `<p>${escapeHtml(isBn ? err.messageBn : err.messageEn)}</p>`)
          .join('')}
      </div>`
    : '';

  const breakdownRowsHtml =
    result.breakdown.length === 0
      ? `<tr>
          <td colspan="4" class="py-5 text-center text-xs text-slate-400">
            ${
              isBn
                ? 'এনার্জি চার্জ দেখতে মিটার রিডিং অথবা ব্যবহৃত ইউনিট লিখুন।'
                : 'Enter meter readings or consumed units to calculate energy charges.'
            }
          </td>
        </tr>`
      : result.breakdown
          .map(
            (item) => `
          <tr class="hover:bg-slate-50/70">
            <td class="py-2.5 pr-2 text-slate-700 text-xs sm:text-sm">
              ${escapeHtml(isBn ? item.labelBn : item.labelEn)}
            </td>
            <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
              ${formatNumber(item.units, lang)}
            </td>
            <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
              ${formatMoney(item.rate, lang)}
            </td>
            <td class="py-2.5 pl-2 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
              ${formatMoney(item.amount, lang)}
            </td>
          </tr>`
          )
          .join('');

  const meterRentRowHtml =
    result.meterRentAmount > 0
      ? `<tr>
          <td colspan="3" class="py-2 pr-2 text-xs text-slate-600">
            ${isBn ? 'মিটার ভাড়া (ঐচ্ছিক)' : 'Meter Rent (Optional)'}
          </td>
          <td class="py-2 pl-2 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
            ${formatMoney(result.meterRentAmount, lang)}
          </td>
        </tr>`
      : '';

  const vatRowHtml = includeVat
    ? `<tr>
        <td colspan="3" class="py-2 pr-2 text-xs text-slate-600">
          ${isBn ? 'ভ্যাট (৫%)' : 'VAT (5%)'}
        </td>
        <td class="py-2 pl-2 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
          ${formatMoney(result.vatAmount, lang)}
        </td>
      </tr>`
    : '';

  const slabStatusHtml =
    category.rateType === 'slab' && result.totalUnits > 0
      ? `<span class="text-xs font-medium text-teal-700">
          ${
            result.isLifelineApplied
              ? isBn
                ? 'লাইফ লাইন প্রযোজ্য'
                : 'Lifeline Applied'
              : isBn
                ? 'স্ল্যাব ভিত্তিক হিসাব'
                : 'Progressive Slabs'
          }
        </span>`
      : '';

  const slabInsightHtml = slabInsight
    ? `<div class="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
        <span class="font-medium text-slate-800">${isBn ? 'স্ল্যাব নোট: ' : 'Slab Insight: '}</span>
        ${escapeHtml(slabInsight)}
      </div>`
    : '';

  return `
    <aside class="bg-white border border-slate-200 rounded-xl print-only-full">
      <div class="p-6 border-b border-slate-200">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-medium text-slate-500">
              ${escapeHtml(isBn ? distributor.codeBn : distributor.codeEn)}
              <span aria-hidden="true"> · </span>
              ${isBn ? 'বিদ্যুৎ বিল বিবরণী' : 'Estimated Bill Statement'}
              <span aria-hidden="true"> · </span>
              <span class="font-mono">${escapeHtml(isBn ? category.codeBn : category.codeEn)}</span>
            </p>
            <h2 class="mt-1 text-lg font-semibold text-slate-900">
              ${escapeHtml(isBn ? category.nameBn : category.nameEn)}
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              ${escapeHtml(isBn ? distributor.nameBn : distributor.nameEn)}
              <span aria-hidden="true"> · </span>
              ${escapeHtml(isBn ? tier.voltageLabelBn : tier.voltageLabelEn)}
            </p>
          </div>
          <button
            type="button"
            id="btn-reset-calculator"
            class="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            ${ICONS.rotateCcw}
            <span>${isBn ? 'রিসেট' : 'Reset'}</span>
          </button>
        </div>

        <div class="mt-6 pt-5 border-t border-slate-100 flex items-baseline justify-between gap-4 flex-wrap">
          <div>
            <span class="text-xs font-medium text-slate-500 block">
              ${isBn ? 'সর্বমোট প্রদেয় বিল' : 'Total Payable Amount'}
            </span>
            <span class="mt-1 block text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              ${formatMoney(result.grandTotal, lang)}
            </span>
          </div>
          <div class="text-right">
            <span class="text-xs text-slate-500 block">
              ${isBn ? 'মোট ব্যবহৃত ইউনিট' : 'Consumed Units'}
            </span>
            <span class="mt-1 block text-xl font-semibold text-teal-700 font-mono tabular-nums">
              ${formatNumber(result.totalUnits, lang)} ${isBn ? 'কি.ও.ঘ.' : 'kWh'}
            </span>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs">
          <div>
            <span class="text-slate-500 block">${isBn ? 'এনার্জি চার্জ' : 'Energy Charge'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
              ${formatMoney(result.energyCharge, lang)}
            </span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'ডিমান্ড চার্জ' : 'Demand Charge'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
              ${formatMoney(result.demandCharge, lang)}
            </span>
          </div>
          <div class="text-right">
            <span class="text-slate-500 block">${isBn ? 'গড় ইউনিট রেট' : 'Avg. Energy Rate'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900 tabular-nums">
              ${result.totalUnits > 0 ? formatMoney(result.effectiveEnergyRate, lang) : '—'}
            </span>
          </div>
        </div>
      </div>

      <div class="p-6 space-y-5">
        <div>
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold text-slate-900">
              ${isBn ? 'বিল হিসাবের বিস্তারিত' : 'Calculation Breakdown'}
            </h3>
            ${slabStatusHtml}
          </div>

          ${errorsHtml}

          <div class="overflow-x-auto">
            <table class="w-full text-sm border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-xs text-slate-500">
                  <th class="py-2 text-left font-medium">${isBn ? 'খাত / স্ল্যাব' : 'Component / Slab'}</th>
                  <th class="py-2 text-right font-medium">${isBn ? 'ইউনিট' : 'Units'}</th>
                  <th class="py-2 text-right font-medium">${isBn ? 'হার' : 'Rate'}</th>
                  <th class="py-2 text-right font-medium">${isBn ? 'টাকা' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${breakdownRowsHtml}
                <tr class="bg-slate-50/60">
                  <td colspan="3" class="py-2.5 pr-2 text-xs font-medium text-slate-700">
                    ${isBn ? 'মোট এনার্জি চার্জ' : 'Energy Charge Subtotal'}
                  </td>
                  <td class="py-2.5 pl-2 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    ${formatMoney(result.energyCharge, lang)}
                  </td>
                </tr>
                ${
                  result.demandMode === 'mdi'
                    ? `<tr>
                        <td class="py-2.5 pr-2 text-xs sm:text-sm text-slate-700">
                          ${
                            isBn
                              ? `ডিমান্ড চার্জ (সর্বোচ্চ চাহিদা / ${formatNumber(result.demandFloorPercent, 'bn', 0)}% সীমা)`
                              : `Demand Charge (${formatNumber(result.demandFloorPercent, 'en', 0)}% Floor / MDI)`
                          }
                        </td>
                        <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          ${formatNumber(result.baseDemandKw, lang)} ${isBn ? 'কি.ও.' : 'kW'}
                        </td>
                        <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          ${formatMoney(category.demandCharge, lang)}
                        </td>
                        <td class="py-2.5 pl-2 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          ${formatMoney(result.baseDemandCharge, lang)}
                        </td>
                      </tr>
                      ${
                        result.excessDemandKw > 0
                          ? `<tr class="bg-amber-50/50">
                              <td class="py-2.5 pr-2 text-xs sm:text-sm text-amber-900">
                                ${isBn ? 'অতিরিক্ত চাহিদা জরিমানা (২× হার)' : 'Excess Demand Penalty (2× Rate)'}
                              </td>
                              <td class="py-2.5 px-2 text-right font-mono text-xs text-amber-800 tabular-nums whitespace-nowrap">
                                ${formatNumber(result.excessDemandKw, lang)} ${isBn ? 'কি.ও.' : 'kW'}
                              </td>
                              <td class="py-2.5 px-2 text-right font-mono text-xs text-amber-800 tabular-nums whitespace-nowrap">
                                ${formatMoney(category.demandCharge * 2, lang)}
                              </td>
                              <td class="py-2.5 pl-2 text-right font-mono font-semibold text-amber-900 tabular-nums whitespace-nowrap">
                                ${formatMoney(result.excessDemandCharge, lang)}
                              </td>
                            </tr>`
                          : ''
                      }`
                    : `<tr>
                        <td class="py-2.5 pr-2 text-xs sm:text-sm text-slate-700">
                          ${isBn ? 'ডিমান্ড চার্জ' : 'Demand Charge'}
                        </td>
                        <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          ${formatNumber(loadNum, lang)} ${isBn ? 'কি.ও.' : 'kW'}
                        </td>
                        <td class="py-2.5 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          ${formatMoney(category.demandCharge, lang)}
                        </td>
                        <td class="py-2.5 pl-2 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          ${formatMoney(result.demandCharge, lang)}
                        </td>
                      </tr>`
                }
                <tr class="border-t border-slate-200">
                  <td colspan="3" class="py-2.5 pr-2 text-xs font-semibold text-slate-800">
                    ${isBn ? 'মূল ট্যারিফ বিল (এনার্জি + ডিমান্ড)' : 'Tariff Bill (Energy + Demand)'}
                  </td>
                  <td class="py-2.5 pl-2 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    ${formatMoney(result.tariffSubtotal, lang)}
                  </td>
                </tr>
                ${meterRentRowHtml}
                ${vatRowHtml}
              </tbody>
              <tfoot>
                <tr class="border-t-2 border-slate-900">
                  <td colspan="3" class="pt-3 pb-1 text-sm font-semibold text-slate-900">
                    ${isBn ? 'সর্বমোট প্রদেয় বিল' : 'Total Payable Bill'}
                  </td>
                  <td class="pt-3 pb-1 text-right font-mono text-base font-bold text-teal-700 tabular-nums whitespace-nowrap">
                    ${formatMoney(result.grandTotal, lang)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        ${slabInsightHtml}

        <div class="no-print pt-4 border-t border-slate-200 space-y-3">
          <div>
            <label for="bill-period-label" class="block text-xs font-medium text-slate-600 mb-1.5">
              ${isBn ? 'বিলের মাস / নাম (সংরক্ষণের জন্য)' : 'Billing Period / Note (for saving)'}
            </label>
            <input
              id="bill-period-label"
              type="text"
              value="${escapeHtml(billLabel)}"
              placeholder="${isBn ? 'যেমন: নভেম্বর ২০২৬ — বাসা' : 'e.g. November 2026 — Home Meter'}"
              class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              id="btn-save-bill"
              ${!result.isValid ? 'disabled' : ''}
              class="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              ${
                justSaved
                  ? `${ICONS.check}<span>${isBn ? 'সংরক্ষিত হয়েছে' : 'Saved'}</span>`
                  : `${ICONS.bookmarkPlus}<span>${isBn ? 'বিল সংরক্ষণ' : 'Save Bill'}</span>`
              }
            </button>

            <button
              type="button"
              id="btn-print-statement"
              class="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              ${ICONS.printer}
              <span>${isBn ? 'প্রিন্ট / পিডিএফ' : 'Print Statement'}</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  `;
}

function renderMeterPairCardHtml(meterKey, idPrefix, titleEn, titleBn, rate, pair, inputMode, lang) {
  const isBn = lang === 'bn';
  const diffText = getPairDiffText(pair, inputMode, lang);
  const rateHtml =
    rate !== null
      ? `<span class="ml-2 text-xs font-mono text-slate-500">(${formatMoney(rate, lang)}/${isBn ? 'কি.ও.ঘ.' : 'kWh'})</span>`
      : '';

  const inputsHtml =
    inputMode === 'readings'
      ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="${idPrefix}-prev" class="block text-xs text-slate-600 mb-1">
              ${isBn ? 'পূর্ববর্তী রিডিং (কি.ও.ঘ.)' : 'Previous Reading (kWh)'}
            </label>
            <input
              id="${idPrefix}-prev"
              type="number"
              min="0"
              step="any"
              inputmode="decimal"
              data-meter-key="${meterKey}"
              data-meter-field="previous"
              value="${escapeHtml(pair.previous)}"
              placeholder="0"
              class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
          <div>
            <label for="${idPrefix}-curr" class="block text-xs text-slate-600 mb-1">
              ${isBn ? 'বর্তমান রিডিং (কি.ও.ঘ.)' : 'Current Reading (kWh)'}
            </label>
            <input
              id="${idPrefix}-curr"
              type="number"
              min="0"
              step="any"
              inputmode="decimal"
              data-meter-key="${meterKey}"
              data-meter-field="current"
              value="${escapeHtml(pair.current)}"
              placeholder="0"
              class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </div>`
      : `<div>
          <label for="${idPrefix}-direct" class="block text-xs text-slate-600 mb-1">
            ${isBn ? 'মাসিক ব্যবহৃত ইউনিট (কি.ও.ঘ.)' : 'Monthly Consumed Units (kWh)'}
          </label>
          <input
            id="${idPrefix}-direct"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            data-meter-key="${meterKey}"
            data-meter-field="directUnits"
            value="${escapeHtml(pair.directUnits)}"
            placeholder="0"
            class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
          />
        </div>`;

  return `
    <div class="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-3">
      <div class="flex items-center justify-between gap-3">
        <div class="text-sm font-medium text-slate-900">
          ${escapeHtml(isBn ? titleBn : titleEn)}
          ${rateHtml}
        </div>
        <span
          data-diff-for="${meterKey}"
          class="text-xs font-mono font-semibold text-teal-700 tabular-nums whitespace-nowrap shrink-0 ${diffText ? '' : 'hidden'}"
        >${escapeHtml(diffText)}</span>
      </div>
      ${inputsHtml}
    </div>
  `;
}

export function renderCalculatorViewHtml(state, result) {
  const {
    lang,
    selectedDistributorId,
    selectedTierId,
    selectedCategoryId,
    showTierSpecs,
    inputMode,
    todMode,
  } = state;
  const isBn = lang === 'bn';
  const activeDistributor = getDistributorById(selectedDistributorId);
  const activeTier = getTierById(selectedTierId);
  const tierCategories = getCategoriesByTier(selectedTierId);
  const activeCategory = getCategoryById(selectedCategoryId);

  const distributorButtonsHtml = POWER_DISTRIBUTORS.map((dist) => {
    const active = dist.id === activeDistributor.id;
    return `
      <button
        type="button"
        data-select-distributor="${dist.id}"
        class="text-left p-3 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
          active
            ? 'bg-teal-50/70 border-teal-700 ring-1 ring-teal-700'
            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
        }"
      >
        <div class="flex items-baseline justify-between gap-2">
          <span class="font-mono text-xs font-semibold text-teal-800">
            ${escapeHtml(isBn ? dist.codeBn : dist.codeEn)}
          </span>
          <span class="text-xs font-mono text-slate-400">
            ${escapeHtml(isBn ? dist.hotlineBn : dist.hotline)}
          </span>
        </div>
        <div class="mt-1 text-xs font-medium text-slate-900 line-clamp-1">
          ${escapeHtml(isBn ? dist.nameBn : dist.nameEn)}
        </div>
        <div class="mt-0.5 text-xs text-slate-500 line-clamp-1">
          ${escapeHtml(isBn ? dist.coverageBn : dist.coverageEn)}
        </div>
      </button>
    `;
  }).join('');

  const tierButtonsHtml = VOLTAGE_TIERS.map((tier) => {
    const active = tier.id === selectedTierId;
    return `
      <button
        type="button"
        data-select-tier="${tier.id}"
        class="text-left p-3.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
          active
            ? 'bg-teal-700 border-teal-700 text-white'
            : 'bg-slate-50/70 border-slate-200 text-slate-900 hover:border-slate-300 hover:bg-slate-100/70'
        }"
      >
        <div class="text-xs font-mono opacity-80">${escapeHtml(isBn ? tier.codeBn : tier.codeEn)}</div>
        <div class="mt-0.5 text-sm font-semibold">${escapeHtml(isBn ? tier.voltageLabelBn : tier.voltageLabelEn)}</div>
        <div class="mt-1 text-xs truncate ${active ? 'text-teal-100' : 'text-slate-500'}">
          ${escapeHtml(isBn ? tier.nameBn : tier.nameEn)}
        </div>
      </button>
    `;
  }).join('');

  const tierSpecsHtml = showTierSpecs
    ? `<div class="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600 space-y-1">
        <div>
          <span class="font-medium text-slate-800">${isBn ? 'বিদ্যুৎ সরবরাহ: ' : 'Supply: '}</span>
          ${escapeHtml(isBn ? activeTier.supplyBn : activeTier.supplyEn)}
          <span class="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span class="font-medium text-slate-800">${isBn ? 'ফ্রিকোয়েন্সি: ' : 'Frequency: '}</span>
          ${escapeHtml(isBn ? activeTier.frequencyBn : activeTier.frequencyEn)}
        </div>
        <div>
          <span class="font-medium text-slate-800">${isBn ? 'অনুমোদিত লোড সীমা: ' : 'Sanctioned Load Limit: '}</span>
          ${escapeHtml(isBn ? activeTier.loadLimitBn : activeTier.loadLimitEn)}
        </div>
      </div>`
    : '';

  const categoryButtonsHtml = tierCategories
    .map((cat) => {
      const active = cat.id === activeCategory.id;
      const rateSummary =
        cat.rateType === 'slab'
          ? isBn
            ? 'স্ল্যাব হার (৳৪.৬৩ – ৳১৭.৩৫)'
            : 'Slab ৳4.63 – ৳17.35/kWh'
          : cat.rateType === 'single' && cat.singleRate !== undefined
            ? `${formatMoney(cat.singleRate, lang)}/${isBn ? 'কি.ও.ঘ.' : 'kWh'}`
            : cat.todRates
              ? isBn
                ? `ফ্ল্যাট ${formatMoney(cat.todRates.flat, 'bn')} · অফ/পিক`
                : `Flat ${formatMoney(cat.todRates.flat, 'en')} · TOD`
              : '';

      return `
        <button
          type="button"
          data-select-category="${cat.id}"
          class="text-left p-3.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
            active
              ? 'bg-teal-50/70 border-teal-700 ring-1 ring-teal-700'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
          }"
        >
          <div class="flex items-baseline justify-between gap-2">
            <span class="font-mono text-xs font-semibold text-teal-800">
              ${escapeHtml(isBn ? cat.codeBn : cat.codeEn)}
            </span>
            <span class="text-xs font-mono text-slate-500 tabular-nums">
              ${isBn ? 'ডিমান্ড' : 'Demand'}: ${formatMoney(cat.demandCharge, lang)}
            </span>
          </div>
          <div class="mt-1 text-sm font-medium text-slate-900">
            ${escapeHtml(isBn ? cat.nameBn : cat.nameEn)}
          </div>
          <div class="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            ${escapeHtml(rateSummary)}
          </div>
        </button>
      `;
    })
    .join('');

  let activeRatesDetailHtml = '';
  if (activeCategory.rateType === 'slab' && activeCategory.slabs) {
    activeRatesDetailHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
        ${activeCategory.slabs
          .map(
            (slab) => `
          <div class="flex items-center justify-between py-1 border-b border-slate-100">
            <span class="text-slate-600">${escapeHtml(isBn ? slab.labelBn : slab.labelEn)}</span>
            <span class="font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(slab.rate, lang)}</span>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (activeCategory.rateType === 'single' && activeCategory.singleRate !== undefined) {
    activeRatesDetailHtml = `
      <div class="flex items-center justify-between py-1.5 text-xs border-b border-slate-100 max-w-sm">
        <span class="text-slate-600">${isBn ? 'একক এনার্জি রেট' : 'Single Energy Rate'}</span>
        <span class="font-mono font-semibold text-slate-900 tabular-nums">
          ${formatMoney(activeCategory.singleRate, lang)}/${isBn ? 'কি.ও.ঘ.' : 'kWh'}
        </span>
      </div>`;
  } else if (activeCategory.rateType === 'tod' && activeCategory.todRates) {
    activeRatesDetailHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div class="py-1.5 border-b border-slate-100">
          <span class="text-slate-500 block">${isBn ? 'ফ্ল্যাট রেট' : 'Flat'}</span>
          <span class="font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(activeCategory.todRates.flat, lang)}</span>
        </div>
        <div class="py-1.5 border-b border-slate-100">
          <span class="text-slate-500 block">${isBn ? 'অফ পিক' : 'Off-Peak'}</span>
          <span class="font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(activeCategory.todRates.offPeak, lang)}</span>
        </div>
        ${
          activeCategory.todRates.superOffPeak !== undefined
            ? `<div class="py-1.5 border-b border-slate-100">
                <span class="text-slate-500 block">${isBn ? 'সুপার অফ পিক' : 'Super Off-Peak'}</span>
                <span class="font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(activeCategory.todRates.superOffPeak, lang)}</span>
              </div>`
            : ''
        }
        <div class="py-1.5 border-b border-slate-100">
          <span class="text-slate-500 block">${isBn ? 'পিক সময়ে' : 'Peak'}</span>
          <span class="font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(activeCategory.todRates.peak, lang)}</span>
        </div>
      </div>`;
  }

  const todSwitchHtml =
    activeCategory.rateType === 'tod'
      ? `<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <span class="text-xs font-medium text-slate-700">${isBn ? 'মিটারিং ধরন:' : 'Metering Structure:'}</span>
          <div class="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              data-tod-mode="flat"
              class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                todMode === 'flat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }"
            >${isBn ? 'ফ্ল্যাট মিটার (একক)' : 'Flat Rate (Single Register)'}</button>
            <button
              type="button"
              data-tod-mode="smart_tod"
              class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                todMode === 'smart_tod' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }"
            >${isBn ? 'অফ-পিক / পিক (TOD)' : 'Time-of-Day (Off-Peak / Peak)'}</button>
          </div>
        </div>`
      : '';

  let meterPairsHtml = '';
  if (activeCategory.rateType === 'tod' && todMode === 'smart_tod' && activeCategory.todRates) {
    meterPairsHtml += renderMeterPairCardHtml(
      'offPeak',
      'offpeak',
      'Off-Peak Meter Register',
      'অফ পিক সময় মিটার রিডিং',
      activeCategory.todRates.offPeak,
      state.offPeakReading,
      inputMode,
      lang
    );
    if (activeCategory.todRates.superOffPeak !== undefined) {
      meterPairsHtml += renderMeterPairCardHtml(
        'superOffPeak',
        'superoffpeak',
        'Super Off-Peak Meter Register',
        'সুপার অফ পিক সময় মিটার রিডিং',
        activeCategory.todRates.superOffPeak,
        state.superOffPeakReading,
        inputMode,
        lang
      );
    }
    meterPairsHtml += renderMeterPairCardHtml(
      'peak',
      'peak',
      'Peak Meter Register',
      'পিক সময় মিটার রিডিং',
      activeCategory.todRates.peak,
      state.peakReading,
      inputMode,
      lang
    );
  } else {
    const rateForSingle =
      activeCategory.rateType === 'single'
        ? activeCategory.singleRate ?? null
        : activeCategory.rateType === 'tod' && activeCategory.todRates
          ? activeCategory.todRates.flat
          : null;
    meterPairsHtml = renderMeterPairCardHtml(
      'flat',
      'main',
      'Monthly Electricity Meter',
      'মাসিক বিদ্যুৎ মিটার রিডিং',
      rateForSingle,
      state.flatReading,
      inputMode,
      lang
    );
  }

  const loadNum = parseFloat(state.sanctionedLoadKw) || 0;
  const loadOutOfRange =
    (activeCategory.minLoadKw !== undefined &&
      loadNum > 0 &&
      activeTier.id !== 'LT' &&
      loadNum <= activeCategory.minLoadKw) ||
    (activeCategory.maxLoadKw !== undefined && loadNum > activeCategory.maxLoadKw);

  const currentRentVal = parseFloat(state.meterRent) || 0;
  const meterRentPresetsHtml = METER_RENT_PRESETS.map((preset) => {
    const active = currentRentVal === preset.amount;
    return `
      <button
        type="button"
        data-meter-rent-preset="${preset.amount}"
        class="px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
          active
            ? 'bg-teal-50 border-teal-700 text-teal-800 font-medium'
            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
        }"
      >${escapeHtml(isBn ? preset.labelBn : preset.labelEn)}</button>
    `;
  }).join('');

  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="no-print lg:col-span-7 space-y-6">
        <section class="bg-white border border-slate-200 rounded-xl p-6">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 class="text-base font-semibold text-slate-900">
                ${isBn ? '১. বিদ্যুৎ বিতরণ সংস্থা নির্বাচন করুন' : '01. Select Power Distributor'}
              </h2>
              <p class="text-xs text-slate-500 mt-0.5">
                ${
                  isBn
                    ? 'বিইআরসি (BERC)-এর নির্ধারিত সমন্বিত খুচরা মূল্যহার বাংলাদেশের সকল ৬টি বিতরণ সংস্থার জন্য প্রযোজ্য'
                    : 'All 6 Bangladesh power distributors follow the unified national BERC retail tariff schedule'
                }
              </p>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${distributorButtonsHtml}
          </div>
          <div class="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="font-medium text-slate-700">${escapeHtml(isBn ? activeDistributor.nameBn : activeDistributor.nameEn)}</span>
            <span aria-hidden="true">·</span>
            <span>${isBn ? 'হটলাইন: ' : 'Hotline: '}<span class="font-mono text-slate-700">${escapeHtml(isBn ? activeDistributor.hotlineBn : activeDistributor.hotline)}</span></span>
            <span aria-hidden="true">·</span>
            <span class="font-mono text-slate-600">${escapeHtml(activeDistributor.website)}</span>
          </div>
        </section>

        <section class="bg-white border border-slate-200 rounded-xl p-6">
          <div class="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 class="text-base font-semibold text-slate-900">
                ${isBn ? '২. ভোল্টেজ স্তর নির্বাচন করুন' : '02. Select Voltage Tier'}
              </h2>
              <p class="text-xs text-slate-500 mt-0.5">
                ${isBn ? 'আপনার সংযোগের ভোল্টেজ অনুযায়ী স্তর বাছাই করুন' : 'Choose the supply voltage tier matching your connection'}
              </p>
            </div>
            <button
              type="button"
              id="btn-toggle-specs"
              class="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >${showTierSpecs ? (isBn ? 'তথ্য লুকান' : 'Hide specs') : isBn ? 'তথ্য দেখুন' : 'Show specs'}</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${tierButtonsHtml}
          </div>
          ${tierSpecsHtml}
        </section>

        <section class="bg-white border border-slate-200 rounded-xl p-6">
          <div class="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 class="text-base font-semibold text-slate-900">
                ${isBn ? '৩. গ্রাহক শ্রেণী নির্বাচন করুন' : '03. Select Consumer Category'}
              </h2>
              <p class="text-xs text-slate-500 mt-0.5">
                ${escapeHtml(
                  isBn
                    ? `${activeTier.nameBn} স্তরের অধীনস্থ শ্রেণীসমূহ`
                    : `Consumer classifications under ${activeTier.nameEn}`
                )}
              </p>
            </div>
            <button
              type="button"
              data-nav-tab="chart"
              class="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >${isBn ? 'সম্পূর্ণ চার্ট দেখুন' : 'View full chart'}</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${categoryButtonsHtml}
          </div>

          <div class="mt-5 pt-4 border-t border-slate-100">
            <div class="text-xs font-medium text-slate-700 mb-2">
              ${escapeHtml(
                isBn
                  ? `${activeCategory.codeBn} (${activeCategory.nameBn}) — নির্ধারিত মূল্যহার`
                  : `${activeCategory.codeEn} (${activeCategory.nameEn}) — Applicable Tariff Rates`
              )}
            </div>
            ${activeRatesDetailHtml}
            ${
              activeCategory.noteEn
                ? `<p class="mt-2.5 text-xs text-slate-500">${escapeHtml(isBn ? activeCategory.noteBn : activeCategory.noteEn)}</p>`
                : ''
            }
          </div>
        </section>

        <section class="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold text-slate-900">
                ${isBn ? '৪. মাসিক মিটার রিডিং ও লোড লিখুন' : '04. Meter Readings & Load'}
              </h2>
              <p class="text-xs text-slate-500 mt-0.5">
                ${isBn ? 'পূর্ববর্তী ও বর্তমান রিডিং অথবা সরাসরি ব্যবহৃত ইউনিট দিন' : 'Enter previous & current meter readings, or switch to direct kWh input'}
              </p>
            </div>

            <div class="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                data-input-mode="readings"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  inputMode === 'readings' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }"
              >${isBn ? 'মিটার রিডিং' : 'Meter Readings'}</button>
              <button
                type="button"
                data-input-mode="direct"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  inputMode === 'direct' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }"
              >${isBn ? 'সরাসরি ইউনিট' : 'Direct kWh'}</button>
            </div>
          </div>

          ${todSwitchHtml}

          <div class="space-y-3">
            ${meterPairsHtml}
          </div>

          <div class="pt-4 border-t border-slate-100 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span class="text-xs font-medium text-slate-700">
                ${isBn ? 'ডিমান্ড চার্জ হিসাবের নিয়ম:' : 'Demand Charge Basis:'}
              </span>
              <div class="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                <button
                  type="button"
                  data-demand-mode="sanctioned"
                  class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    state.demandMode !== 'mdi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }"
                >${isBn ? 'অনুমোদিত লোড (স্ট্যান্ডার্ড)' : 'Sanctioned Load'}</button>
                <button
                  type="button"
                  data-demand-mode="mdi"
                  class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    state.demandMode === 'mdi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }"
                >${isBn ? 'সর্বোচ্চ চাহিদা / MDI (৮০% ও ২× নিয়ম)' : 'MD Meter (BERC 80% / 2× Rule)'}</button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label for="sanctioned-load" class="text-xs font-medium text-slate-700">
                    ${isBn ? 'অনুমোদিত লোড (কিলোওয়াট / kW)' : 'Sanctioned Load (kW)'}
                  </label>
                  <span id="load-mw-helper" class="text-xs font-mono text-slate-500 ${loadNum >= 1000 ? '' : 'hidden'}">
                    = ${formatNumber(loadNum / 1000, lang, 2)} ${isBn ? 'মে.ও.' : 'MW'}
                  </span>
                </div>
                <input
                  id="sanctioned-load"
                  type="number"
                  min="0"
                  step="any"
                  inputmode="decimal"
                  value="${escapeHtml(state.sanctionedLoadKw)}"
                  class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
                <p class="mt-1 text-xs text-slate-500">
                  ${
                    isBn
                      ? `ডিমান্ড চার্জ: ${formatMoney(activeCategory.demandCharge, 'bn')}/কি.ও./মাস`
                      : `Demand rate: ${formatMoney(activeCategory.demandCharge, 'en')}/kW/month`
                  }
                </p>
                <p id="load-range-warning" class="mt-1 text-xs text-amber-700 ${loadOutOfRange ? '' : 'hidden'}">
                  ${escapeHtml(
                    isBn
                      ? `সতর্কতা: এই স্তরের সাধারণ লোড সীমা (${activeTier.loadLimitBn}) অতিক্রম করেছে।`
                      : `Note: Outside typical ${activeTier.codeEn} load limit (${activeTier.loadLimitEn}).`
                  )}
                </p>
              </div>

              ${
                state.demandMode === 'mdi'
                  ? `<div>
                      <div class="flex items-center justify-between mb-1">
                        <label for="recorded-md-kw" class="text-xs font-medium text-slate-700">
                          ${isBn ? 'রেকর্ডকৃত সর্বোচ্চ চাহিদা / MDI (kW)' : 'Recorded Max Demand / MDI (kW)'}
                        </label>
                      </div>
                      <input
                        id="recorded-md-kw"
                        type="number"
                        min="0"
                        step="any"
                        inputmode="decimal"
                        value="${escapeHtml(state.recordedMaxDemandKw)}"
                        placeholder="0"
                        class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                      />
                      <div class="mt-2 flex items-center gap-2 flex-wrap">
                        <span class="text-xs text-slate-500">${isBn ? 'সর্বনিম্ন বিলিং সীমা:' : 'Min floor:'}</span>
                        ${['80', '75', '100']
                          .map((pct) => {
                            const activePct = String(state.demandFloorPercent) === pct;
                            return `<button
                              type="button"
                              data-demand-floor="${pct}"
                              class="px-2 py-0.5 text-xs font-mono rounded border transition-colors ${
                                activePct
                                  ? 'bg-teal-50 border-teal-700 text-teal-800 font-medium'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }"
                            >${isBn ? `${formatNumber(Number(pct), 'bn', 0)}%` : `${pct}%`}</button>`;
                          })
                          .join('')}
                      </div>
                      <p class="mt-1 text-xs text-slate-500">
                        ${
                          isBn
                            ? 'বিলিং চাহিদা = সর্বোচ্চ(MDI, অনুমোদিত লোডের নির্ধারিত %); অতিরিক্ত লোডে ২× হার প্রযোজ্য।'
                            : 'Bills max(MDI, floor % of Sanctioned); excess above Sanctioned Load billed at 2× rate.'
                        }
                      </p>
                    </div>`
                  : ''
              }

              <div class="${state.demandMode === 'mdi' ? 'sm:col-span-2' : ''}">
                <label for="meter-rent" class="block text-xs font-medium text-slate-700 mb-1">
                  ${isBn ? 'মিটার ভাড়া (টাকা — ঐচ্ছিক)' : 'Meter Rent (BDT — Optional)'}
                </label>
                <input
                  id="meter-rent"
                  type="number"
                  min="0"
                  step="any"
                  inputmode="decimal"
                  value="${escapeHtml(state.meterRent)}"
                  placeholder="0"
                  class="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
                <div class="mt-2 flex flex-wrap gap-1.5">
                  ${meterRentPresetsHtml}
                </div>

                <label class="mt-3 inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="include-vat-checkbox"
                    type="checkbox"
                    ${state.includeVat ? 'checked' : ''}
                    class="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span class="text-xs font-medium text-slate-700">
                    ${isBn ? '৫% সরকারি ভ্যাট যোগ করুন' : 'Include standard 5% VAT'}
                  </span>
                </label>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div id="bill-statement-container" class="lg:col-span-5 lg:sticky lg:top-6">
        ${renderBillStatementHtml(state, result)}
      </div>
    </div>
  `;
}

export function renderTariffTablesHtml(state) {
  const { lang, chartTierFilter, chartQuery, selectedCategoryId } = state;
  const isBn = lang === 'bn';
  const q = chartQuery.trim().toLowerCase();

  const visibleTiers =
    chartTierFilter === 'ALL'
      ? VOLTAGE_TIERS
      : VOLTAGE_TIERS.filter((t) => t.id === chartTierFilter);

  const matchesQuery = (cat) => {
    if (!q) return true;
    return (
      cat.codeEn.toLowerCase().includes(q) ||
      cat.codeBn.toLowerCase().includes(q) ||
      cat.nameEn.toLowerCase().includes(q) ||
      cat.nameBn.toLowerCase().includes(q)
    );
  };

  const sectionsHtml = visibleTiers
    .map((tier) => {
      const categories = CONSUMER_CATEGORIES.filter(
        (c) => c.tierId === tier.id && matchesQuery(c)
      );
      if (categories.length === 0) return '';

      const rowsHtml = categories
        .map((cat) => {
          const isSelected = cat.id === selectedCategoryId;
          const rateLines = [];
          if (cat.rateType === 'single' && cat.singleRate !== undefined) {
            rateLines.push({
              label: isBn ? 'ফ্ল্যাট / একক রেট' : 'Standard Rate',
              rate: cat.singleRate,
            });
          } else if (cat.rateType === 'slab' && cat.slabs) {
            for (const s of cat.slabs) {
              rateLines.push({ label: isBn ? s.labelBn : s.labelEn, rate: s.rate });
            }
          } else if (cat.rateType === 'tod' && cat.todRates) {
            rateLines.push({
              label: isBn ? 'ফ্ল্যাট রেট' : 'Flat Rate',
              rate: cat.todRates.flat,
            });
            rateLines.push({
              label: isBn ? 'অফ পিক সময়ে' : 'Off-Peak Hours',
              rate: cat.todRates.offPeak,
            });
            if (cat.todRates.superOffPeak !== undefined) {
              rateLines.push({
                label: isBn ? 'সুপার অফ পিক সময়ে' : 'Super Off-Peak Hours',
                rate: cat.todRates.superOffPeak,
              });
            }
            rateLines.push({
              label: isBn ? 'পিক সময়ে' : 'Peak Hours',
              rate: cat.todRates.peak,
            });
          }

          const subListHtml =
            rateLines.length > 1
              ? `<ul class="mt-2 space-y-1 text-xs text-slate-600">${rateLines
                  .map((rl) => `<li>${escapeHtml(rl.label)}</li>`)
                  .join('')}</ul>`
              : '';

          const ratesColHtml =
            rateLines.length === 1
              ? `<span class="font-semibold text-slate-900">${formatMoney(rateLines[0].rate, lang)}</span>`
              : `<div class="mt-6 space-y-1 text-xs font-medium text-slate-900">${rateLines
                  .map((rl) => `<div>${formatMoney(rl.rate, lang)}</div>`)
                  .join('')}</div>`;

          return `
            <tr class="transition-colors ${isSelected ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}">
              <td class="py-4 px-4 align-top font-mono text-xs text-slate-500 tabular-nums">
                ${isBn ? cat.serialNo.toLocaleString('bn-BD') : cat.serialNo}
              </td>
              <td class="py-4 px-4 align-top">
                <div class="font-semibold text-slate-900">
                  ${escapeHtml(isBn ? `${cat.codeBn}: ${cat.nameBn}` : `${cat.codeEn}: ${cat.nameEn}`)}
                </div>
                ${subListHtml}
              </td>
              <td class="py-4 px-4 align-top text-right font-mono tabular-nums">
                ${ratesColHtml}
              </td>
              <td class="py-4 px-4 align-top text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                ${formatMoney(cat.demandCharge, lang)}
              </td>
              <td class="py-4 px-4 align-top text-right">
                <button
                  type="button"
                  data-chart-select-category="${cat.id}"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-teal-700 hover:text-white'
                  }"
                >
                  <span>${isSelected ? (isBn ? 'নির্বাচিত' : 'Selected') : isBn ? 'হিসাব করুন' : 'Calculate'}</span>
                  ${ICONS.arrowRight}
                </button>
              </td>
            </tr>
          `;
        })
        .join('');

      return `
        <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="p-6 border-b border-slate-200 bg-slate-50/50">
            <div class="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
              <h2 class="text-lg font-semibold text-slate-900">
                ${escapeHtml(
                  isBn
                    ? `${tier.sectionLetterBn}. ${tier.nameBn}: ${tier.voltageLabelBn}`
                    : `${tier.nameEn} — ${tier.voltageLabelEn}`
                )}
              </h2>
              <span class="text-xs font-mono text-slate-500">
                ${escapeHtml(isBn ? tier.frequencyBn : tier.frequencyEn)}
              </span>
            </div>
            <div class="mt-2 flex flex-col sm:flex-row sm:items-center gap-y-1 gap-x-4 text-xs text-slate-600">
              <span>
                <strong class="font-medium text-slate-700">${isBn ? 'বিদ্যুৎ সরবরাহ: ' : 'Supply: '}</strong>
                ${escapeHtml(isBn ? tier.supplyBn : tier.supplyEn)}
              </span>
              <span class="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <span>
                <strong class="font-medium text-slate-700">${isBn ? 'অনুমোদিত লোড: ' : 'Sanctioned Load: '}</strong>
                ${escapeHtml(isBn ? tier.loadLimitBn : tier.loadLimitEn)}
              </span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-sm border-collapse">
              <thead>
                <tr class="border-b border-slate-200 bg-white text-xs text-slate-500">
                  <th class="py-3 px-4 text-left font-medium w-14">${isBn ? 'নং' : 'No.'}</th>
                  <th class="py-3 px-4 text-left font-medium">${isBn ? 'গ্রাহক শ্রেণী এবং স্ল্যাব' : 'Consumer Class & Slabs'}</th>
                  <th class="py-3 px-4 text-right font-medium whitespace-nowrap">${isBn ? 'এনার্জি রেট (টাকা/কি.ও.ঘ.)' : 'Energy Rate (BDT/kWh)'}</th>
                  <th class="py-3 px-4 text-right font-medium whitespace-nowrap">${isBn ? 'ডিমান্ড চার্জ [টাকা/কি.ও./মাস]' : 'Demand Charge (BDT/kW/mo)'}</th>
                  <th class="py-3 px-4 text-right font-medium w-32"><span class="sr-only">Select</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </section>
      `;
    })
    .join('');

  return (
    sectionsHtml ||
    `<div class="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
      ${isBn ? 'কোনো গ্রাহক শ্রেণী পাওয়া যায়নি।' : 'No matching consumer categories found.'}
    </div>`
  );
}

export function renderTariffChartViewHtml(state) {
  const { lang, chartTierFilter, chartQuery, selectedDistributorId } = state;
  const isBn = lang === 'bn';

  const distributorCardsHtml = POWER_DISTRIBUTORS.map((dist) => {
    const active = dist.id === selectedDistributorId;
    return `
      <button
        type="button"
        data-chart-select-distributor="${dist.id}"
        class="text-left p-4 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
          active
            ? 'bg-teal-50/70 border-teal-700 ring-1 ring-teal-700'
            : 'bg-slate-50/50 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
        }"
      >
        <div class="flex items-baseline justify-between gap-2">
          <span class="font-mono text-xs font-semibold text-teal-800">
            ${escapeHtml(isBn ? dist.codeBn : dist.codeEn)}
          </span>
          <span class="text-xs font-mono text-slate-500">
            ${isBn ? 'হটলাইন' : 'Hotline'} ${escapeHtml(isBn ? dist.hotlineBn : dist.hotline)}
          </span>
        </div>
        <div class="mt-1 text-sm font-semibold text-slate-900">
          ${escapeHtml(isBn ? dist.nameBn : dist.nameEn)}
        </div>
        <div class="mt-1 text-xs text-slate-600">
          ${escapeHtml(isBn ? dist.coverageBn : dist.coverageEn)}
        </div>
        <div class="mt-2 text-xs font-mono text-slate-500">
          ${escapeHtml(dist.website)}
        </div>
      </button>
    `;
  }).join('');

  const filterTabsHtml = ['ALL', 'LT', 'MT', 'HT', 'EHT']
    .map((tierKey) => {
      const active = chartTierFilter === tierKey;
      const label =
        tierKey === 'ALL'
          ? isBn
            ? 'সকল স্তর'
            : 'All Tiers'
          : isBn
            ? VOLTAGE_TIERS.find((t) => t.id === tierKey)?.codeBn
            : tierKey;
      return `
        <button
          type="button"
          data-chart-tier="${tierKey}"
          class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }"
        >${escapeHtml(label)}</button>
      `;
    })
    .join('');

  return `
    <div class="space-y-6">
      <section class="bg-white border border-slate-200 rounded-xl p-6">
        <div class="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-4">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">
              ${isBn ? 'বাংলাদেশের বিদ্যুৎ বিতরণ সংস্থাসমূহ (BERC সমন্বিত মূল্যহার)' : 'Bangladesh Power Distributors Directory (Unified BERC Tariff)'}
            </h2>
            <p class="mt-0.5 text-xs text-slate-600">
              ${
                isBn
                  ? 'বিপিডিবি, বাপবিবো (পবিস), ডিপিডিসি, ডেসকো, ওজোপাডিকো এবং নেসকো — সব সংস্থা একই জাতীয় বিইআরসি খুচরা মূল্যহার অনুসরণ করে।'
                  : 'BPDB, BREB (Palli Bidyut), DPDC, DESCO, WZPDCL, and NESCO all follow the unified national BERC retail tariff schedule and standard meter rent (৳40 1-phase / ৳250 3-phase).'
              }
            </p>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${distributorCardsHtml}
        </div>
      </section>

      <div class="bg-white border border-slate-200 rounded-xl p-6">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-slate-900">
              ${isBn ? 'খুচরা বিদ্যুৎ মূল্যহার' : 'Retail Electricity Tariff Schedule'}
            </h2>
            <p class="mt-1 text-sm text-slate-600">
              ${
                isBn
                  ? 'যেকোনো গ্রাহক শ্রেণী নির্বাচন করে সরাসরি বিল ক্যালকুলেটরে হিসাব করুন।'
                  : 'Complete official schedule across LT, MT, HT, and EHT tiers. Click any category to load it into the calculator.'
              }
            </p>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2">${ICONS.search}</span>
              <input
                id="tariff-search-input"
                type="text"
                value="${escapeHtml(chartQuery)}"
                placeholder="${isBn ? 'শ্রেণী খুঁজুন (যেমন: আবাসিক, LT-E)' : 'Search class (e.g. Industry, LT-A)'}"
                class="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
            <div class="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              ${filterTabsHtml}
            </div>
          </div>
        </div>
      </div>

      <div id="tariff-tables-container" class="space-y-6">
        ${renderTariffTablesHtml(state)}
      </div>
    </div>
  `;
}

export function renderBillHistoryViewHtml(state) {
  const { lang, savedBills } = state;
  const isBn = lang === 'bn';

  if (savedBills.length === 0) {
    return `
      <div class="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <h2 class="text-lg font-semibold text-slate-900">
          ${isBn ? 'এখনো কোনো বিল সংরক্ষিত নেই' : 'No Saved Bills Yet'}
        </h2>
        <p class="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          ${
            isBn
              ? 'ক্যালকুলেটরে মিটার রিডিং দিয়ে বিল হিসাব করার পর "বিল সংরক্ষণ" বাটনে ক্লিক করলে এখানে মাসিক তালিকা জমা থাকবে।'
              : 'Calculate a monthly bill using your meter readings and click Save Bill to track and compare your monthly electricity expenses here.'
          }
        </p>
        <button
          type="button"
          data-nav-tab="calculator"
          class="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <span>${isBn ? 'ক্যালকুলেটরে ফিরে যান' : 'Go to Calculator'}</span>
        </button>
      </div>
    `;
  }

  const totalSpent = savedBills.reduce((sum, r) => sum + r.grandTotal, 0);
  const totalKwh = savedBills.reduce((sum, r) => sum + r.totalUnits, 0);
  const avgBill = totalSpent / savedBills.length;

  const rowsHtml = savedBills
    .map((rec) => {
      const dateStr = new Date(rec.createdAt).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      const distLabel = isBn
        ? rec.distributorCodeBn || rec.distributorCodeEn || '—'
        : rec.distributorCodeEn || '—';
      return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-3.5 px-4">
            <div class="font-medium text-slate-900">${escapeHtml(rec.label)}</div>
            <div class="text-xs text-slate-500">${escapeHtml(dateStr)}</div>
          </td>
          <td class="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
            ${escapeHtml(distLabel)}
          </td>
          <td class="py-3.5 px-4 text-slate-700">
            <span class="font-mono text-xs font-medium text-slate-900">
              ${escapeHtml(isBn ? rec.categoryCodeBn : rec.categoryCodeEn)}
            </span>
            <span class="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span class="text-xs text-slate-600">
              ${escapeHtml(isBn ? rec.categoryNameBn : rec.categoryNameEn)}
            </span>
          </td>
          <td class="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
            ${formatNumber(rec.totalUnits, lang)}
          </td>
          <td class="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
            ${formatNumber(rec.sanctionedLoadKw, lang)}
          </td>
          <td class="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
            ${formatMoney(rec.energyCharge, lang)} + ${formatMoney(rec.demandCharge, lang)}
          </td>
          <td class="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
            ${formatMoney(rec.grandTotal, lang)}
          </td>
          <td class="py-3.5 px-4 text-right">
            <div class="inline-flex items-center gap-1">
              <button
                type="button"
                data-history-load="${escapeHtml(rec.categoryId)}"
                data-history-dist="${escapeHtml(rec.distributorId || '')}"
                title="${isBn ? 'এই শ্রেণীতে হিসাব করুন' : 'Open category in calculator'}"
                class="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors"
              >${ICONS.arrowUpRight}</button>
              <button
                type="button"
                data-history-delete="${escapeHtml(rec.id)}"
                title="${isBn ? 'মুছুন' : 'Delete record'}"
                class="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              >${ICONS.trash2}</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="space-y-6">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="bg-white border border-slate-200 rounded-xl p-5">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'সংরক্ষিত বিল সংখ্যা' : 'Saved Statements'}</span>
          <div class="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            ${formatNumber(savedBills.length, lang, 0)}
          </div>
        </div>
        <div class="bg-white border border-slate-200 rounded-xl p-5">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'মোট ব্যবহৃত বিদ্যুৎ' : 'Total Logged Usage'}</span>
          <div class="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            ${formatNumber(totalKwh, lang)} ${isBn ? 'কি.ও.ঘ.' : 'kWh'}
          </div>
        </div>
        <div class="bg-white border border-slate-200 rounded-xl p-5">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'গড় মাসিক বিল' : 'Average Bill Amount'}</span>
          <div class="mt-1 text-2xl font-semibold text-teal-700 font-mono tabular-nums">
            ${formatMoney(avgBill, lang)}
          </div>
        </div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div class="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">
              ${isBn ? 'সংরক্ষিত বিলের তালিকা' : 'Saved Bill Ledger'}
            </h2>
            <p class="text-xs text-slate-500 mt-0.5">
              ${isBn ? 'এই ব্রাউজারে সংরক্ষিত মাসিক বিলের হিসাব' : 'Stored locally in your browser for monthly comparison'}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              id="btn-export-csv"
              class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              ${ICONS.download}
              <span>${isBn ? 'সিএসভি ডাউনলোড' : 'Download CSV'}</span>
            </button>
            <button
              type="button"
              id="btn-clear-history"
              class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-red-700 bg-red-50 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
            >
              ${ICONS.trash2}
              <span>${isBn ? 'সব মুছুন' : 'Clear All'}</span>
            </button>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-sm border-collapse">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                <th class="py-3 px-4 text-left font-medium">${isBn ? 'মাস / বিবরণ' : 'Billing Period / Note'}</th>
                <th class="py-3 px-4 text-left font-medium">${isBn ? 'বিতরণ সংস্থা' : 'Distributor'}</th>
                <th class="py-3 px-4 text-left font-medium">${isBn ? 'গ্রাহক শ্রেণী' : 'Category'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'ইউনিট' : 'Units (kWh)'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'লোড' : 'Load (kW)'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'এনার্জি + ডিমান্ড' : 'Energy + Demand'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'সর্বমোট' : 'Total Bill'}</th>
                <th class="py-3 px-4 text-right font-medium"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}
