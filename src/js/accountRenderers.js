import { VOLTAGE_TIERS } from './tariffs.js';
import { escapeHtml, formatBillDateTime, formatMoney, formatNumber } from './calculator.js';
import { normalizeDateTimeLocal } from './db.js';
import { ICONS } from './icons.js';
import {
  renderModernColorFieldHtml,
  renderModernDateFieldHtml,
  renderModernMonthFieldHtml,
} from './pickers.js';

export function renderLoginViewHtml(state) {
  const isBn = state.lang === 'bn';
  const mode = state.authMode || 'login'; // 'login' | 'register'

  const errorBanner = state.authError
    ? `<div class="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">${escapeHtml(state.authError)}</div>`
    : '';

  const formHtml =
    mode === 'login'
      ? `
        <form id="form-login" class="space-y-4">
          <div>
            <label for="login-email" class="block text-xs font-medium text-slate-700 mb-1">
              ${isBn ? 'ইমেইল ঠিকানা' : 'Email Address'}
            </label>
            <input
              id="login-email"
              type="email"
              required
              value="${escapeHtml(state.loginEmail || '')}"
              placeholder="name@example.com"
              class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
          <div>
            <label for="login-password" class="block text-xs font-medium text-slate-700 mb-1">
              ${isBn ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <input
              id="login-password"
              type="password"
              required
              placeholder="••••••••"
              class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <button
            type="submit"
            class="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors"
            style="background-color: var(--brand-accent, #0f766e)"
          >
            ${isBn ? 'সাইন ইন করুন' : 'Sign In'}
          </button>
        </form>

        <div class="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
          <p class="text-xs font-medium text-slate-600">
            ${isBn ? 'দ্রুত পরীক্ষার জন্য ডেমো অ্যাকাউন্ট:' : 'Quick Demo Accounts (Local DB):'}
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-demo-login="user"
              class="text-left p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
            >
              <div class="text-xs font-semibold text-slate-900">${isBn ? 'সাধারণ গ্রাহক' : 'Subscriber Demo'}</div>
              <div class="text-xs font-mono text-slate-500 mt-0.5">user@gridtariff.local</div>
              <div class="text-xs font-mono text-slate-400">User@1234</div>
            </button>
            <button
              type="button"
              data-demo-login="admin"
              class="text-left p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
            >
              <div class="text-xs font-semibold text-slate-900">${isBn ? 'মাস্টার অ্যাডমিন' : 'Master Admin'}</div>
              <div class="text-xs font-mono text-slate-500 mt-0.5">admin@gridtariff.local</div>
              <div class="text-xs font-mono text-slate-400">Admin@1234</div>
            </button>
          </div>
        </div>
      `
      : `
        <form id="form-register" class="space-y-4">
          <div>
            <label for="reg-name" class="block text-xs font-medium text-slate-700 mb-1">
              ${isBn ? 'পুরো নাম *' : 'Full Name *'}
            </label>
            <input id="reg-name" type="text" required placeholder="${isBn ? 'আপনার নাম' : 'Your full name'}" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15" />
          </div>
          <div>
            <label for="reg-email" class="block text-xs font-medium text-slate-700 mb-1">
              ${isBn ? 'ইমেইল *' : 'Email Address *'}
            </label>
            <input id="reg-email" type="email" required placeholder="you@example.com" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15" />
          </div>
          <div>
            <label for="reg-password" class="block text-xs font-medium text-slate-700 mb-1">
              ${isBn ? 'পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর) *' : 'Password (min 4 chars) *'}
            </label>
            <input id="reg-password" type="password" required minlength="4" placeholder="••••••••" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15" />
          </div>

          <p class="text-xs text-slate-500">
            ${
              isBn
                ? 'অ্যাকাউন্ট তৈরির পর সেটিংস থেকে আপনার মিটার নম্বর, ক্লায়েন্ট আইডি ও বিতরণ সংস্থা নির্ধারণ করতে পারবেন।'
                : 'You can set your Client ID, Meter No, Power Distributor, and Category in Settings after signing up.'
            }
          </p>

          <button
            type="submit"
            class="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors"
            style="background-color: var(--brand-accent, #0f766e)"
          >
            ${isBn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account'}
          </button>
        </form>
      `;

  return `
    <div class="max-w-2xl mx-auto">
      <div class="bg-white border border-slate-200 rounded-xl p-6 sm:p-8" style="border-radius: var(--card-radius, 12px)">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
          <div>
            <h2 class="text-xl font-semibold text-slate-900">
              ${
                mode === 'login'
                  ? isBn
                    ? 'অ্যাকাউন্টে সাইন ইন করুন'
                    : 'Sign In to Your Meter Account'
                  : isBn
                    ? 'নতুন গ্রাহক অ্যাকাউন্ট তৈরি করুন'
                    : 'Register Meter Account'
              }
            </h2>
            <p class="text-xs text-slate-500 mt-1">
              ${
                isBn
                  ? 'লগইন করলে আপনার মিটার তথ্য দিয়ে স্বয়ংক্রিয় বিল হিসাব এবং মাসিক বিল সংরক্ষণ সুবিধা পাবেন।'
                  : 'Save your meter profile once to auto-calculate monthly bills by entering only your meter reading.'
              }
            </p>
          </div>
          <div class="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
            <button
              type="button"
              data-auth-mode="login"
              class="px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }"
            >${isBn ? 'লগইন' : 'Sign In'}</button>
            <button
              type="button"
              data-auth-mode="register"
              class="px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }"
            >${isBn ? 'নিবন্ধন' : 'Register'}</button>
          </div>
        </div>

        ${errorBanner}
        ${formHtml}
      </div>
    </div>
  `;
}

export function renderProfileViewHtml(state, user, userBills, distributors, categories) {
  const isBn = state.lang === 'bn';
  const dist = distributors.find((d) => d.id === user.distributorId) || distributors[0];
  const tier = VOLTAGE_TIERS.find((t) => t.id === user.tierId) || VOLTAGE_TIERS[0];
  const cat = categories.find((c) => c.id === user.categoryId) || categories[0];

  const totalSpent = userBills.reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const totalKwh = userBills.reduce((s, b) => s + Number(b.totalUnits || 0), 0);
  const avgBill = userBills.length > 0 ? totalSpent / userBills.length : 0;

  const billRowsHtml =
    userBills.length === 0
      ? `<tr>
          <td colspan="7" class="py-10 text-center text-sm text-slate-500">
            ${
              isBn
                ? 'আপনার অ্যাকাউন্টে এখনো কোনো মাসিক বিল সংরক্ষিত নেই। ক্যালকুলেটরে মিটার রিডিং দিয়ে বিল সংরক্ষণ করুন।'
                : 'No bills saved under your account yet. Enter your monthly meter reading in the Calculator to save your first bill.'
            }
          </td>
        </tr>`
      : userBills
          .map((rec) => {
            return `
              <tr class="hover:bg-slate-50/70">
                <td class="py-3.5 px-4">
                  <div class="font-medium text-slate-900">${escapeHtml(formatBillDateTime(rec.billMonth, state.lang) || rec.label)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(rec.label)}</div>
                </td>
                <td class="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                  ${escapeHtml(isBn ? rec.distributorCodeBn || rec.distributorCodeEn : rec.distributorCodeEn)}
                  <span class="text-slate-300 mx-1">·</span>
                  ${escapeHtml(isBn ? rec.categoryCodeBn : rec.categoryCodeEn)}
                </td>
                <td class="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                  ${rec.previousReading !== undefined && rec.previousReading !== '' ? `${escapeHtml(rec.previousReading)} → ${escapeHtml(rec.currentReading)}` : '—'}
                </td>
                <td class="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                  ${formatNumber(rec.totalUnits, state.lang)}
                </td>
                <td class="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                  ${formatMoney(rec.energyCharge, state.lang)} + ${formatMoney(rec.demandCharge, state.lang)}
                </td>
                <td class="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  ${formatMoney(rec.grandTotal, state.lang)}
                </td>
                <td class="py-3.5 px-4 text-right">
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      data-profile-email-bill="${escapeHtml(rec.id)}"
                      title="${isBn ? 'ইমেইলে পাঠান' : 'Send via Email'}"
                      class="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                    >${ICONS.mail}</button>
                    <button
                      type="button"
                      data-profile-print-bill="${escapeHtml(rec.id)}"
                      title="${isBn ? 'লোড ও প্রিন্ট করুন' : 'Open & Print'}"
                      class="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                    >${ICONS.printer}</button>
                    <button
                      type="button"
                      data-profile-delete-bill="${escapeHtml(rec.id)}"
                      title="${isBn ? 'মুছুন' : 'Delete'}"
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
      <!-- Account Summary Card -->
      <section class="bg-white border border-slate-200 rounded-xl p-6" style="border-radius: var(--card-radius, 12px)">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <p class="text-xs font-medium text-slate-500">
              ${isBn ? 'গ্রাহক প্রোফাইল' : 'Subscriber Profile'}
              <span aria-hidden="true"> · </span>
              <span class="font-mono">${escapeHtml(user.email)}</span>
            </p>
            <h2 class="mt-1 text-xl font-semibold text-slate-900">${escapeHtml(user.name)}</h2>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              data-nav-tab="calculator"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              style="background-color: var(--brand-accent, #0f766e)"
            >
              <span>${isBn ? 'রিডিং দিয়ে বিল হিসাব করুন' : 'Enter Meter Reading'}</span>
              ${ICONS.arrowRight}
            </button>
            <button
              type="button"
              data-nav-tab="settings"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <span>${isBn ? 'সেটিংস' : 'Settings'}</span>
            </button>
          </div>
        </div>

        <div class="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <div>
            <span class="text-slate-500 block">${isBn ? 'ক্লায়েন্ট আইডি' : 'Client ID'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900">${escapeHtml(user.clientId || '—')}</span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'মিটার নম্বর' : 'Meter No'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900">${escapeHtml(user.meterNo || '—')}</span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'বিতরণ সংস্থা' : 'Distributor'}</span>
            <span class="mt-0.5 block font-semibold text-slate-900">${escapeHtml(isBn ? dist.codeBn : dist.codeEn)}</span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'ভোল্টেজ স্তর' : 'Voltage Tier'}</span>
            <span class="mt-0.5 block font-semibold text-slate-900">${escapeHtml(isBn ? tier.codeBn : tier.codeEn)}</span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'গ্রাহক শ্রেণী' : 'Consumer Class'}</span>
            <span class="mt-0.5 block font-semibold text-slate-900">${escapeHtml(isBn ? `${cat.codeBn}: ${cat.nameBn}` : `${cat.codeEn}: ${cat.nameEn}`)}</span>
          </div>
          <div>
            <span class="text-slate-500 block">${isBn ? 'অনুমোদিত লোড' : 'Sanctioned Load'}</span>
            <span class="mt-0.5 block font-mono font-semibold text-slate-900">${formatNumber(user.sanctionedLoadKw || 4, state.lang)} kW</span>
          </div>
        </div>
      </section>

      <!-- KPI Summary -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="bg-white border border-slate-200 rounded-xl p-5" style="border-radius: var(--card-radius, 12px)">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'সংরক্ষিত বিলের সংখ্যা' : 'My Saved Bills'}</span>
          <div class="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            ${formatNumber(userBills.length, state.lang, 0)}
          </div>
        </div>
        <div class="bg-white border border-slate-200 rounded-xl p-5" style="border-radius: var(--card-radius, 12px)">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'মোট ব্যবহৃত বিদ্যুৎ' : 'Total Logged Usage'}</span>
          <div class="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            ${formatNumber(totalKwh, state.lang)} ${isBn ? 'কি.ও.ঘ.' : 'kWh'}
          </div>
        </div>
        <div class="bg-white border border-slate-200 rounded-xl p-5" style="border-radius: var(--card-radius, 12px)">
          <span class="text-xs font-medium text-slate-500">${isBn ? 'গড় মাসিক বিল' : 'Average Monthly Bill'}</span>
          <div class="mt-1 text-2xl font-semibold text-teal-700 font-mono tabular-nums">
            ${formatMoney(avgBill, state.lang)}
          </div>
        </div>
      </div>

      <!-- User's Saved Bill History -->
      <section class="bg-white border border-slate-200 rounded-xl overflow-hidden" style="border-radius: var(--card-radius, 12px)">
        <div class="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 class="text-lg font-semibold text-slate-900">
              ${isBn ? 'আমার মাসিক বিলের ইতিহাস' : 'My Monthly Bill History'}
            </h3>
            <p class="text-xs text-slate-500 mt-0.5">
              ${isBn ? 'আপনার ইউজার আইডির অধীনে ডেটাবেসে সংরক্ষিত সকল হিসাব' : 'Stored in database under your User ID with print and email options'}
            </p>
          </div>
          ${
            userBills.length > 0
              ? `<button
                  type="button"
                  id="btn-profile-export-csv"
                  class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  ${ICONS.download}
                  <span>${isBn ? 'সিএসভি ডাউনলোড' : 'Export CSV'}</span>
                </button>`
              : ''
          }
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm border-collapse">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                <th class="py-3 px-4 text-left font-medium">${isBn ? 'মাস / বিবরণ' : 'Bill Month / Note'}</th>
                <th class="py-3 px-4 text-left font-medium">${isBn ? 'সংস্থা ও শ্রেণী' : 'Utility & Class'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'মিটার রিডিং' : 'Readings'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'ইউনিট' : 'Units'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'এনার্জি + ডিমান্ড' : 'Energy + Demand'}</th>
                <th class="py-3 px-4 text-right font-medium">${isBn ? 'সর্বমোট' : 'Total Bill'}</th>
                <th class="py-3 px-4 text-right font-medium"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${billRowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

export function renderSettingsViewHtml(state, user, distributors, categories) {
  const isBn = state.lang === 'bn';
  const activeTierId = state.settingsTierId || user.tierId || 'LT';
  const tierCats = categories.filter((c) => c.tierId === activeTierId);
  const savedNotice = state.settingsSaved
    ? `<div class="mb-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-800">${
        isBn ? 'আপনার সেটিংস এবং মিটার তথ্য ডেটাবেসে সংরক্ষিত হয়েছে।' : 'Profile and meter settings saved to database.'
      }</div>`
    : '';

  return `
    <div class="max-w-3xl mx-auto">
      <section class="bg-white border border-slate-200 rounded-xl p-6 sm:p-8" style="border-radius: var(--card-radius, 12px)">
        <div class="pb-5 mb-6 border-b border-slate-200">
          <h2 class="text-xl font-semibold text-slate-900">
            ${isBn ? 'অ্যাকাউন্ট ও মিটার সেটিংস' : 'Account & Meter Profile Settings'}
          </h2>
          <p class="text-xs text-slate-500 mt-1">
            ${
              isBn
                ? 'এখানে সংরক্ষিত তথ্য দিয়ে ক্যালকুলেটরে স্বয়ংক্রিয়ভাবে বিল হিসাব করা হবে।'
                : 'These saved defaults automatically pre-configure your Calculator so you only need to enter monthly meter readings.'
            }
          </p>
        </div>

        ${savedNotice}

        <form id="form-user-settings" class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="set-name" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'পুরো নাম' : 'Full Name'}</label>
              <input id="set-name" type="text" required value="${escapeHtml(user.name)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label for="set-email" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ইমেইল (অপরিবর্তনযোগ্য)' : 'Email (Account ID)'}</label>
              <input id="set-email" type="email" disabled value="${escapeHtml(user.email)}" class="w-full h-10 px-3 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed" />
            </div>
            <div>
              <label for="set-client-id" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ক্লায়েন্ট আইডি' : 'Client ID'}</label>
              <input id="set-client-id" type="text" value="${escapeHtml(user.clientId || '')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              <label for="set-meter-no" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'মিটার নম্বর' : 'Meter No'}</label>
              <input id="set-meter-no" type="text" value="${escapeHtml(user.meterNo || '')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              ${renderModernMonthFieldHtml({
                id: 'set-bill-month',
                value: normalizeDateTimeLocal(user.billMonth),
                label: isBn ? 'বিলের মাস ও বছর (ক্যালেন্ডার)' : 'Billing Month & Year',
                lang: state.lang,
              })}
            </div>
            <div>
              <label for="set-distributor" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'বিদ্যুৎ বিতরণ সংস্থা' : 'Power Distributor'}</label>
              <select id="set-distributor" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                ${distributors
                  .map(
                    (d) =>
                      `<option value="${escapeHtml(d.id)}" ${d.id === user.distributorId ? 'selected' : ''}>${escapeHtml(isBn ? `${d.codeBn} — ${d.nameBn}` : `${d.codeEn} — ${d.nameEn}`)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label for="set-tier" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ভোল্টেজ স্তর' : 'Voltage Tier'}</label>
              <select id="set-tier" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                ${VOLTAGE_TIERS.map(
                  (t) =>
                    `<option value="${t.id}" ${t.id === activeTierId ? 'selected' : ''}>${escapeHtml(isBn ? `${t.nameBn} (${t.voltageLabelBn})` : `${t.nameEn} (${t.voltageLabelEn})`)}</option>`
                ).join('')}
              </select>
            </div>
            <div>
              <label for="set-category" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'গ্রাহক শ্রেণী' : 'Consumer Category'}</label>
              <select id="set-category" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                ${tierCats
                  .map(
                    (c) =>
                      `<option value="${escapeHtml(c.id)}" ${c.id === user.categoryId ? 'selected' : ''}>${escapeHtml(isBn ? `${c.codeBn}: ${c.nameBn}` : `${c.codeEn}: ${c.nameEn}`)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label for="set-load" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'অনুমোদিত লোড (kW)' : 'Sanctioned Load (kW)'}</label>
              <input id="set-load" type="number" min="0" step="any" value="${escapeHtml(user.sanctionedLoadKw || '4')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              <label for="set-meter-rent" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ডিফল্ট মিটার ভাড়া (BDT)' : 'Default Meter Rent (BDT)'}</label>
              <input id="set-meter-rent" type="number" min="0" step="any" value="${escapeHtml(user.meterRent || '0')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              <label for="set-demand-mode" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ডিমান্ড চার্জ ধরন' : 'Demand Charge Mode'}</label>
              <select id="set-demand-mode" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                <option value="sanctioned" ${user.demandMode !== 'mdi' ? 'selected' : ''}>${isBn ? 'অনুমোদিত লোড (স্ট্যান্ডার্ড)' : 'Sanctioned Load (Standard)'}</option>
                <option value="mdi" ${user.demandMode === 'mdi' ? 'selected' : ''}>${isBn ? 'সর্বোচ্চ চাহিদা / MDI (৮০% ও ২×)' : 'MD Meter (BERC 80% / 2×)'}</option>
              </select>
            </div>
            <div>
              <label for="set-new-password" class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'নতুন পাসওয়ার্ড (ঐচ্ছিক)' : 'New Password (Optional)'}</label>
              <input id="set-new-password" type="password" minlength="4" placeholder="${isBn ? 'পরিবর্তন না করলে খালি রাখুন' : 'Leave blank to keep current'}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
          </div>

          <p class="text-xs text-slate-600">
            <span class="font-medium text-slate-800">${isBn ? 'বাধ্যতামূলক ভ্যাট:' : 'Mandatory Govt. VAT:'}</span>
            ${isBn ? 'সকল মাসিক বিলে ৫% (বা অ্যাডমিন নির্ধারিত) ভ্যাট স্বয়ংক্রিয়ভাবে যুক্ত হয়।' : 'Standard 5% VAT (or Admin-configured rate) is automatically applied to every bill.'}
          </p>

          <div class="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              data-nav-tab="calculator"
              class="px-4 py-2 text-xs font-medium rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >${isBn ? 'ক্যালকুলেটরে যান' : 'Open Calculator'}</button>
            <button
              type="submit"
              class="px-5 py-2.5 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors"
              style="background-color: var(--brand-accent, #0f766e)"
            >${isBn ? 'সেটিংস সংরক্ষণ করুন' : 'Save Settings'}</button>
          </div>
        </form>
      </section>
    </div>
  `;
}

export function renderAdminPanelHtml(state, data) {
  const { lang, adminTab = 'users', adminUserQuery = '', adminLogQuery = '', adminSelectedUserId, adminEditCategoryId } = state;
  const { users, bills, distributors, categories, logs, siteConfig } = data;
  const isBn = lang === 'bn';

  const tabsHtml = [
    { id: 'users', labelEn: 'Users & Data', labelBn: 'গ্রাহক তালিকা' },
    { id: 'tariffs', labelEn: 'Tariffs & Distributors', labelBn: 'ট্যারিফ ও সংস্থা' },
    { id: 'logs', labelEn: `Audit Logs (${logs.length})`, labelBn: `অডিট লগ (${formatNumber(logs.length, 'bn', 0)})` },
    { id: 'design', labelEn: 'In-Page Site Editor', labelBn: 'সাইট ও ডিজাইন এডিটর' },
  ]
    .map((t) => {
      const active = adminTab === t.id;
      return `
        <button
          type="button"
          data-admin-tab="${t.id}"
          class="px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }"
        >${escapeHtml(isBn ? t.labelBn : t.labelEn)}</button>
      `;
    })
    .join('');

  let tabBodyHtml = '';

  if (adminTab === 'users') {
    const q = adminUserQuery.trim().toLowerCase();
    const filteredUsers = users.filter((u) => {
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.clientId || '').toLowerCase().includes(q) ||
        (u.meterNo || '').toLowerCase().includes(q)
      );
    });

    const activeCount = users.filter((u) => u.status === 'active').length;
    const bannedCount = users.filter((u) => u.status === 'banned').length;

    const editingUser = state.adminEditUserId
      ? users.find((u) => u.id === state.adminEditUserId)
      : null;

    const inspectedUser = adminSelectedUserId
      ? users.find((u) => u.id === adminSelectedUserId)
      : null;
    const inspectedBills = inspectedUser
      ? bills.filter((b) => b.userId === inspectedUser.id)
      : [];

    const editUserPanelHtml = editingUser
      ? `<div class="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                ${isBn ? `গ্রাহক সম্পাদনা: ${escapeHtml(editingUser.email)}` : `Edit User: ${escapeHtml(editingUser.email)}`}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">${isBn ? 'গ্রাহকের মিটার প্রোফাইল ও ডিফল্ট বিল মাস হালনাগাদ করুন' : 'Update subscriber meter profile and default billing month'}</p>
            </div>
            <button type="button" id="btn-admin-cancel-user-edit" class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">${ICONS.x}</button>
          </div>
          <form id="form-admin-edit-user" data-user-id="${escapeHtml(editingUser.id)}" class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'নাম' : 'Name'}</label>
              <input name="name" type="text" required value="${escapeHtml(editingUser.name)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ক্লায়েন্ট আইডি' : 'Client ID'}</label>
              <input name="clientId" type="text" value="${escapeHtml(editingUser.clientId || '')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'মিটার নম্বর' : 'Meter No'}</label>
              <input name="meterNo" type="text" value="${escapeHtml(editingUser.meterNo || '')}" class="modern-field w-full h-10 px-3 text-sm font-mono text-slate-900 tabular-nums" />
            </div>
            <div>
              ${renderModernMonthFieldHtml({
                id: 'admin-edit-user-bill-month',
                name: 'billMonth',
                value: normalizeDateTimeLocal(editingUser.billMonth),
                label: isBn ? 'ডিফল্ট বিল মাস' : 'Billing Month',
                lang: state.lang,
              })}
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'বিতরণ সংস্থা' : 'Distributor'}</label>
              <select name="distributorId" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                ${distributors
                  .map(
                    (d) =>
                      `<option value="${escapeHtml(d.id)}" ${d.id === editingUser.distributorId ? 'selected' : ''}>${escapeHtml(d.codeEn)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'শ্রেণী' : 'Category'}</label>
              <select name="categoryId" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                ${categories
                  .map(
                    (c) =>
                      `<option value="${escapeHtml(c.id)}" ${c.id === editingUser.categoryId ? 'selected' : ''}>${escapeHtml(`${c.codeEn}: ${c.nameEn}`)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'লোড (kW)' : 'Sanctioned Load'}</label>
              <div class="relative">
                <input name="sanctionedLoadKw" type="number" step="any" min="0" value="${escapeHtml(editingUser.sanctionedLoadKw || '4')}" class="modern-field w-full h-10 pl-3 pr-11 text-sm font-mono text-slate-900 tabular-nums" />
                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">kW</span>
              </div>
            </div>
            <div class="sm:col-span-3 lg:col-span-4 flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" id="btn-admin-cancel-user-edit-btn" class="px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer">
                ${isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" class="px-4 py-2 text-xs font-medium rounded-xl text-white hover:opacity-95 cursor-pointer" style="background-color: var(--brand-accent, #0f766e)">
                ${isBn ? 'পরিবর্তন সংরক্ষণ' : 'Save User Changes'}
              </button>
            </div>
          </form>
        </div>`
      : '';

    const inspectedBillsHtml = inspectedUser
      ? `<div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                ${escapeHtml(inspectedUser.name)} — ${isBn ? 'সংরক্ষিত বিলের তালিকা' : 'Saved Bills & Data'} (${inspectedBills.length})
              </h3>
              <p class="text-xs text-slate-500">${escapeHtml(inspectedUser.email)} · Client: ${escapeHtml(inspectedUser.clientId || '—')} · Meter: ${escapeHtml(inspectedUser.meterNo || '—')}</p>
            </div>
            <button type="button" id="btn-admin-close-user-bills" class="p-1 text-slate-400 hover:text-slate-700">${ICONS.x}</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-500">
                  <th class="py-2.5 px-4 text-left font-medium">Month / Label</th>
                  <th class="py-2.5 px-4 text-left font-medium">Utility / Class</th>
                  <th class="py-2.5 px-4 text-right font-medium">Units</th>
                  <th class="py-2.5 px-4 text-right font-medium">Energy</th>
                  <th class="py-2.5 px-4 text-right font-medium">Demand</th>
                  <th class="py-2.5 px-4 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  inspectedBills.length === 0
                    ? '<tr><td colspan="6" class="py-5 text-center text-slate-400">No bills saved for this user.</td></tr>'
                    : inspectedBills
                        .map(
                          (b) => `<tr>
                            <td class="py-2.5 px-4 font-medium text-slate-900">${escapeHtml(formatBillDateTime(b.billMonth, state.lang) || b.label)}</td>
                            <td class="py-2.5 px-4 font-mono text-slate-600">${escapeHtml(b.distributorCodeEn)} · ${escapeHtml(b.categoryCodeEn)}</td>
                            <td class="py-2.5 px-4 text-right font-mono tabular-nums">${formatNumber(b.totalUnits, state.lang)}</td>
                            <td class="py-2.5 px-4 text-right font-mono tabular-nums">${formatMoney(b.energyCharge, state.lang)}</td>
                            <td class="py-2.5 px-4 text-right font-mono tabular-nums">${formatMoney(b.demandCharge, state.lang)}</td>
                            <td class="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">${formatMoney(b.grandTotal, state.lang)}</td>
                          </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>`
      : '';

    tabBodyHtml = `
      <div class="space-y-6">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div class="bg-white border border-slate-200 rounded-xl p-4">
            <span class="text-xs text-slate-500">${isBn ? 'মোট গ্রাহক' : 'Total Users'}</span>
            <div class="mt-1 text-2xl font-semibold font-mono text-slate-900">${formatNumber(users.length, state.lang, 0)}</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-4">
            <span class="text-xs text-slate-500">${isBn ? 'সক্রিয়' : 'Active'}</span>
            <div class="mt-1 text-2xl font-semibold font-mono text-teal-700">${formatNumber(activeCount, state.lang, 0)}</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-4">
            <span class="text-xs text-slate-500">${isBn ? 'নিষিদ্ধ (Banned)' : 'Banned'}</span>
            <div class="mt-1 text-2xl font-semibold font-mono text-red-700">${formatNumber(bannedCount, state.lang, 0)}</div>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl p-4">
            <span class="text-xs text-slate-500">${isBn ? 'মোট সংরক্ষিত বিল' : 'Total Saved Bills'}</span>
            <div class="mt-1 text-2xl font-semibold font-mono text-slate-900">${formatNumber(bills.length, state.lang, 0)}</div>
          </div>
        </div>

        ${editUserPanelHtml}
        ${inspectedBillsHtml}

        <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 class="text-base font-semibold text-slate-900">${isBn ? 'সকল নিবন্ধিত গ্রাহক ও ডেটা' : 'Registered Users List'}</h3>
              <p class="text-xs text-slate-500 mt-0.5">${isBn ? 'গ্রাহকের তথ্য দেখুন, সম্পাদনা করুন, ব্যান বা মুছে ফেলুন' : 'Inspect user bill records, edit meter profiles, ban/unban, or delete accounts'}</p>
            </div>
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2">${ICONS.search}</span>
              <input
                id="admin-user-search"
                type="text"
                value="${escapeHtml(adminUserQuery)}"
                placeholder="${isBn ? 'নাম, ইমেইল, মিটার খুঁজুন' : 'Search name, email, meter...'}"
                class="modern-field w-full sm:w-64 h-9 pl-9 pr-3 text-xs text-slate-900"
              />
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-sm border-collapse">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  <th class="py-3 px-4 text-left font-medium">${isBn ? 'নাম ও ইমেইল' : 'User'}</th>
                  <th class="py-3 px-4 text-left font-medium">${isBn ? 'ক্লায়েন্ট ও মিটার' : 'Client / Meter'}</th>
                  <th class="py-3 px-4 text-left font-medium">${isBn ? 'সংস্থা ও শ্রেণী' : 'Utility / Class'}</th>
                  <th class="py-3 px-4 text-right font-medium">${isBn ? 'লোড' : 'Load'}</th>
                  <th class="py-3 px-4 text-right font-medium">${isBn ? 'বিল' : 'Bills'}</th>
                  <th class="py-3 px-4 text-left font-medium">${isBn ? 'অবস্থা' : 'Status'}</th>
                  <th class="py-3 px-4 text-right font-medium">${isBn ? 'পদক্ষেপ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${filteredUsers
                  .map((u) => {
                    const userBillCount = bills.filter((b) => b.userId === u.id).length;
                    const isBanned = u.status === 'banned';
                    const isAdminRole = u.role === 'admin';
                    return `
                      <tr class="hover:bg-slate-50/70">
                        <td class="py-3 px-4">
                          <div class="font-medium text-slate-900">${escapeHtml(u.name)} ${isAdminRole ? '<span class="text-xs font-mono text-teal-700">(Admin)</span>' : ''}</div>
                          <div class="text-xs font-mono text-slate-500">${escapeHtml(u.email)}</div>
                        </td>
                        <td class="py-3 px-4 font-mono text-xs text-slate-600">
                          <div>${escapeHtml(u.clientId || '—')}</div>
                          <div class="text-slate-400">${escapeHtml(u.meterNo || '—')}</div>
                        </td>
                        <td class="py-3 px-4 text-xs font-mono text-slate-700">
                          ${escapeHtml(u.distributorId)} · ${escapeHtml(u.categoryId)}
                        </td>
                        <td class="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                          ${formatNumber(u.sanctionedLoadKw || 4, state.lang)} kW
                        </td>
                        <td class="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                          <button type="button" data-admin-view-bills="${escapeHtml(u.id)}" class="text-teal-700 hover:underline font-semibold">
                            ${formatNumber(userBillCount, state.lang, 0)} ${isBn ? 'টি দেখুন' : 'view'}
                          </button>
                        </td>
                        <td class="py-3 px-4 text-xs font-medium ${isBanned ? 'text-red-700' : 'text-emerald-700'}">
                          ${isBanned ? (isBn ? 'নিষিদ্ধ' : 'Banned') : isBn ? 'সক্রিয়' : 'Active'}
                        </td>
                        <td class="py-3 px-4 text-right">
                          <div class="inline-flex items-center gap-1">
                            <button type="button" data-admin-edit-user="${escapeHtml(u.id)}" title="Edit user" class="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100">${ICONS.edit}</button>
                            ${
                              !isAdminRole
                                ? `<button type="button" data-admin-ban-user="${escapeHtml(u.id)}" title="${isBanned ? 'Unban' : 'Ban'}" class="p-1.5 rounded-md ${isBanned ? 'text-emerald-700 hover:bg-emerald-50' : 'text-amber-700 hover:bg-amber-50'}">${ICONS.ban}</button>
                                   <button type="button" data-admin-delete-user="${escapeHtml(u.id)}" title="Delete user" class="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50">${ICONS.trash2}</button>`
                                : ''
                            }
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  } else if (adminTab === 'tariffs') {
    const editingCat = adminEditCategoryId
      ? categories.find((c) => c.id === adminEditCategoryId)
      : null;

    let editCatPanelHtml = '';
    if (editingCat) {
      let rateInputsHtml = '';
      if (editingCat.rateType === 'single') {
        rateInputsHtml = `
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1.5">Single Energy Rate</label>
            <div class="relative">
              <input name="singleRate" type="number" step="0.01" min="0" required value="${editingCat.singleRate}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
            </div>
          </div>
        `;
      } else if (editingCat.rateType === 'tod' && editingCat.todRates) {
        rateInputsHtml = `
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1.5">Flat Rate</label>
            <div class="relative">
              <input name="flat" type="number" step="0.01" min="0" required value="${editingCat.todRates.flat}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1.5">Off-Peak Rate</label>
            <div class="relative">
              <input name="offPeak" type="number" step="0.01" min="0" required value="${editingCat.todRates.offPeak}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
            </div>
          </div>
          ${
            editingCat.todRates.superOffPeak !== undefined
              ? `<div>
                  <label class="block text-xs font-medium text-slate-700 mb-1.5">Super Off-Peak Rate</label>
                  <div class="relative">
                    <input name="superOffPeak" type="number" step="0.01" min="0" required value="${editingCat.todRates.superOffPeak}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
                    <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
                  </div>
                </div>`
              : ''
          }
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1.5">Peak Rate</label>
            <div class="relative">
              <input name="peak" type="number" step="0.01" min="0" required value="${editingCat.todRates.peak}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
            </div>
          </div>
        `;
      } else if (editingCat.rateType === 'slab' && editingCat.slabs) {
        rateInputsHtml = editingCat.slabs
          .map(
            (s, idx) => `
          <div>
            <label class="block text-xs font-medium text-slate-700 mb-1.5">${escapeHtml(s.labelEn)}</label>
            <div class="relative">
              <input name="slab_${idx}" type="number" step="0.01" min="0" required value="${s.rate}" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
            </div>
          </div>`
          )
          .join('');
      }

      editCatPanelHtml = `
        <div class="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 class="text-sm font-semibold text-slate-900">
              ${isBn ? `ট্যারিফ হার সম্পাদনা: ${escapeHtml(editingCat.codeBn)}` : `Edit Tariff Rates: ${escapeHtml(editingCat.codeEn)} — ${escapeHtml(editingCat.nameEn)}`}
            </h3>
            <button type="button" id="btn-admin-cancel-cat-edit" class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">${ICONS.x}</button>
          </div>
          <form id="form-admin-edit-tariff" data-category-id="${escapeHtml(editingCat.id)}" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Demand Charge</label>
              <div class="relative">
                <input name="demandCharge" type="number" step="0.01" min="0" required value="${editingCat.demandCharge}" class="modern-field w-full h-10 pl-3 pr-20 text-sm font-mono tabular-nums" />
                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kW/mo</span>
              </div>
            </div>
            ${rateInputsHtml}
            <div class="sm:col-span-3 flex justify-end pt-3 border-t border-slate-100">
              <button type="submit" class="px-4 py-2 text-xs font-medium rounded-xl text-white hover:opacity-95 cursor-pointer" style="background-color: var(--brand-accent, #0f766e)">
                ${isBn ? 'নতুন হার সংরক্ষণ' : 'Save Tariff Rates'}
              </button>
            </div>
          </form>
        </div>
      `;
    }

    tabBodyHtml = `
      <div class="space-y-6">
        <!-- Add New Distributor + Add New Tariff Forms -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section class="bg-white border border-slate-200 rounded-xl p-6">
            <h3 class="text-sm font-semibold text-slate-900 mb-4">${isBn ? 'নতুন বিদ্যুৎ বিতরণ সংস্থা যোগ করুন' : 'Add New Power Distributor'}</h3>
            <form id="form-admin-add-distributor" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Code / ID *</label>
                <input name="codeEn" type="text" required placeholder="e.g. PGCL" class="modern-field w-full h-10 px-3 text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Code (Bengali)</label>
                <input name="codeBn" type="text" placeholder="বাংলা কোড" class="modern-field w-full h-10 px-3 text-sm" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Full Organization Name *</label>
                <input name="nameEn" type="text" required placeholder="e.g. Power Grid Distribution Ltd." class="modern-field w-full h-10 px-3 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Coverage Region</label>
                <input name="coverageEn" type="text" placeholder="e.g. Sylhet Metro" class="modern-field w-full h-10 px-3 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Hotline & Portal</label>
                <input name="hotline" type="text" placeholder="16100" class="modern-field w-full h-10 px-3 text-sm font-mono tabular-nums" />
              </div>
              <div class="sm:col-span-2 flex justify-end pt-1">
                <button type="submit" class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
                  ${ICONS.plus}
                  <span>${isBn ? 'সংস্থা যোগ করুন' : 'Add Distributor'}</span>
                </button>
              </div>
            </form>
          </section>

          <section class="bg-white border border-slate-200 rounded-xl p-6">
            <h3 class="text-sm font-semibold text-slate-900 mb-4">${isBn ? 'নতুন ট্যারিফ শ্রেণী যোগ করুন' : 'Add New Tariff Category'}</h3>
            <form id="form-admin-add-tariff" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Category Code *</label>
                <input name="codeEn" type="text" required placeholder="e.g. LT-F" class="modern-field w-full h-10 px-3 text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Voltage Tier *</label>
                <select name="tierId" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                  ${VOLTAGE_TIERS.map((t) => `<option value="${t.id}">${t.codeEn} (${t.voltageLabelEn})</option>`).join('')}
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Category Name *</label>
                <input name="nameEn" type="text" required placeholder="e.g. Cold Storage / Telecom Tower" class="modern-field w-full h-10 px-3 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Energy Rate *</label>
                <div class="relative">
                  <input name="singleRate" type="number" step="0.01" min="0" required placeholder="14.50" class="modern-field w-full h-10 pl-3 pr-16 text-sm font-mono tabular-nums" />
                  <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kWh</span>
                </div>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">Demand Charge *</label>
                <div class="relative">
                  <input name="demandCharge" type="number" step="0.01" min="0" required placeholder="90.00" class="modern-field w-full h-10 pl-3 pr-14 text-sm font-mono tabular-nums" />
                  <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">৳/kW</span>
                </div>
              </div>
              <div class="sm:col-span-2 flex justify-end pt-1">
                <button type="submit" class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl text-white hover:opacity-95 cursor-pointer" style="background-color: var(--brand-accent, #0f766e)">
                  ${ICONS.plus}
                  <span>${isBn ? 'ট্যারিফ যোগ করুন' : 'Add New Tariff'}</span>
                </button>
              </div>
            </form>
          </section>
        </div>

        ${editCatPanelHtml}

        <!-- Existing Tariffs Table -->
        <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-semibold text-slate-900">${isBn ? 'বিদ্যমান মূল্যহার সম্পাদনা' : 'Existing Tariff Schedule'}</h3>
              <p class="text-xs text-slate-500">${isBn ? 'যেকোনো শ্রেণীর এনার্জি রেট বা ডিমান্ড চার্জ পরিবর্তন করুন' : 'Edit rates for any existing consumer class across LT, MT, HT, and EHT'}</p>
            </div>
            <button type="button" id="btn-admin-reset-tariffs" class="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50">
              ${isBn ? 'ডিফল্ট হার ফিরিয়ে আনুন' : 'Reset Default Rates'}
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                  <th class="py-2.5 px-4 text-left font-medium">Code</th>
                  <th class="py-2.5 px-4 text-left font-medium">Tier</th>
                  <th class="py-2.5 px-4 text-left font-medium">Category</th>
                  <th class="py-2.5 px-4 text-left font-medium">Rate Structure</th>
                  <th class="py-2.5 px-4 text-right font-medium">Demand (BDT/kW)</th>
                  <th class="py-2.5 px-4 text-right font-medium">Edit</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${categories
                  .map((c) => {
                    const rateDesc =
                      c.rateType === 'single'
                        ? `Single: ৳${Number(c.singleRate).toFixed(2)}`
                        : c.rateType === 'slab'
                          ? `7 Slabs (৳${c.slabs[0].rate} – ৳${c.slabs[c.slabs.length - 1].rate})`
                          : `Flat ৳${c.todRates.flat} · Off ${c.todRates.offPeak} · Peak ${c.todRates.peak}`;
                    return `
                      <tr class="hover:bg-slate-50/70">
                        <td class="py-2.5 px-4 font-mono font-semibold text-slate-900">${escapeHtml(c.codeEn)}</td>
                        <td class="py-2.5 px-4 font-mono text-slate-600">${escapeHtml(c.tierId)}</td>
                        <td class="py-2.5 px-4 text-slate-800">${escapeHtml(isBn ? c.nameBn : c.nameEn)}</td>
                        <td class="py-2.5 px-4 font-mono text-slate-600">${escapeHtml(rateDesc)}</td>
                        <td class="py-2.5 px-4 text-right font-mono font-medium text-slate-900 tabular-nums">${formatMoney(c.demandCharge, state.lang)}</td>
                        <td class="py-2.5 px-4 text-right">
                          <button type="button" data-admin-edit-tariff="${escapeHtml(c.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100">
                            ${ICONS.edit}
                            <span>${isBn ? 'সম্পাদনা' : 'Edit'}</span>
                          </button>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  } else if (adminTab === 'logs') {
    const q = adminLogQuery.trim().toLowerCase();
    const dateFilter = String(state.adminLogDate || '').trim();
    const filteredLogs = logs.filter((l) => {
      if (dateFilter && !String(l.timestamp || '').startsWith(dateFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        (l.actorEmail || '').toLowerCase().includes(q)
      );
    });

    tabBodyHtml = `
      <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div class="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h3 class="text-base font-semibold text-slate-900">${isBn ? 'সিস্টেম অ্যাক্টিভিটি ও অডিট লগ' : 'System Activity & Audit Logs'}</h3>
            <p class="text-xs text-slate-500 mt-0.5">${isBn ? 'লগইন, বিল হিসাব, ইমেইল, ট্যারিফ এবং অ্যাডমিন পরিবর্তনের সম্পূর্ণ রেকর্ড' : 'Every authentication, calculation, email, tariff edit, and user action recorded in DB'}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2">${ICONS.search}</span>
              <input
                id="admin-log-search"
                type="text"
                value="${escapeHtml(adminLogQuery)}"
                placeholder="${isBn ? 'লগ খুঁজুন...' : 'Filter logs...'}"
                class="modern-field w-44 sm:w-52 h-9 pl-9 pr-3 text-xs text-slate-900"
              />
            </div>
            <div class="w-44">
              ${renderModernDateFieldHtml({
                id: 'admin-log-date-filter',
                value: dateFilter,
                placeholder: isBn ? 'তারিখ ফিল্টার' : 'Filter date',
                lang: state.lang,
                compact: true,
              })}
            </div>
            <button type="button" id="btn-admin-export-sqlite" class="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer">
              ${isBn ? 'SQLite (.sqlite)' : 'Export SQLite'}
            </button>
            <button type="button" id="btn-admin-export-db" class="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer">
              ${isBn ? 'JSON ব্যাকআপ' : 'Backup JSON'}
            </button>
            <button type="button" id="btn-admin-clear-logs" class="h-9 px-3 text-xs font-medium rounded-lg bg-red-50 text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer">
              ${isBn ? 'লগ মুছুন' : 'Clear Logs'}
            </button>
          </div>
        </div>

        <div class="overflow-x-auto max-h-[540px]">
          <table class="w-full text-xs border-collapse">
            <thead class="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th class="py-2.5 px-4 text-left font-medium">Timestamp</th>
                <th class="py-2.5 px-4 text-left font-medium">Actor</th>
                <th class="py-2.5 px-4 text-left font-medium">Action</th>
                <th class="py-2.5 px-4 text-left font-medium">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredLogs
                .map(
                  (l) => `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(new Date(l.timestamp).toLocaleString())}</td>
                  <td class="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">${escapeHtml(l.actorEmail)}</td>
                  <td class="py-2.5 px-4 font-mono font-semibold text-teal-800 whitespace-nowrap">${escapeHtml(l.action)}</td>
                  <td class="py-2.5 px-4 text-slate-700">${escapeHtml(l.details)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  } else if (adminTab === 'design') {
    const notice = state.adminDesignSaved
      ? `<div class="mb-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-800">${
          isBn ? 'সাইটের তথ্য ও ডিজাইন পরিবর্তন প্রয়োগ করা হয়েছে।' : 'Site copy and design updates applied and saved to database.'
        }</div>`
      : '';

    const fontOptions = [
      { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Default)' },
      { value: 'Inter', label: 'Inter' },
      { value: 'Hind Siliguri', label: 'Hind Siliguri (Bengali + Latin)' },
      { value: 'system-ui', label: 'System UI (Sans)' },
      { value: 'Georgia', label: 'Georgia (Serif)' },
      { value: 'JetBrains Mono', label: 'JetBrains Mono (Monospace)' },
    ];
    const currentFontSize = Number(siteConfig.fontSize) || 16;
    const currentRadius = siteConfig.cardRadius || '12px';

    tabBodyHtml = `
      <section class="bg-white border border-slate-200 rounded-xl p-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 mb-6 border-b border-slate-100">
          <div>
            <h3 class="text-base font-semibold text-slate-900">${isBn ? 'ইন-পেজ সাইট ডেটা ও ডিজাইন এডিটর' : 'In-Page Site Data & Design Editor'}</h3>
            <p class="text-xs text-slate-500 mt-0.5">${isBn ? 'পটভূমি, বর্ডার, ফন্ট, ফন্ট সাইজ, ফন্ট রঙ ও সাইটের তথ্য লাইভ পরিবর্তন করুন' : 'Customize whole-site background, surface, border, font color, font family, font size, branding, VAT, and email template'}</p>
          </div>
          <button type="button" id="btn-admin-reset-design" class="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 self-start cursor-pointer whitespace-nowrap">
            ${isBn ? 'ডিফল্ট ডিজাইন ফিরিয়ে আনুন' : 'Reset Theme Defaults'}
          </button>
        </div>

        ${notice}

        <form id="form-admin-site-editor" class="space-y-6">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Brand Wordmark (English)</label>
              <input name="brandNameEn" type="text" required value="${escapeHtml(siteConfig.brandNameEn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Brand Wordmark (Bengali)</label>
              <input name="brandNameBn" type="text" required value="${escapeHtml(siteConfig.brandNameBn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Hero Title (English)</label>
              <input name="heroTitleEn" type="text" required value="${escapeHtml(siteConfig.heroTitleEn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Hero Title (Bengali)</label>
              <input name="heroTitleBn" type="text" required value="${escapeHtml(siteConfig.heroTitleBn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Hero Subtitle (English)</label>
              <input name="heroSubtitleEn" type="text" required value="${escapeHtml(siteConfig.heroSubtitleEn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Hero Subtitle (Bengali)</label>
              <input name="heroSubtitleBn" type="text" required value="${escapeHtml(siteConfig.heroSubtitleBn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Footer Text (English)</label>
              <input name="footerLeftEn" type="text" required value="${escapeHtml(siteConfig.footerLeftEn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-700 mb-1.5">Footer Text (Bengali)</label>
              <input name="footerLeftBn" type="text" required value="${escapeHtml(siteConfig.footerLeftBn)}" class="modern-field w-full h-10 px-3 text-sm text-slate-900" />
            </div>
          </div>

          <div class="pt-6 border-t border-slate-100 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h4 class="text-sm font-semibold text-slate-900">
                ${isBn ? 'রঙ ও থিম প্যালেট' : 'Theme Colors'}
              </h4>
              <p class="text-xs text-slate-500">
                ${isBn ? 'যেকোনো রঙের বক্সে ক্লিক করে স্পেকট্রাম পিকার খুলুন অথবা হেক্স কোড লিখুন' : 'Click any color swatch to open the spectrum picker, or type a hex code'}
              </p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              ${renderModernColorFieldHtml({
                name: 'bgColor',
                id: 'design-bg-input',
                label: isBn ? 'পটভূমির রঙ' : 'Page Background',
                value: siteConfig.bgColor || '#f8fafc',
                swatches: ['#f8fafc', '#f1f5f9', '#f4f4f5', '#f5f5f4', '#eff6ff', '#f0fdfa', '#111827', '#0f172a'],
              })}
              ${renderModernColorFieldHtml({
                name: 'surfaceColor',
                id: 'design-surface-input',
                label: isBn ? 'কার্ড ব্যাকগ্রাউন্ড' : 'Card Surface',
                value: siteConfig.surfaceColor || '#ffffff',
                swatches: ['#ffffff', '#fafafa', '#f8fafc', '#f1f5f9', '#fefce8', '#f0fdfa', '#1e293b', '#18181b'],
              })}
              ${renderModernColorFieldHtml({
                name: 'borderColor',
                id: 'design-border-input',
                label: isBn ? 'বর্ডার রঙ' : 'Border Color',
                value: siteConfig.borderColor || '#e2e8f0',
                swatches: ['#e2e8f0', '#cbd5e1', '#d4d4d8', '#e5e7eb', '#99f6e4', '#bfdbfe', '#334155', '#27272a'],
              })}
              ${renderModernColorFieldHtml({
                name: 'fontColor',
                id: 'design-font-input',
                label: isBn ? 'ফন্ট রঙ' : 'Font / Text Color',
                value: siteConfig.fontColor || '#0f172a',
                swatches: ['#0f172a', '#1e293b', '#18181b', '#111827', '#1f2937', '#334155', '#f8fafc', '#ffffff'],
              })}
              ${renderModernColorFieldHtml({
                name: 'accentColor',
                id: 'design-accent-input',
                label: isBn ? 'প্রাইমারি অ্যাকসেন্ট' : 'Primary Accent',
                value: siteConfig.accentColor || '#0f766e',
                swatches: ['#0f766e', '#047857', '#1d4ed8', '#4338ca', '#b45309', '#be123c', '#0f172a', '#0284c7'],
              })}
            </div>
          </div>

          <div class="pt-6 border-t border-slate-100 space-y-4">
            <h4 class="text-sm font-semibold text-slate-900">
              ${isBn ? 'ফন্ট, ফন্ট সাইজ, রেডিয়াস ও ভ্যাট' : 'Typography, Radius & Tax'}
            </h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'ফন্ট ফ্যামিলি' : 'Site Font Family'}</label>
                <select name="fontFamily" class="modern-field modern-select w-full h-10 px-3 text-sm text-slate-900">
                  ${fontOptions
                    .map(
                      (f) =>
                        `<option value="${escapeHtml(f.value)}" ${siteConfig.fontFamily === f.value ? 'selected' : ''}>${escapeHtml(f.label)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label for="design-font-size-range" class="text-xs font-medium text-slate-700">${isBn ? 'মূল ফন্ট সাইজ' : 'Base Font Size'}</label>
                  <span id="design-font-size-label" class="text-xs font-mono font-semibold text-slate-900 tabular-nums">${currentFontSize}px</span>
                </div>
                <div class="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center gap-3">
                  <span class="text-xs text-slate-400">A</span>
                  <input
                    id="design-font-size-range"
                    name="fontSize"
                    type="range"
                    min="13"
                    max="20"
                    step="1"
                    value="${currentFontSize}"
                    class="modern-range w-full"
                  />
                  <span class="text-sm font-semibold text-slate-600">A</span>
                </div>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'কার্ড কর্নার রেডিয়াস' : 'Card Radius'}</label>
                <input type="hidden" name="cardRadius" id="design-radius-input" value="${escapeHtml(currentRadius)}" />
                <div class="h-10 p-1 rounded-xl border border-slate-200 bg-slate-100/90 grid grid-cols-3 gap-1">
                  ${['6px', '12px', '16px']
                    .map(
                      (rad) => `
                    <button
                      type="button"
                      data-design-radius="${rad}"
                      class="rounded-lg text-xs font-mono font-medium transition-all cursor-pointer tabular-nums ${
                        currentRadius === rad
                          ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }"
                    >${rad}</button>`
                    )
                    .join('')}
                </div>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1.5">${isBn ? 'বাধ্যতামূলক ভ্যাট হার' : 'Mandatory VAT Rate'}</label>
                <div class="relative">
                  <input name="vatPercent" type="number" step="0.1" min="0" max="50" value="${escapeHtml(siteConfig.vatPercent)}" class="modern-field w-full h-10 pl-3 pr-9 text-sm font-mono tabular-nums" title="VAT %" />
                  <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">%</span>
                </div>
              </div>
            </div>
          </div>

          <div class="pt-6 border-t border-slate-100 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-slate-900">
                  ${isBn ? 'বিল ইমেইল টেমপ্লেট' : 'Bill Email Template'}
                </h4>
                <p class="text-xs text-slate-500 mt-0.5">
                  ${isBn ? 'ইমেইলে পাঠানো বিলের বিষয় ও মূল বডি এবং প্লেসহোল্ডার পরিবর্তন করুন' : 'Customize the subject and body template used when sending bills via email'}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button type="button" data-email-tpl-preset="en" class="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                  ${isBn ? 'EN ডিফল্ট লোড' : 'Load EN Default'}
                </button>
                <button type="button" data-email-tpl-preset="bn" class="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                  ${isBn ? 'BN ডিফল্ট লোড' : 'Load BN Default'}
                </button>
              </div>
            </div>

            <div>
              <label for="admin-email-subject-tpl" class="block text-xs font-medium text-slate-700 mb-1.5">
                ${isBn ? 'ইমেইল সাবজেক্ট টেমপ্লেট' : 'Email Subject Template'}
              </label>
              <input
                id="admin-email-subject-tpl"
                name="emailSubjectTemplate"
                type="text"
                required
                value="${escapeHtml(siteConfig.emailSubjectTemplate || '')}"
                class="modern-field w-full h-10 px-3 text-xs font-mono text-slate-900"
              />
            </div>

            <div>
              <label for="admin-email-body-tpl" class="block text-xs font-medium text-slate-700 mb-1.5">
                ${isBn ? 'ইমেইল বডি টেমপ্লেট' : 'Email Body Template'}
              </label>
              <textarea
                id="admin-email-body-tpl"
                name="emailBodyTemplate"
                rows="10"
                required
                class="modern-field w-full px-3.5 py-2.5 text-xs font-mono text-slate-900 leading-relaxed"
              >${escapeHtml(siteConfig.emailBodyTemplate || '')}</textarea>
            </div>

            <div>
              <span class="block text-xs font-medium text-slate-600 mb-2">
                ${isBn ? 'ব্যবহারযোগ্য টেমপ্লেট ভেরিয়েবল (ক্লিক করে বডিতে যোগ করুন):' : 'Click a placeholder variable to insert into Email Body:'}
              </span>
              <div class="flex flex-wrap gap-1.5">
                ${[
                  '{{brandName}}',
                  '{{customerName}}',
                  '{{clientId}}',
                  '{{meterNo}}',
                  '{{billMonth}}',
                  '{{distributorCode}}',
                  '{{distributorName}}',
                  '{{tierName}}',
                  '{{categoryCode}}',
                  '{{categoryName}}',
                  '{{totalKwh}}',
                  '{{breakdown}}',
                  '{{energyCharge}}',
                  '{{baseDemandKw}}',
                  '{{baseDemandCharge}}',
                  '{{demandCharge}}',
                  '{{excessDemandLine}}',
                  '{{meterRentLine}}',
                  '{{vatPercent}}',
                  '{{vatAmount}}',
                  '{{totalPayable}}',
                ]
                  .map(
                    (tok) =>
                      `<button type="button" data-email-tpl-token="${escapeHtml(tok)}" class="px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors cursor-pointer">${escapeHtml(tok)}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="flex justify-end pt-4 border-t border-slate-100">
            <button type="submit" class="px-5 py-2.5 text-sm font-medium rounded-xl text-white hover:opacity-95 transition-opacity cursor-pointer" style="background-color: var(--brand-accent, #0f766e)">
              ${isBn ? 'সাইট ডেটা ও ডিজাইন সংরক্ষণ করুন' : 'Apply & Save Site Changes'}
            </button>
          </div>
        </form>
      </section>
    `;
  }

  return `
    <div class="space-y-6">
      <div class="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <span class="text-teal-700">${ICONS.shield}</span>
          <div>
            <h2 class="text-base font-semibold text-slate-900">
              ${isBn ? 'মাস্টার অ্যাডমিন কন্ট্রোল প্যানেল' : 'Master Admin Panel'}
            </h2>
            <p class="text-xs text-slate-500">
              ${isBn ? 'ট্যারিফ, গ্রাহক অ্যাকাউন্ট, অডিট লগ এবং সাইট ডিজাইন পরিচালনা করুন' : 'Manage retail tariffs, power distributors, user accounts, audit logs, and site appearance'}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          ${tabsHtml}
        </div>
      </div>

      ${tabBodyHtml}
    </div>
  `;
}
