import {
  DEFAULT_SITE_CONFIG,
  addAuditLog,
  addDistributor,
  addNewCategory,
  clearLogs,
  deleteBillRecord,
  deleteUser,
  exportDatabaseJson,
  exportSqliteBinary,
  getAllBills,
  getCategories,
  getCurrentUser,
  getDistributors,
  getLogs,
  getNowDateTimeLocal,
  getPreviousMonthBill,
  getSiteConfig,
  getUserBills,
  getUsers,
  initDatabase,
  loginUser,
  logoutUser,
  normalizeDateTimeLocal,
  registerUser,
  resetSiteConfig,
  resetTariffsToDefault,
  saveUserBill,
  toggleBanUser,
  updateCategoryRates,
  updateSiteConfig,
  updateUserProfile,
} from './js/db.js';
import {
  calculateElectricityBill,
  formatBillDateTime,
  formatBillForEmail,
  formatNumber,
} from './js/calculator.js';
import {
  getPairDiffText,
  renderBillStatementHtml,
  renderCalculatorViewHtml,
  renderEmailModalHtml,
  renderTariffChartViewHtml,
  renderTariffTablesHtml,
} from './js/renderers.js';
import {
  renderAdminPanelHtml,
  renderLoginViewHtml,
  renderProfileViewHtml,
  renderSettingsViewHtml,
} from './js/accountRenderers.js';
import { initModernPickers } from './js/pickers.js';

const $ = window.jQuery;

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

$(async function () {
  await initDatabase();

  const currentMonth = getNowDateTimeLocal();

  const state = {
    lang: loadLang(),
    activeTab: 'calculator',
    selectedDistributorId: loadDistributor(),
    selectedTierId: 'LT',
    selectedCategoryId: 'LT-A',
    showTierSpecs: true,
    inputMode: 'readings',
    todMode: 'flat',
    billMonth: currentMonth,
    flatReading: { previous: '12450', current: '12695', directUnits: '245' },
    offPeakReading: { previous: '4200', current: '4850', directUnits: '650' },
    superOffPeakReading: { previous: '1100', current: '1320', directUnits: '220' },
    peakReading: { previous: '2150', current: '2400', directUnits: '250' },
    sanctionedLoadKw: '4',
    demandMode: 'sanctioned',
    recordedMaxDemandKw: '4',
    demandFloorPercent: '80',
    meterRent: '0',
    includeVat: true,
    autoPrevMonth: '',
    billLabel: '',
    justSaved: false,
    chartTierFilter: 'ALL',
    chartQuery: '',
    // Auth & SaaS state
    authMode: 'login',
    authError: '',
    loginEmail: '',
    regTierId: 'LT',
    settingsTierId: '',
    settingsSaved: false,
    // Admin state
    adminTab: 'users',
    adminUserQuery: '',
    adminLogQuery: '',
    adminLogDate: '',
    adminEditUserId: null,
    adminSelectedUserId: null,
    adminEditCategoryId: null,
    adminDesignSaved: false,
    // Email modal state
    emailDraft: null,
  };

  let saveFeedbackTimer = null;
  let calcLogTimer = null;

  function getContext() {
    return {
      distributors: getDistributors(),
      categories: getCategories(),
      siteConfig: getSiteConfig(),
      currentUser: getCurrentUser(),
    };
  }

  function findCategory(categories, id) {
    return categories.find((c) => c.id === id) || categories[0];
  }

  function findDistributor(distributors, id) {
    return distributors.find((d) => d.id === id) || distributors[0];
  }

  function autoFillPreviousMonthReading(user, targetMonthYm, { clearCurrent = false, clearIfMissing = false } = {}) {
    if (!user) {
      state.autoPrevMonth = '';
      return false;
    }
    const prevBill = getPreviousMonthBill(user.id, targetMonthYm);
    if (prevBill && prevBill.currentReading !== undefined && String(prevBill.currentReading).trim() !== '') {
      state.flatReading.previous = String(prevBill.currentReading).trim();
      if (clearCurrent) {
        state.flatReading.current = '';
        state.flatReading.directUnits = '';
      }
      state.autoPrevMonth = normalizeDateTimeLocal(prevBill.billMonth);
      return true;
    }
    if (clearIfMissing || state.autoPrevMonth) {
      state.flatReading.previous = '';
    }
    state.autoPrevMonth = '';
    return false;
  }

  function updateAutoPrevHintUi() {
    const $hint = $('#auto-prev-hint');
    if (!$hint.length) return;
    if (state.autoPrevMonth) {
      const isBn = state.lang === 'bn';
      const label = isBn
        ? `${formatBillDateTime(state.autoPrevMonth, 'bn')}-এর শেষ রিডিং থেকে স্বয়ংক্রিয়ভাবে বসানো হয়েছে`
        : `Auto-filled from ${formatBillDateTime(state.autoPrevMonth, 'en')} closing reading`;
      $hint.text(label).removeClass('hidden');
    } else {
      $hint.text('').addClass('hidden');
    }
  }

  function applyUserDefaultsToState(user, { keepUserMonth = false } = {}) {
    if (!user) return;
    const categories = getCategories();
    const distributors = getDistributors();
    const dist = findDistributor(distributors, user.distributorId);
    const cat = findCategory(categories, user.categoryId);

    state.selectedDistributorId = dist.id;
    state.selectedTierId = cat.tierId || user.tierId || 'LT';
    state.selectedCategoryId = cat.id;
    state.sanctionedLoadKw = String(user.sanctionedLoadKw || cat.defaultLoadKw || '4');
    state.recordedMaxDemandKw = String(user.recordedMaxDemandKw || user.sanctionedLoadKw || '4');
    state.demandMode = user.demandMode === 'mdi' ? 'mdi' : 'sanctioned';
    state.demandFloorPercent = String(user.demandFloorPercent || '80');
    state.meterRent = String(user.meterRent ?? '0');
    state.includeVat = true;
    state.billMonth = keepUserMonth
      ? normalizeDateTimeLocal(user.billMonth || currentMonth)
      : currentMonth;
    state.settingsTierId = state.selectedTierId;
    if (cat.rateType !== 'tod') {
      state.todMode = 'flat';
    }
    autoFillPreviousMonthReading(user, state.billMonth, { clearCurrent: true });
  }

  function applySiteDesign(siteConfig) {
    const root = document.documentElement;
    const fontStackMap = {
      'Plus Jakarta Sans': '"Plus Jakarta Sans", "Hind Siliguri", ui-sans-serif, system-ui, sans-serif',
      Inter: '"Inter", "Hind Siliguri", ui-sans-serif, system-ui, sans-serif',
      'Hind Siliguri': '"Hind Siliguri", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
      'system-ui': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      Georgia: 'Georgia, Cambria, "Times New Roman", serif',
      'JetBrains Mono': '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    };
    const chosenFont = fontStackMap[siteConfig.fontFamily] || fontStackMap['Plus Jakarta Sans'];

    root.style.setProperty('--brand-accent', siteConfig.accentColor || '#0f766e');
    root.style.setProperty('--site-bg', siteConfig.bgColor || '#f8fafc');
    root.style.setProperty('--site-surface', siteConfig.surfaceColor || '#ffffff');
    root.style.setProperty('--site-border', siteConfig.borderColor || '#e2e8f0');
    root.style.setProperty('--site-text', siteConfig.fontColor || '#0f172a');
    root.style.setProperty('--site-font', chosenFont);
    root.style.setProperty('--site-font-size', `${Number(siteConfig.fontSize) || 16}px`);
    root.style.setProperty('--card-radius', siteConfig.cardRadius || '12px');
  }

  function computeCurrentResult() {
    const { categories, siteConfig } = getContext();
    const category = findCategory(categories, state.selectedCategoryId);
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
      vatPercent: siteConfig.vatPercent ?? 5,
    });
  }

  function scheduleCalcLog() {
    if (calcLogTimer) clearTimeout(calcLogTimer);
    calcLogTimer = setTimeout(() => {
      const result = computeCurrentResult();
      if (!result.isValid || result.totalUnits <= 0) return;
      const { distributors, categories } = getContext();
      const dist = findDistributor(distributors, state.selectedDistributorId);
      const cat = findCategory(categories, state.selectedCategoryId);
      addAuditLog(
        'BILL_CALCULATED',
        `Calculated ${dist.codeEn} · ${cat.codeEn} (${state.billMonth}): ${result.totalUnits} kWh, Load ${result.sanctionedLoadKw} kW, Total ৳${result.grandTotal.toFixed(2)}.`
      );
    }, 1200);
  }

  function updateChrome() {
    const { siteConfig, currentUser } = getContext();
    const isBn = state.lang === 'bn';

    applySiteDesign(siteConfig);

    $('#brand-wordmark').text(isBn ? siteConfig.brandNameBn : siteConfig.brandNameEn);

    const navItems = [
      { id: 'calculator', label: isBn ? 'বিল ক্যালকুলেটর' : 'Calculator' },
      { id: 'chart', label: isBn ? 'মূল্যহার চার্ট' : 'Tariff Chart' },
    ];
    if (currentUser) {
      navItems.push({ id: 'profile', label: isBn ? 'প্রোফাইল ও বিল' : 'Profile' });
      navItems.push({ id: 'settings', label: isBn ? 'সেটিংস' : 'Settings' });
      if (currentUser.role === 'admin') {
        navItems.push({ id: 'admin', label: isBn ? 'অ্যাডমিন প্যানেল' : 'Admin Panel' });
      }
    }

    const navHtml = navItems
      .map((item) => {
        const isActive = item.id === state.activeTab;
        return `<button
          type="button"
          data-nav-tab="${item.id}"
          class="py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            isActive
              ? 'border-teal-700 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }"
          ${isActive ? 'style="border-color: var(--brand-accent, #0f766e)"' : ''}
        >${item.label}</button>`;
      })
      .join('');
    $('#header-nav').html(navHtml);

    $('#btn-header-auth').text(
      currentUser
        ? isBn
          ? 'সাইন আউট'
          : 'Sign Out'
        : isBn
          ? 'সাইন ইন'
          : 'Sign In'
    );

    let title = isBn ? siteConfig.heroTitleBn : siteConfig.heroTitleEn;
    let subtitle = isBn ? siteConfig.heroSubtitleBn : siteConfig.heroSubtitleEn;

    if (state.activeTab === 'chart') {
      title = isBn
        ? 'বাংলাদেশের বিদ্যুৎ বিতরণ সংস্থা ও খুচরা মূল্যহার তালিকা'
        : 'Bangladesh Power Distributors & Official Tariff Schedule';
    } else if (state.activeTab === 'login') {
      title = isBn ? 'অ্যাকাউন্ট লগইন ও নিবন্ধন' : 'Subscriber Account Access';
      subtitle = isBn
        ? 'মিটার তথ্য সংরক্ষণ করে স্বয়ংক্রিয় মাসিক বিল হিসাব ও সংরক্ষণ করুন'
        : 'Sign in or create an account to auto-calculate monthly bills and maintain your bill archive';
    } else if (state.activeTab === 'profile') {
      title = isBn ? 'গ্রাহক প্রোফাইল ও মাসিক বিলের ইতিহাস' : 'Subscriber Profile & Bill History';
      subtitle = isBn
        ? 'আপনার সংরক্ষিত মিটার প্রোফাইল এবং মাসভিত্তিক বিদ্যুৎ বিলের সম্পূর্ণ হিসাব'
        : 'Manage your meter connection details, review saved monthly bills, print or email statements';
    } else if (state.activeTab === 'settings') {
      title = isBn ? 'মিটার ও অ্যাকাউন্ট সেটিংস' : 'Meter & Account Settings';
      subtitle = isBn
        ? 'আপনার সংযোগের তথ্য হালনাগাদ করুন — ক্যালকুলেটরে স্বয়ংক্রিয়ভাবে প্রযোজ্য হবে'
        : 'Update your default distributor, voltage tier, consumer class, meter number, and sanctioned load';
    } else if (state.activeTab === 'admin') {
      title = isBn ? 'মাস্টার অ্যাডমিন কন্ট্রোল প্যানেল' : 'Master Admin Panel';
      subtitle = isBn
        ? 'গ্রাহক পরিচালনা, মূল্যহার পরিবর্তন, নতুন সংস্থা যোগ, অডিট লগ এবং সাইট ডিজাইন এডিটর'
        : 'Full system governance: edit tariffs, add distributors, manage users, inspect audit logs, and customize site design';
    }

    $('#page-title').text(title);
    $('#page-subtitle').text(subtitle);

    $('[data-lang]').each(function () {
      const btnLang = $(this).attr('data-lang');
      const isActive = btnLang === state.lang;
      $(this)
        .toggleClass('bg-white text-slate-900 shadow-sm', isActive)
        .toggleClass('text-slate-600 hover:text-slate-900', !isActive);
    });

    $('#footer-left').text(isBn ? siteConfig.footerLeftBn : siteConfig.footerLeftEn);
    $('#footer-right').text(
      isBn
        ? 'ফ্রিকোয়েন্সি: ৫০ সাইকেল/সেকেন্ড · মুদ্রা: টাকা (BDT)'
        : 'Frequency: 50 Hz · Currency: BDT (৳)'
    );
  }

  function renderEmailModal() {
    $('#email-modal-container').html(renderEmailModalHtml(state, state.emailDraft));
  }

  function renderMainContent() {
    updateChrome();
    const ctx = getContext();
    const $viewport = $('#main-viewport');

    if ((state.activeTab === 'profile' || state.activeTab === 'settings') && !ctx.currentUser) {
      state.activeTab = 'login';
      updateChrome();
    }
    if (state.activeTab === 'admin' && (!ctx.currentUser || ctx.currentUser.role !== 'admin')) {
      state.activeTab = ctx.currentUser ? 'profile' : 'login';
      updateChrome();
    }

    if (state.activeTab === 'calculator') {
      const result = computeCurrentResult();
      $viewport.html(renderCalculatorViewHtml(state, result, ctx));
    } else if (state.activeTab === 'chart') {
      $viewport.html(renderTariffChartViewHtml(state, ctx));
    } else if (state.activeTab === 'login') {
      $viewport.html(renderLoginViewHtml(state, ctx.distributors, ctx.categories));
    } else if (state.activeTab === 'profile' && ctx.currentUser) {
      const userBills = getUserBills(ctx.currentUser.id);
      $viewport.html(
        renderProfileViewHtml(state, ctx.currentUser, userBills, ctx.distributors, ctx.categories)
      );
    } else if (state.activeTab === 'settings' && ctx.currentUser) {
      $viewport.html(
        renderSettingsViewHtml(state, ctx.currentUser, ctx.distributors, ctx.categories)
      );
    } else if (state.activeTab === 'admin' && ctx.currentUser?.role === 'admin') {
      $viewport.html(
        renderAdminPanelHtml(state, {
          users: getUsers(),
          bills: getAllBills(),
          distributors: ctx.distributors,
          categories: ctx.categories,
          logs: getLogs(),
          siteConfig: ctx.siteConfig,
        })
      );
    }
  }

  function refreshStatementOnly() {
    const ctx = getContext();
    const result = computeCurrentResult();
    $('#bill-statement-container').html(renderBillStatementHtml(state, result, ctx));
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

  // ==================== Navigation & Header ====================

  $('#brand-wordmark').on('click', function () {
    state.activeTab = 'calculator';
    renderMainContent();
  });

  $(document).on('click', '[data-nav-tab]', function () {
    const tab = $(this).attr('data-nav-tab');
    const valid = ['calculator', 'chart', 'login', 'profile', 'settings', 'admin'];
    if (valid.includes(tab)) {
      state.activeTab = tab;
      state.authError = '';
      state.settingsSaved = false;
      state.adminDesignSaved = false;
      renderMainContent();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  $('#btn-header-auth').on('click', function () {
    const user = getCurrentUser();
    if (user) {
      logoutUser();
      state.activeTab = 'calculator';
      state.sanctionedLoadKw = '4';
      state.recordedMaxDemandKw = '4';
      state.selectedTierId = 'LT';
      state.selectedCategoryId = 'LT-A';
      state.billMonth = currentMonth;
      state.autoPrevMonth = '';
      renderMainContent();
    } else {
      state.activeTab = 'login';
      state.authError = '';
      renderMainContent();
    }
  });

  $(document).on('click', '[data-lang]', function () {
    const nextLang = $(this).attr('data-lang');
    if (nextLang === 'en' || nextLang === 'bn') {
      state.lang = nextLang;
      persistLang(nextLang);
      renderMainContent();
      if (state.emailDraft) renderEmailModal();
    }
  });

  // ==================== Auth Handlers ====================

  $(document).on('click', '[data-auth-mode]', function () {
    const mode = $(this).attr('data-auth-mode');
    if (mode === 'login' || mode === 'register') {
      state.authMode = mode;
      state.authError = '';
      renderMainContent();
    }
  });

  $(document).on('change', '#reg-tier', function () {
    state.regTierId = String($(this).val() || 'LT');
    const cats = getCategories().filter((c) => c.tierId === state.regTierId);
    const optionsHtml = cats
      .map(
        (c) =>
          `<option value="${c.id}">${state.lang === 'bn' ? `${c.codeBn}: ${c.nameBn}` : `${c.codeEn}: ${c.nameEn}`}</option>`
      )
      .join('');
    $('#reg-category').html(optionsHtml);
  });

  $(document).on('submit', '#form-login', function (e) {
    e.preventDefault();
    const email = $('#login-email').val();
    const password = $('#login-password').val();
    state.loginEmail = String(email || '');
    const res = loginUser(email, password);
    if (!res.ok) {
      const isBn = state.lang === 'bn';
      state.authError =
        res.errorCode === 'USER_BANNED'
          ? isBn
            ? 'এই অ্যাকাউন্টটি অ্যাডমিন কর্তৃক নিষিদ্ধ (Banned) করা হয়েছে।'
            : 'This account has been banned by the Master Admin.'
          : isBn
            ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।'
            : 'Invalid email or password.';
      renderMainContent();
      return;
    }
    state.authError = '';
    applyUserDefaultsToState(res.user);
    state.activeTab = res.user.role === 'admin' ? 'admin' : 'calculator';
    renderMainContent();
  });

  $(document).on('click', '[data-demo-login]', function () {
    const type = $(this).attr('data-demo-login');
    const creds =
      type === 'admin'
        ? { email: 'admin@gridtariff.local', pass: 'Admin@1234' }
        : { email: 'user@gridtariff.local', pass: 'User@1234' };
    const res = loginUser(creds.email, creds.pass);
    if (res.ok) {
      state.authError = '';
      applyUserDefaultsToState(res.user);
      state.activeTab = res.user.role === 'admin' ? 'admin' : 'calculator';
      renderMainContent();
    }
  });

  $(document).on('submit', '#form-register', function (e) {
    e.preventDefault();
    const isBn = state.lang === 'bn';
    const res = registerUser({
      name: $('#reg-name').val(),
      email: $('#reg-email').val(),
      password: $('#reg-password').val(),
    });

    if (!res.ok) {
      state.authError =
        res.errorCode === 'EMAIL_EXISTS'
          ? isBn
            ? 'এই ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট রয়েছে।'
            : 'An account with this email already exists.'
          : isBn
            ? 'অনুগ্রহ করে সকল আবশ্যকীয় তথ্য দিন।'
            : 'Please complete all required fields.';
      renderMainContent();
      return;
    }

    state.authError = '';
    applyUserDefaultsToState(res.user);
    state.activeTab = 'calculator';
    renderMainContent();
  });

  // ==================== Settings Handlers ====================

  $(document).on('change', '#set-tier', function () {
    state.settingsTierId = String($(this).val() || 'LT');
    const cats = getCategories().filter((c) => c.tierId === state.settingsTierId);
    const optionsHtml = cats
      .map(
        (c) =>
          `<option value="${c.id}">${state.lang === 'bn' ? `${c.codeBn}: ${c.nameBn}` : `${c.codeEn}: ${c.nameEn}`}</option>`
      )
      .join('');
    $('#set-category').html(optionsHtml);
  });

  $(document).on('submit', '#form-user-settings', function (e) {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user) return;
    const updated = updateUserProfile(
      user.id,
      {
        name: $('#set-name').val(),
        clientId: $('#set-client-id').val(),
        meterNo: $('#set-meter-no').val(),
        billMonth: $('#set-bill-month').val(),
        distributorId: $('#set-distributor').val(),
        tierId: $('#set-tier').val(),
        categoryId: $('#set-category').val(),
        sanctionedLoadKw: $('#set-load').val() || '4',
        meterRent: $('#set-meter-rent').val() || '0',
        demandMode: $('#set-demand-mode').val(),
        includeVat: true,
        newPassword: $('#set-new-password').val(),
      },
      user
    );
    if (updated) {
      applyUserDefaultsToState(updated, { keepUserMonth: true });
      state.settingsSaved = true;
      renderMainContent();
    }
  });

  // ==================== Calculator Handlers ====================

  $(document).on('click', '#btn-print-statement', function () {
    const result = computeCurrentResult();
    addAuditLog(
      'BILL_PRINTED',
      `Opened print statement (${state.billMonth}) — ${result.totalUnits} kWh, Total ৳${result.grandTotal.toFixed(2)}.`
    );
    window.print();
  });

  $(document).on('click', '[data-select-distributor]', function () {
    const distId = $(this).attr('data-select-distributor');
    const distributors = getDistributors();
    state.selectedDistributorId = findDistributor(distributors, distId).id;
    persistDistributor(state.selectedDistributorId);
    renderMainContent();
    scheduleCalcLog();
  });

  $(document).on('click', '[data-chart-select-distributor]', function () {
    const distId = $(this).attr('data-chart-select-distributor');
    const distributors = getDistributors();
    state.selectedDistributorId = findDistributor(distributors, distId).id;
    persistDistributor(state.selectedDistributorId);
    renderMainContent();
  });

  $(document).on('click', '[data-select-tier]', function () {
    const tierId = $(this).attr('data-select-tier');
    state.selectedTierId = tierId;
    const cats = getCategories().filter((c) => c.tierId === tierId);
    if (cats.length > 0) {
      selectCategory(cats[0]);
      state.todMode = 'flat';
    }
    renderMainContent();
    scheduleCalcLog();
  });

  $(document).on('click', '#btn-toggle-specs', function () {
    state.showTierSpecs = !state.showTierSpecs;
    renderMainContent();
  });

  $(document).on('click', '[data-select-category]', function () {
    const catId = $(this).attr('data-select-category');
    const cat = findCategory(getCategories(), catId);
    selectCategory(cat);
    renderMainContent();
    scheduleCalcLog();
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
      scheduleCalcLog();
    }
  });

  $(document).on('change input', '#calc-bill-month', function () {
    const raw = String($(this).val() || '').trim();
    if (!raw && $(this).is(':focus')) return;
    const nextMonth = normalizeDateTimeLocal(raw || currentMonth);
    const changed = nextMonth !== state.billMonth;
    state.billMonth = nextMonth;
    if (changed) {
      const currentUser = getCurrentUser();
      if (currentUser) {
        autoFillPreviousMonthReading(currentUser, state.billMonth, {
          clearCurrent: false,
          clearIfMissing: Boolean(state.autoPrevMonth),
        });
        const $prevInput = $('#main-prev');
        if ($prevInput.length) {
          $prevInput.val(state.flatReading.previous);
        }
        const diffText = getPairDiffText(state.flatReading, state.inputMode, state.lang);
        const $diffBadge = $('[data-diff-for="flat"]');
        if (diffText) {
          $diffBadge.text(diffText).removeClass('hidden');
        } else {
          $diffBadge.text('').addClass('hidden');
        }
        updateAutoPrevHintUi();
      }
    }
    refreshStatementOnly();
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

    if (key === 'flat' && field === 'previous' && state.autoPrevMonth) {
      state.autoPrevMonth = '';
      updateAutoPrevHintUi();
    }

    const diffText = getPairDiffText(pair, state.inputMode, state.lang);
    const $diffBadge = $(`[data-diff-for="${key}"]`);
    if (diffText) {
      $diffBadge.text(diffText).removeClass('hidden');
    } else {
      $diffBadge.text('').addClass('hidden');
    }

    refreshStatementOnly();
    scheduleCalcLog();
  });

  $(document).on('input', '#sanctioned-load', function () {
    state.sanctionedLoadKw = String($(this).val());
    const loadNum = parseFloat(state.sanctionedLoadKw) || 0;
    const isBn = state.lang === 'bn';
    const activeCategory = findCategory(getCategories(), state.selectedCategoryId);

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
        state.selectedTierId !== 'LT' &&
        loadNum <= activeCategory.minLoadKw) ||
      (activeCategory.maxLoadKw !== undefined && loadNum > activeCategory.maxLoadKw);

    const $warn = $('#load-range-warning');
    if (loadOutOfRange) {
      $warn.removeClass('hidden');
    } else {
      $warn.addClass('hidden');
    }

    refreshStatementOnly();
    scheduleCalcLog();
  });

  $(document).on('click', '[data-demand-mode]', function () {
    const mode = $(this).attr('data-demand-mode');
    if (mode === 'sanctioned' || mode === 'mdi') {
      state.demandMode = mode;
      if (mode === 'mdi' && (!state.recordedMaxDemandKw || state.recordedMaxDemandKw === '0')) {
        state.recordedMaxDemandKw = state.sanctionedLoadKw || '0';
      }
      renderMainContent();
      scheduleCalcLog();
    }
  });

  $(document).on('click', '[data-demand-floor]', function () {
    const pct = String($(this).attr('data-demand-floor') || '80');
    state.demandFloorPercent = pct;
    renderMainContent();
    scheduleCalcLog();
  });

  $(document).on('input', '#recorded-md-kw', function () {
    state.recordedMaxDemandKw = String($(this).val());
    refreshStatementOnly();
    scheduleCalcLog();
  });

  $(document).on('input', '#meter-rent', function () {
    state.meterRent = String($(this).val());
    refreshPresetButtonStyles();
    refreshStatementOnly();
    scheduleCalcLog();
  });

  $(document).on('click', '[data-meter-rent-preset]', function () {
    const val = String($(this).attr('data-meter-rent-preset') || '0');
    state.meterRent = val;
    $('#meter-rent').val(val);
    refreshPresetButtonStyles();
    refreshStatementOnly();
    scheduleCalcLog();
  });

  $(document).on('input', '#bill-period-label', function () {
    state.billLabel = String($(this).val());
  });

  $(document).on('click', '#btn-reset-calculator', function () {
    const currentUser = getCurrentUser();
    const activeCategory = findCategory(getCategories(), state.selectedCategoryId);
    state.flatReading = { previous: '', current: '', directUnits: '' };
    state.offPeakReading = { previous: '', current: '', directUnits: '' };
    state.superOffPeakReading = { previous: '', current: '', directUnits: '' };
    state.peakReading = { previous: '', current: '', directUnits: '' };
    if (currentUser) {
      applyUserDefaultsToState(currentUser);
    } else {
      state.sanctionedLoadKw = String(activeCategory.defaultLoadKw || 4);
      state.recordedMaxDemandKw = String(activeCategory.defaultLoadKw || 4);
      state.demandMode =
        activeCategory.tierId === 'HT' || activeCategory.tierId === 'EHT' ? 'mdi' : 'sanctioned';
      state.demandFloorPercent = '80';
      state.meterRent = '0';
      state.includeVat = true;
    }
    state.billLabel = '';
    renderMainContent();
  });

  $(document).on('click', '#btn-save-bill', function () {
    const user = getCurrentUser();
    if (!user) {
      state.activeTab = 'login';
      renderMainContent();
      return;
    }

    const result = computeCurrentResult();
    if (!result.isValid) return;

    const { distributors, categories, siteConfig } = getContext();
    const activeDistributor = findDistributor(distributors, state.selectedDistributorId);
    const activeCategory = findCategory(categories, state.selectedCategoryId);
    const isBn = state.lang === 'bn';

    const defaultLabel = isBn
      ? `${activeDistributor.codeBn} · ${activeCategory.codeBn} (${state.billMonth})`
      : `${activeDistributor.codeEn} · ${activeCategory.codeEn} (${state.billMonth})`;

    const prevRead =
      state.inputMode === 'readings' && activeCategory.rateType !== 'tod'
        ? state.flatReading.previous
        : '';
    const currRead =
      state.inputMode === 'readings' && activeCategory.rateType !== 'tod'
        ? state.flatReading.current
        : '';

    const record = {
      id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      clientId: user.clientId || '',
      meterNo: user.meterNo || '',
      billMonth: state.billMonth || currentMonth,
      createdAt: new Date().toISOString(),
      label: state.billLabel.trim() || defaultLabel,
      distributorId: activeDistributor.id,
      distributorCodeEn: activeDistributor.codeEn,
      distributorCodeBn: activeDistributor.codeBn,
      tierId: state.selectedTierId,
      categoryId: activeCategory.id,
      categoryCodeEn: activeCategory.codeEn,
      categoryCodeBn: activeCategory.codeBn,
      categoryNameEn: activeCategory.nameEn,
      categoryNameBn: activeCategory.nameBn,
      previousReading: prevRead,
      currentReading: currRead,
      totalUnits: result.totalUnits,
      sanctionedLoadKw: result.sanctionedLoadKw,
      energyCharge: result.energyCharge,
      demandCharge: result.demandCharge,
      vatAmount: result.vatAmount,
      vatPercent: siteConfig.vatPercent ?? 5,
      meterRentAmount: result.meterRentAmount,
      grandTotal: result.grandTotal,
      breakdown: result.breakdown,
      baseDemandKw: result.baseDemandKw,
      baseDemandCharge: result.baseDemandCharge,
      excessDemandKw: result.excessDemandKw,
      excessDemandCharge: result.excessDemandCharge,
    };

    saveUserBill(record);
    state.justSaved = true;
    refreshStatementOnly();

    if (saveFeedbackTimer) clearTimeout(saveFeedbackTimer);
    saveFeedbackTimer = setTimeout(() => {
      state.justSaved = false;
      if (state.activeTab === 'calculator') {
        refreshStatementOnly();
      }
    }, 1800);
  });

  // ==================== Email Modal Handlers (Users & Guests) ====================

  $(document).on('click', '#btn-open-email-modal', function () {
    const result = computeCurrentResult();
    if (!result.isValid) return;
    const { distributors, categories, siteConfig, currentUser } = getContext();
    const distributor = findDistributor(distributors, state.selectedDistributorId);
    const tier = { id: state.selectedTierId, nameEn: state.selectedTierId, nameBn: state.selectedTierId };
    const category = findCategory(categories, state.selectedCategoryId);

    const formatted = formatBillForEmail({
      distributor,
      tier,
      category,
      result,
      billMonth: state.billMonth,
      clientId: currentUser?.clientId || '',
      meterNo: currentUser?.meterNo || '',
      userName: currentUser?.name || '',
      vatPercent: siteConfig.vatPercent ?? 5,
      siteConfig,
      lang: state.lang,
    });

    state.emailDraft = {
      to: currentUser?.email || '',
      subject: formatted.subject,
      body: formatted.body,
      sent: false,
      copied: false,
      billId: null,
    };
    renderEmailModal();
  });

  $(document).on('click', '#btn-close-email-modal, #btn-cancel-email-modal', function () {
    state.emailDraft = null;
    renderEmailModal();
  });

  $(document).on('click', '#btn-copy-email-body', async function () {
    if (!state.emailDraft) return;
    const text = `Subject: ${$('#email-subject').val()}\n\n${$('#email-body').val()}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard fallback ignored
    }
    state.emailDraft.subject = String($('#email-subject').val() || '');
    state.emailDraft.body = String($('#email-body').val() || '');
    state.emailDraft.to = String($('#email-recipient').val() || '');
    state.emailDraft.copied = true;
    addAuditLog('BILL_COPIED', `Copied bill breakdown text (${state.emailDraft.subject}).`);
    renderEmailModal();
  });

  $(document).on('submit', '#form-send-email', function (e) {
    e.preventDefault();
    if (!state.emailDraft) return;
    const to = String($('#email-recipient').val() || '').trim();
    const subject = String($('#email-subject').val() || '').trim();
    const body = String($('#email-body').val() || '');
    if (!to) return;

    state.emailDraft = {
      ...state.emailDraft,
      to,
      subject,
      body,
      sent: true,
    };
    addAuditLog(
      'BILL_EMAILED',
      `Emailed bill statement "${subject}" to ${to}.`
    );
    renderEmailModal();
  });

  // ==================== Profile Bill History Handlers ====================

  $(document).on('click', '[data-profile-email-bill]', function () {
    const billId = $(this).attr('data-profile-email-bill');
    const user = getCurrentUser();
    if (!user) return;
    const rec = getUserBills(user.id).find((b) => b.id === billId);
    if (!rec) return;

    const { distributors, categories, siteConfig } = getContext();
    const distributor = findDistributor(distributors, rec.distributorId);
    const category = findCategory(categories, rec.categoryId);
    const formatted = formatBillForEmail({
      distributor,
      tier: { id: rec.tierId, nameEn: rec.tierId, nameBn: rec.tierId },
      category,
      result: {
        totalUnits: rec.totalUnits,
        breakdown: rec.breakdown || [],
        energyCharge: rec.energyCharge,
        baseDemandKw: rec.baseDemandKw ?? rec.sanctionedLoadKw,
        baseDemandCharge: rec.baseDemandCharge ?? rec.demandCharge,
        excessDemandKw: rec.excessDemandKw || 0,
        excessDemandCharge: rec.excessDemandCharge || 0,
        meterRentAmount: rec.meterRentAmount || 0,
        vatAmount: rec.vatAmount || 0,
        grandTotal: rec.grandTotal,
      },
      billMonth: rec.billMonth,
      clientId: rec.clientId || user.clientId,
      meterNo: rec.meterNo || user.meterNo,
      userName: user.name,
      vatPercent: rec.vatPercent ?? siteConfig.vatPercent ?? 5,
      siteConfig,
      lang: state.lang,
    });

    state.emailDraft = {
      to: user.email,
      subject: formatted.subject,
      body: formatted.body,
      sent: false,
      copied: false,
      billId: rec.id,
    };
    renderEmailModal();
  });

  $(document).on('click', '[data-profile-print-bill]', function () {
    const billId = $(this).attr('data-profile-print-bill');
    const user = getCurrentUser();
    if (!user) return;
    const rec = getUserBills(user.id).find((b) => b.id === billId);
    if (!rec) return;

    state.selectedDistributorId = rec.distributorId || state.selectedDistributorId;
    state.selectedTierId = rec.tierId || state.selectedTierId;
    state.selectedCategoryId = rec.categoryId || state.selectedCategoryId;
    state.sanctionedLoadKw = String(rec.sanctionedLoadKw || 4);
    state.meterRent = String(rec.meterRentAmount || 0);
    state.includeVat = true;
    state.billMonth = normalizeDateTimeLocal(rec.billMonth || currentMonth);
    state.billLabel = rec.label || '';
    state.autoPrevMonth = '';
    if (rec.previousReading !== undefined && rec.currentReading !== undefined && rec.currentReading !== '') {
      state.inputMode = 'readings';
      state.flatReading = {
        previous: String(rec.previousReading),
        current: String(rec.currentReading),
        directUnits: String(rec.totalUnits),
      };
    } else {
      state.inputMode = 'direct';
      state.flatReading = {
        previous: '',
        current: '',
        directUnits: String(rec.totalUnits),
      };
    }
    state.activeTab = 'calculator';
    renderMainContent();
    setTimeout(() => {
      addAuditLog('BILL_PRINTED', `Printed saved bill ${rec.billMonth} (${rec.label}).`, user);
      window.print();
    }, 100);
  });

  $(document).on('click', '[data-profile-delete-bill]', function () {
    const billId = $(this).attr('data-profile-delete-bill');
    deleteBillRecord(billId);
    renderMainContent();
  });

  $(document).on('click', '#btn-profile-export-csv', function () {
    const user = getCurrentUser();
    if (!user) return;
    const bills = getUserBills(user.id);
    if (bills.length === 0) return;
    const headers = [
      'Month',
      'Label',
      'Client ID',
      'Meter No',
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
    const rows = bills.map((r) => [
      r.billMonth || '',
      `"${String(r.label).replace(/"/g, '""')}"`,
      r.clientId || '',
      r.meterNo || '',
      r.distributorCodeEn || '',
      r.categoryCodeEn,
      r.totalUnits,
      r.sanctionedLoadKw,
      Number(r.energyCharge).toFixed(2),
      Number(r.demandCharge).toFixed(2),
      Number(r.meterRentAmount || 0).toFixed(2),
      Number(r.vatAmount || 0).toFixed(2),
      Number(r.grandTotal).toFixed(2),
    ]);
    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-electricity-bills-${user.clientId || 'account'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addAuditLog('BILLS_EXPORTED_CSV', `Exported ${bills.length} bill records as CSV.`, user);
  });

  // ==================== Tariff Chart Handlers ====================

  $(document).on('input', '#tariff-search-input', function () {
    state.chartQuery = String($(this).val());
    $('#tariff-tables-container').html(renderTariffTablesHtml(state, getContext()));
  });

  $(document).on('click', '[data-chart-tier]', function () {
    state.chartTierFilter = $(this).attr('data-chart-tier');
    renderMainContent();
  });

  $(document).on('click', '[data-chart-select-category]', function () {
    const catId = $(this).attr('data-chart-select-category');
    const cat = findCategory(getCategories(), catId);
    selectCategory(cat);
    state.activeTab = 'calculator';
    renderMainContent();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // ==================== Master Admin Panel Handlers ====================

  $(document).on('click', '[data-admin-tab]', function () {
    state.adminTab = $(this).attr('data-admin-tab');
    state.adminDesignSaved = false;
    renderMainContent();
  });

  $(document).on('input', '#admin-user-search', function () {
    const pos = this.selectionStart;
    state.adminUserQuery = String($(this).val());
    renderMainContent();
    const el = document.getElementById('admin-user-search');
    if (el) {
      el.focus();
      if (pos !== null) el.setSelectionRange(pos, pos);
    }
  });

  $(document).on('click', '[data-admin-view-bills]', function () {
    state.adminSelectedUserId = $(this).attr('data-admin-view-bills');
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-close-user-bills', function () {
    state.adminSelectedUserId = null;
    renderMainContent();
  });

  $(document).on('click', '[data-admin-edit-user]', function () {
    state.adminEditUserId = $(this).attr('data-admin-edit-user');
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-cancel-user-edit, #btn-admin-cancel-user-edit-btn', function () {
    state.adminEditUserId = null;
    renderMainContent();
  });

  $(document).on('submit', '#form-admin-edit-user', function (e) {
    e.preventDefault();
    const userId = $(this).attr('data-user-id');
    const $form = $(this);
    const catId = String($form.find('[name="categoryId"]').val() || 'LT-A');
    const cat = findCategory(getCategories(), catId);
    updateUserProfile(userId, {
      name: $form.find('[name="name"]').val(),
      clientId: $form.find('[name="clientId"]').val(),
      meterNo: $form.find('[name="meterNo"]').val(),
      billMonth: $form.find('[name="billMonth"]').val(),
      distributorId: $form.find('[name="distributorId"]').val(),
      categoryId: cat.id,
      tierId: cat.tierId,
      sanctionedLoadKw: $form.find('[name="sanctionedLoadKw"]').val() || '4',
    });
    state.adminEditUserId = null;
    renderMainContent();
  });

  $(document).on('click', '[data-admin-ban-user]', function () {
    const userId = $(this).attr('data-admin-ban-user');
    toggleBanUser(userId);
    renderMainContent();
  });

  $(document).on('click', '[data-admin-delete-user]', function () {
    const userId = $(this).attr('data-admin-delete-user');
    deleteUser(userId);
    if (state.adminSelectedUserId === userId) state.adminSelectedUserId = null;
    if (state.adminEditUserId === userId) state.adminEditUserId = null;
    renderMainContent();
  });

  $(document).on('click', '[data-admin-edit-tariff]', function () {
    state.adminEditCategoryId = $(this).attr('data-admin-edit-tariff');
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-cancel-cat-edit', function () {
    state.adminEditCategoryId = null;
    renderMainContent();
  });

  $(document).on('submit', '#form-admin-edit-tariff', function (e) {
    e.preventDefault();
    const catId = $(this).attr('data-category-id');
    const cat = findCategory(getCategories(), catId);
    const $form = $(this);

    const payload = {
      demandCharge: $form.find('[name="demandCharge"]').val(),
    };
    if (cat.rateType === 'single') {
      payload.singleRate = $form.find('[name="singleRate"]').val();
    } else if (cat.rateType === 'tod') {
      payload.todRates = {
        flat: $form.find('[name="flat"]').val(),
        offPeak: $form.find('[name="offPeak"]').val(),
        peak: $form.find('[name="peak"]').val(),
      };
      const $super = $form.find('[name="superOffPeak"]');
      if ($super.length) {
        payload.todRates.superOffPeak = $super.val();
      }
    } else if (cat.rateType === 'slab' && Array.isArray(cat.slabs)) {
      payload.slabRates = cat.slabs.map((_, idx) => $form.find(`[name="slab_${idx}"]`).val());
    }

    updateCategoryRates(catId, payload);
    state.adminEditCategoryId = null;
    renderMainContent();
  });

  $(document).on('submit', '#form-admin-add-distributor', function (e) {
    e.preventDefault();
    const $form = $(this);
    const res = addDistributor({
      codeEn: $form.find('[name="codeEn"]').val(),
      codeBn: $form.find('[name="codeBn"]').val(),
      nameEn: $form.find('[name="nameEn"]').val(),
      coverageEn: $form.find('[name="coverageEn"]').val(),
      hotline: $form.find('[name="hotline"]').val(),
    });
    if (res.ok) {
      renderMainContent();
    }
  });

  $(document).on('submit', '#form-admin-add-tariff', function (e) {
    e.preventDefault();
    const $form = $(this);
    const res = addNewCategory({
      codeEn: $form.find('[name="codeEn"]').val(),
      tierId: $form.find('[name="tierId"]').val(),
      nameEn: $form.find('[name="nameEn"]').val(),
      singleRate: $form.find('[name="singleRate"]').val(),
      demandCharge: $form.find('[name="demandCharge"]').val(),
      rateType: 'single',
    });
    if (res.ok) {
      renderMainContent();
    }
  });

  $(document).on('click', '#btn-admin-reset-tariffs', function () {
    resetTariffsToDefault();
    state.adminEditCategoryId = null;
    renderMainContent();
  });

  $(document).on('input', '#admin-log-search', function () {
    const pos = this.selectionStart;
    state.adminLogQuery = String($(this).val());
    renderMainContent();
    const el = document.getElementById('admin-log-search');
    if (el) {
      el.focus();
      if (pos !== null) el.setSelectionRange(pos, pos);
    }
  });

  $(document).on('click', '#btn-admin-export-sqlite', function () {
    const bytes = exportSqliteBinary();
    const blob = new Blob([bytes], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gridtariff-${new Date().toISOString().slice(0, 10)}.sqlite`;
    link.click();
    URL.revokeObjectURL(url);
    addAuditLog('SQLITE_EXPORTED', 'Master admin exported embedded SQLite (.sqlite) database binary.');
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-export-db', function () {
    const json = exportDatabaseJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gridtariff-db-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    addAuditLog('DB_EXPORTED', 'Master admin exported full local database JSON backup.');
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-clear-logs', function () {
    clearLogs();
    renderMainContent();
  });

  $(document).on('input', '#design-font-size-range', function () {
    const px = Number($(this).val()) || 16;
    $('#design-font-size-label').text(`${px}px`);
    document.documentElement.style.setProperty('--site-font-size', `${px}px`);
  });

  $(document).on('click', '[data-design-radius]', function () {
    const rad = String($(this).attr('data-design-radius') || '12px');
    $('#design-radius-input').val(rad);
    $('[data-design-radius]')
      .removeClass('bg-white text-slate-900 shadow-xs ring-1 ring-slate-200')
      .addClass('text-slate-600 hover:text-slate-900');
    $(this)
      .removeClass('text-slate-600 hover:text-slate-900')
      .addClass('bg-white text-slate-900 shadow-xs ring-1 ring-slate-200');
    document.documentElement.style.setProperty('--card-radius', rad);
  });

  $(document).on('change', '#form-admin-site-editor [name="fontFamily"]', function () {
    const fontFamily = String($(this).val() || 'Plus Jakarta Sans');
    const siteConfig = getSiteConfig();
    applySiteDesign({ ...siteConfig, fontFamily });
  });

  $(document).on('click', '[data-email-tpl-token]', function () {
    const token = $(this).attr('data-email-tpl-token') || '';
    const el = document.getElementById('admin-email-body-tpl');
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + token + el.value.slice(end);
    el.focus();
    el.setSelectionRange(start + token.length, start + token.length);
  });

  $(document).on('click', '[data-email-tpl-preset]', function () {
    const preset = $(this).attr('data-email-tpl-preset');
    if (preset === 'bn') {
      $('#admin-email-subject-tpl').val(
        'বিদ্যুৎ বিল বিবরণী ({{billMonth}}) — {{distributorCode}} / {{categoryCode}}'
      );
      $('#admin-email-body-tpl').val(
        `=== {{brandName}} বিদ্যুৎ বিল বিবরণী ===
গ্রাহকের নাম: {{customerName}}
ক্লায়েন্ট আইডি: {{clientId}}
মিটার নম্বর: {{meterNo}}
বিলের মাস ও বছর: {{billMonth}}
বিতরণ সংস্থা: {{distributorName}} ({{distributorCode}})
ভোল্টেজ স্তর: {{tierName}}
গ্রাহক শ্রেণী: {{categoryCode}} - {{categoryName}}

মোট ব্যবহৃত ইউনিট: {{totalKwh}} kWh
--- বিস্তারিত হিসাব ---
{{breakdown}}
মোট এনার্জি চার্জ: BDT {{energyCharge}}
ডিমান্ড চার্জ ({{baseDemandKw}} kW): BDT {{baseDemandCharge}}
{{excessDemandLine}}
{{meterRentLine}}
ভ্যাট ({{vatPercent}}%): BDT {{vatAmount}}
----------------------------------
সর্বমোট প্রদেয় বিল: BDT {{totalPayable}}`
      );
    } else {
      $('#admin-email-subject-tpl').val(DEFAULT_SITE_CONFIG.emailSubjectTemplate);
      $('#admin-email-body-tpl').val(DEFAULT_SITE_CONFIG.emailBodyTemplate);
    }
  });

  $(document).on('submit', '#form-admin-site-editor', function (e) {
    e.preventDefault();
    const $form = $(this);
    const nextConfig = updateSiteConfig({
      brandNameEn: $form.find('[name="brandNameEn"]').val(),
      brandNameBn: $form.find('[name="brandNameBn"]').val(),
      heroTitleEn: $form.find('[name="heroTitleEn"]').val(),
      heroTitleBn: $form.find('[name="heroTitleBn"]').val(),
      heroSubtitleEn: $form.find('[name="heroSubtitleEn"]').val(),
      heroSubtitleBn: $form.find('[name="heroSubtitleBn"]').val(),
      footerLeftEn: $form.find('[name="footerLeftEn"]').val(),
      footerLeftBn: $form.find('[name="footerLeftBn"]').val(),
      bgColor: $form.find('[name="bgColor"]').val(),
      surfaceColor: $form.find('[name="surfaceColor"]').val(),
      borderColor: $form.find('[name="borderColor"]').val(),
      fontColor: $form.find('[name="fontColor"]').val(),
      accentColor: $form.find('[name="accentColor"]').val(),
      fontFamily: $form.find('[name="fontFamily"]').val(),
      fontSize: String($form.find('[name="fontSize"]').val() || '16'),
      cardRadius: $form.find('[name="cardRadius"]').val(),
      vatPercent: Number($form.find('[name="vatPercent"]').val() || 5),
      emailSubjectTemplate: String($form.find('[name="emailSubjectTemplate"]').val() || ''),
      emailBodyTemplate: String($form.find('[name="emailBodyTemplate"]').val() || ''),
    });
    applySiteDesign(nextConfig);
    state.adminDesignSaved = true;
    renderMainContent();
  });

  $(document).on('click', '#btn-admin-reset-design', function () {
    const nextConfig = resetSiteConfig();
    applySiteDesign(nextConfig);
    state.adminDesignSaved = true;
    renderMainContent();
  });

  // Initialize modern color, month, and date pickers
  const colorVarMap = {
    bgColor: '--site-bg',
    surfaceColor: '--site-surface',
    borderColor: '--site-border',
    fontColor: '--site-text',
    accentColor: '--brand-accent',
  };

  initModernPickers($, {
    onColorChange(fieldName, hex) {
      const cssVar = colorVarMap[fieldName];
      if (cssVar) {
        document.documentElement.style.setProperty(cssVar, hex);
      }
    },
    onDateChange(id, dateStr) {
      if (id === 'admin-log-date-filter') {
        state.adminLogDate = dateStr || '';
        renderMainContent();
      }
    },
  });

  // Boot initial state from active user if logged in
  const initialUser = getCurrentUser();
  if (initialUser) {
    applyUserDefaultsToState(initialUser);
  }
  renderMainContent();
});
