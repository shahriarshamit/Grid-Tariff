import './index.css';
import $ from 'jquery';
import {
  CONSUMER_CATEGORIES,
  getCategoriesByTier,
  getCategoryById,
  getDistributorById,
  getTierById,
} from './js/tariffs.js';
import {
  calculateElectricityBill,
  formatNumber,
} from './js/calculator.js';
import {
  getPairDiffText,
  renderBillHistoryViewHtml,
  renderBillStatementHtml,
  renderCalculatorViewHtml,
  renderTariffChartViewHtml,
  renderTariffTablesHtml,
} from './js/renderers.js';

window.$ = $;
window.jQuery = $;

const STORAGE_KEY_HISTORY = 'gridtariff_saved_bills_v1';
const STORAGE_KEY_LANG = 'gridtariff_lang_v1';
const STORAGE_KEY_DIST = 'gridtariff_distributor_v1';

function loadLang() {
  try {
    return localStorage.getItem(STORAGE_KEY_LANG) === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

function loadDistributor() {
  try {
    return localStorage.getItem(STORAGE_KEY_DIST) || 'BPDB';
  } catch {
    return 'BPDB';
  }
}

function loadSavedBills() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEY_LANG, lang);
  } catch {
    // ignore storage errors
  }
}

function persistDistributor(distId) {
  try {
    localStorage.setItem(STORAGE_KEY_DIST, distId);
  } catch {
    // ignore storage errors
  }
}

function persistBills(bills) {
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(bills));
  } catch {
    // ignore storage errors
  }
}

$(function () {
  const state = {
    lang: loadLang(),
    activeTab: 'calculator',
    selectedDistributorId: loadDistributor(),
    selectedTierId: 'LT',
    selectedCategoryId: 'LT-A',
    showTierSpecs: true,
    inputMode: 'readings',
    todMode: 'flat',
    flatReading: { previous: '12450', current: '12695', directUnits: '245' },
    offPeakReading: { previous: '4200', current: '4850', directUnits: '650' },
    superOffPeakReading: { previous: '1100', current: '1320', directUnits: '220' },
    peakReading: { previous: '2150', current: '2400', directUnits: '250' },
    sanctionedLoadKw: '2',
    demandMode: 'sanctioned',
    recordedMaxDemandKw: '2',
    demandFloorPercent: '80',
    meterRent: '0',
    includeVat: false,
    billLabel: '',
    justSaved: false,
    savedBills: loadSavedBills(),
    chartTierFilter: 'ALL',
    chartQuery: '',
  };

  let saveFeedbackTimer = null;

  function computeCurrentResult() {
    const category = getCategoryById(state.selectedCategoryId);
    return calculateElectricityBill({
      category,
      inputMode: state.inputMode,
      todMode: state.todMode,
      flatReading: state.flatReading,
      offPeakReading: state.offPeakReading,
      superOffPeakReading: state.superOffPeakReading,
      peakReading: state.peakReading,
      sanctionedLoadKw: state.sanctionedLoadKw,
      demandMode: state.demandMode,
      recordedMaxDemandKw: state.recordedMaxDemandKw,
      demandFloorPercent: state.demandFloorPercent,
      meterRent: state.meterRent,
      includeVat: state.includeVat,
    });
  }

  function updateChrome() {
    const isBn = state.lang === 'bn';

    $('#brand-wordmark').text(isBn ? 'বিদ্যুৎ বিল ক্যালকুলেটর' : 'GridTariff');
    $('#btn-header-print').text(isBn ? 'প্রিন্ট করুন' : 'Print Bill');

    $('[data-nav-tab="calculator"]').text(isBn ? 'বিল ক্যালকুলেটর' : 'Calculator');
    $('[data-nav-tab="chart"]').text(isBn ? 'মূল্যহার চার্ট' : 'Tariff Chart');
    $('[data-nav-tab="history"]').text(
      isBn
        ? `সংরক্ষিত বিল (${formatNumber(state.savedBills.length, 'bn', 0)})`
        : `Bill History (${state.savedBills.length})`
    );

    $('header nav [data-nav-tab]').each(function () {
      const tab = $(this).attr('data-nav-tab');
      const isActive = tab === state.activeTab;
      $(this)
        .toggleClass('border-teal-700 text-slate-900', isActive)
        .toggleClass('border-transparent text-slate-500 hover:text-slate-900', !isActive);
    });

    let title = '';
    if (state.activeTab === 'calculator') {
      title = isBn ? 'খুচরা বিদ্যুৎ বিল হিসাব' : 'Monthly Electricity Bill Calculator';
    } else if (state.activeTab === 'chart') {
      title = isBn
        ? 'বাংলাদেশের বিদ্যুৎ বিতরণ সংস্থা ও খুচরা মূল্যহার তালিকা'
        : 'Bangladesh Power Distributors & Official Tariff Schedule';
    } else {
      title = isBn ? 'সংরক্ষিত মাসিক বিলের ইতিহাস' : 'Saved Monthly Bill History';
    }
    $('#page-title').text(title);
    $('#page-subtitle').text(
      isBn
        ? 'বিতরণ সংস্থা, ভোল্টেজ স্তর ও গ্রাহক শ্রেণী নির্বাচন করে মিটার রিডিং অনুযায়ী সঠিক বিল নির্ণয় করুন'
        : 'Select your BD power distributor, voltage tier & consumer class, then enter meter readings to compute slab/TOD energy and demand charges.'
    );

    $('[data-lang]').each(function () {
      const btnLang = $(this).attr('data-lang');
      const isActive = btnLang === state.lang;
      $(this)
        .toggleClass('bg-white text-slate-900 shadow-sm', isActive)
        .toggleClass('text-slate-600 hover:text-slate-900', !isActive);
    });

    $('#footer-left').text(
      isBn
        ? 'বিইআরসি খুচরা বিদ্যুৎ মূল্যহার (BPDB, BREB, DPDC, DESCO, WZPDCL, NESCO) অনুসারে হিসাবকৃত'
        : 'Calculations based on unified BERC Retail Electricity Tariff (BPDB, BREB, DPDC, DESCO, WZPDCL & NESCO)'
    );
    $('#footer-right').text(
      isBn
        ? 'ফ্রিকোয়েন্সি: ৫০ সাইকেল/সেকেন্ড · মুদ্রা: টাকা (BDT)'
        : 'Frequency: 50 Hz · Currency: BDT (৳)'
    );
  }

  function renderMainContent() {
    updateChrome();
    const $viewport = $('#main-viewport');

    if (state.activeTab === 'calculator') {
      const result = computeCurrentResult();
      $viewport.html(renderCalculatorViewHtml(state, result));
    } else if (state.activeTab === 'chart') {
      $viewport.html(renderTariffChartViewHtml(state));
    } else {
      $viewport.html(renderBillHistoryViewHtml(state));
    }
  }

  function refreshStatementOnly() {
    const result = computeCurrentResult();
    $('#bill-statement-container').html(renderBillStatementHtml(state, result));
  }

  function selectCategory(cat) {
    state.selectedTierId = cat.tierId;
    state.selectedCategoryId = cat.id;
    state.sanctionedLoadKw = String(cat.defaultLoadKw);
    state.recordedMaxDemandKw = String(cat.defaultLoadKw);
    state.demandMode = cat.tierId === 'HT' || cat.tierId === 'EHT' ? 'mdi' : 'sanctioned';
    if (cat.rateType !== 'tod') {
      state.todMode = 'flat';
    }
  }

  function refreshPresetButtonStyles() {
    const currentRentVal = parseFloat(state.meterRent) || 0;
    $('[data-meter-rent-preset]').each(function () {
      const presetAmount = parseFloat($(this).attr('data-meter-rent-preset')) || 0;
      const active = currentRentVal === presetAmount;
      $(this)
        .toggleClass('bg-teal-50 border-teal-700 text-teal-800 font-medium', active)
        .toggleClass('bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100', !active);
    });
  }

  // ==================== Event Handlers (jQuery Delegated) ====================

  $('#brand-wordmark').on('click', function () {
    state.activeTab = 'calculator';
    renderMainContent();
  });

  $(document).on('click', '[data-nav-tab]', function () {
    const tab = $(this).attr('data-nav-tab');
    if (tab === 'calculator' || tab === 'chart' || tab === 'history') {
      state.activeTab = tab;
      renderMainContent();
    }
  });

  $(document).on('click', '#btn-header-print, #btn-print-statement', function () {
    window.print();
  });

  $(document).on('click', '[data-lang]', function () {
    const nextLang = $(this).attr('data-lang');
    if (nextLang === 'en' || nextLang === 'bn') {
      state.lang = nextLang;
      persistLang(nextLang);
      renderMainContent();
    }
  });

  // Power distributor selection (calculator & chart)
  $(document).on('click', '[data-select-distributor]', function () {
    const distId = $(this).attr('data-select-distributor');
    state.selectedDistributorId = getDistributorById(distId).id;
    persistDistributor(state.selectedDistributorId);
    renderMainContent();
  });

  $(document).on('click', '[data-chart-select-distributor]', function () {
    const distId = $(this).attr('data-chart-select-distributor');
    state.selectedDistributorId = getDistributorById(distId).id;
    persistDistributor(state.selectedDistributorId);
    renderMainContent();
  });

  // Voltage tier selection
  $(document).on('click', '[data-select-tier]', function () {
    const tierId = $(this).attr('data-select-tier');
    state.selectedTierId = tierId;
    const cats = getCategoriesByTier(tierId);
    if (cats.length > 0) {
      selectCategory(cats[0]);
      state.todMode = 'flat';
    }
    renderMainContent();
  });

  $(document).on('click', '#btn-toggle-specs', function () {
    state.showTierSpecs = !state.showTierSpecs;
    renderMainContent();
  });

  $(document).on('click', '[data-select-category]', function () {
    const catId = $(this).attr('data-select-category');
    const cat = getCategoryById(catId);
    selectCategory(cat);
    renderMainContent();
  });

  $(document).on('click', '[data-input-mode]', function () {
    const mode = $(this).attr('data-input-mode');
    if (mode === 'readings' || mode === 'direct') {
      state.inputMode = mode;
      renderMainContent();
    }
  });

  $(document).on('click', '[data-tod-mode]', function () {
    const mode = $(this).attr('data-tod-mode');
    if (mode === 'flat' || mode === 'smart_tod') {
      state.todMode = mode;
      renderMainContent();
    }
  });

  $(document).on('input', '[data-meter-key]', function () {
    const key = $(this).attr('data-meter-key');
    const field = $(this).attr('data-meter-field');
    const val = $(this).val();

    const pairMap = {
      flat: state.flatReading,
      offPeak: state.offPeakReading,
      superOffPeak: state.superOffPeakReading,
      peak: state.peakReading,
    };

    const pair = pairMap[key];
    if (!pair) return;
    pair[field] = String(val);

    const diffText = getPairDiffText(pair, state.inputMode, state.lang);
    const $diffBadge = $(`[data-diff-for="${key}"]`);
    if (diffText) {
      $diffBadge.text(diffText).removeClass('hidden');
    } else {
      $diffBadge.text('').addClass('hidden');
    }

    refreshStatementOnly();
  });

  $(document).on('input', '#sanctioned-load', function () {
    state.sanctionedLoadKw = String($(this).val());
    const loadNum = parseFloat(state.sanctionedLoadKw) || 0;
    const isBn = state.lang === 'bn';
    const activeTier = getTierById(state.selectedTierId);
    const activeCategory = getCategoryById(state.selectedCategoryId);

    const $mw = $('#load-mw-helper');
    if (loadNum >= 1000) {
      $mw
        .text(`= ${formatNumber(loadNum / 1000, state.lang, 2)} ${isBn ? 'মে.ও.' : 'MW'}`)
        .removeClass('hidden');
    } else {
      $mw.addClass('hidden');
    }

    const loadOutOfRange =
      (activeCategory.minLoadKw !== undefined &&
        loadNum > 0 &&
        activeTier.id !== 'LT' &&
        loadNum <= activeCategory.minLoadKw) ||
      (activeCategory.maxLoadKw !== undefined && loadNum > activeCategory.maxLoadKw);

    const $warn = $('#load-range-warning');
    if (loadOutOfRange) {
      $warn.removeClass('hidden');
    } else {
      $warn.addClass('hidden');
    }

    refreshStatementOnly();
  });

  $(document).on('click', '[data-demand-mode]', function () {
    const mode = $(this).attr('data-demand-mode');
    if (mode === 'sanctioned' || mode === 'mdi') {
      state.demandMode = mode;
      if (mode === 'mdi' && (!state.recordedMaxDemandKw || state.recordedMaxDemandKw === '0')) {
        state.recordedMaxDemandKw = state.sanctionedLoadKw || '0';
      }
      renderMainContent();
    }
  });

  $(document).on('click', '[data-demand-floor]', function () {
    const pct = String($(this).attr('data-demand-floor') || '80');
    state.demandFloorPercent = pct;
    renderMainContent();
  });

  $(document).on('input', '#recorded-md-kw', function () {
    state.recordedMaxDemandKw = String($(this).val());
    refreshStatementOnly();
  });

  $(document).on('input', '#meter-rent', function () {
    state.meterRent = String($(this).val());
    refreshPresetButtonStyles();
    refreshStatementOnly();
  });

  $(document).on('click', '[data-meter-rent-preset]', function () {
    const val = String($(this).attr('data-meter-rent-preset') || '0');
    state.meterRent = val;
    $('#meter-rent').val(val);
    refreshPresetButtonStyles();
    refreshStatementOnly();
  });

  $(document).on('change', '#include-vat-checkbox', function () {
    state.includeVat = $(this).is(':checked');
    refreshStatementOnly();
  });

  $(document).on('input', '#bill-period-label', function () {
    state.billLabel = String($(this).val());
  });

  $(document).on('click', '#btn-reset-calculator', function () {
    const activeCategory = getCategoryById(state.selectedCategoryId);
    state.flatReading = { previous: '', current: '', directUnits: '' };
    state.offPeakReading = { previous: '', current: '', directUnits: '' };
    state.superOffPeakReading = { previous: '', current: '', directUnits: '' };
    state.peakReading = { previous: '', current: '', directUnits: '' };
    state.sanctionedLoadKw = String(activeCategory.defaultLoadKw);
    state.recordedMaxDemandKw = String(activeCategory.defaultLoadKw);
    state.demandMode = activeCategory.tierId === 'HT' || activeCategory.tierId === 'EHT' ? 'mdi' : 'sanctioned';
    state.demandFloorPercent = '80';
    state.meterRent = '0';
    state.includeVat = false;
    state.billLabel = '';
    renderMainContent();
  });

  $(document).on('click', '#btn-save-bill', function () {
    const result = computeCurrentResult();
    if (!result.isValid) return;

    const isBn = state.lang === 'bn';
    const activeDistributor = getDistributorById(state.selectedDistributorId);
    const activeTier = getTierById(state.selectedTierId);
    const activeCategory = getCategoryById(state.selectedCategoryId);

    const defaultLabel = isBn
      ? `${activeDistributor.codeBn} · ${activeCategory.codeBn} — ${new Date().toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' })}`
      : `${activeDistributor.codeEn} · ${activeCategory.codeEn} — ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;

    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      label: state.billLabel.trim() || defaultLabel,
      distributorId: activeDistributor.id,
      distributorCodeEn: activeDistributor.codeEn,
      distributorCodeBn: activeDistributor.codeBn,
      tierId: activeTier.id,
      categoryId: activeCategory.id,
      categoryCodeEn: activeCategory.codeEn,
      categoryCodeBn: activeCategory.codeBn,
      categoryNameEn: activeCategory.nameEn,
      categoryNameBn: activeCategory.nameBn,
      totalUnits: result.totalUnits,
      sanctionedLoadKw: Math.max(0, parseFloat(state.sanctionedLoadKw) || 0),
      energyCharge: result.energyCharge,
      demandCharge: result.demandCharge,
      vatAmount: result.vatAmount,
      meterRentAmount: result.meterRentAmount,
      grandTotal: result.grandTotal,
    };

    state.savedBills = [record, ...state.savedBills];
    persistBills(state.savedBills);
    state.justSaved = true;

    updateChrome();
    refreshStatementOnly();

    if (saveFeedbackTimer) clearTimeout(saveFeedbackTimer);
    saveFeedbackTimer = setTimeout(() => {
      state.justSaved = false;
      if (state.activeTab === 'calculator') {
        refreshStatementOnly();
      }
    }, 1800);
  });

  $(document).on('input', '#tariff-search-input', function () {
    state.chartQuery = String($(this).val());
    $('#tariff-tables-container').html(renderTariffTablesHtml(state));
  });

  $(document).on('click', '[data-chart-tier]', function () {
    state.chartTierFilter = $(this).attr('data-chart-tier');
    renderMainContent();
  });

  $(document).on('click', '[data-chart-select-category]', function () {
    const catId = $(this).attr('data-chart-select-category');
    const cat = getCategoryById(catId);
    selectCategory(cat);
    state.activeTab = 'calculator';
    renderMainContent();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  $(document).on('click', '[data-history-load]', function () {
    const catId = $(this).attr('data-history-load');
    const distId = $(this).attr('data-history-dist');
    if (distId) {
      state.selectedDistributorId = getDistributorById(distId).id;
      persistDistributor(state.selectedDistributorId);
    }
    const cat = CONSUMER_CATEGORIES.find((c) => c.id === catId);
    if (cat) {
      selectCategory(cat);
      state.activeTab = 'calculator';
      renderMainContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  $(document).on('click', '[data-history-delete]', function () {
    const id = $(this).attr('data-history-delete');
    state.savedBills = state.savedBills.filter((item) => item.id !== id);
    persistBills(state.savedBills);
    renderMainContent();
  });

  $(document).on('click', '#btn-clear-history', function () {
    state.savedBills = [];
    persistBills(state.savedBills);
    renderMainContent();
  });

  $(document).on('click', '#btn-export-csv', function () {
    if (state.savedBills.length === 0) return;
    const headers = [
      'Date',
      'Label',
      'Distributor',
      'Category',
      'Units (kWh)',
      'Load (kW)',
      'Energy Charge (BDT)',
      'Demand Charge (BDT)',
      'Meter Rent (BDT)',
      'VAT (BDT)',
      'Total Payable (BDT)',
    ];
    const rows = state.savedBills.map((r) => [
      new Date(r.createdAt).toLocaleDateString('en-CA'),
      `"${String(r.label).replace(/"/g, '""')}"`,
      r.distributorCodeEn || '',
      r.categoryCodeEn,
      r.totalUnits,
      r.sanctionedLoadKw,
      r.energyCharge.toFixed(2),
      r.demandCharge.toFixed(2),
      r.meterRentAmount.toFixed(2),
      r.vatAmount.toFixed(2),
      r.grandTotal.toFixed(2),
    ]);
    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'electricity-bill-history.csv';
    link.click();
    URL.revokeObjectURL(url);
  });

  renderMainContent();
});
