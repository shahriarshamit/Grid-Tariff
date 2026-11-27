import { LT_A_SLABS } from './tariffs.js';

export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round4(n) {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function parseNonNegative(value) {
  const num = parseFloat(value);
  if (Number.isNaN(num) || num < 0) return 0;
  return num;
}

export function computePairUnits(pair, inputMode, fieldKey, labelEn, labelBn, errors) {
  if (inputMode === 'direct') {
    const raw = String(pair.directUnits || '').trim();
    if (raw === '') return 0;
    const val = parseFloat(raw);
    if (Number.isNaN(val) || val < 0) {
      errors.push({
        field: fieldKey,
        messageEn: `${labelEn} units cannot be negative.`,
        messageBn: `${labelBn} ইউনিট ঋণাত্মক হতে পারবে না।`,
      });
      return 0;
    }
    return val;
  }

  const prevRaw = String(pair.previous || '').trim();
  const currRaw = String(pair.current || '').trim();
  if (prevRaw === '' && currRaw === '') return 0;

  const prev = parseFloat(prevRaw || '0');
  const curr = parseFloat(currRaw || '0');

  if (Number.isNaN(prev) || prev < 0 || Number.isNaN(curr) || curr < 0) {
    errors.push({
      field: fieldKey,
      messageEn: `${labelEn} meter readings must be non-negative numbers.`,
      messageBn: `${labelBn} মিটার রিডিং শূন্য বা ধনাত্মক সংখ্যা হতে হবে।`,
    });
    return 0;
  }

  if (currRaw !== '' && curr < prev) {
    errors.push({
      field: fieldKey,
      messageEn: `${labelEn}: Current reading (${curr}) cannot be less than previous reading (${prev}).`,
      messageBn: `${labelBn}: বর্তমান রিডিং (${curr}) পূর্ববর্তী রিডিং (${prev}) থেকে কম হতে পারবে না।`,
    });
    return 0;
  }

  return currRaw === '' ? 0 : Math.max(0, curr - prev);
}

export function calculateProgressiveSlabs(totalUnits, slabs = LT_A_SLABS) {
  if (totalUnits <= 0) {
    return { isLifeline: false, items: [], energyCharge: 0 };
  }

  const activeSlabs = Array.isArray(slabs) && slabs.length >= 7 ? slabs : LT_A_SLABS;

  const stepBoundaries = [
    {
      slabIndex: 0,
      capacity: 50,
      rangeText: '0–50',
      labelEn: 'Lifeline: 00–50 units',
      labelBn: 'লাইফ লাইন: ০০-৫০ ইউনিট',
    },
    {
      slabIndex: 1,
      capacity: 25,
      rangeText: '51–75',
      labelEn: '1st Step (00–75): 51–75 units',
      labelBn: 'প্রথম ধাপ (০০-৭৫): ৫১ থেকে ৭৫ ইউনিট',
    },
    {
      slabIndex: 2,
      capacity: 125,
      rangeText: '76–200',
    },
    {
      slabIndex: 3,
      capacity: 100,
      rangeText: '201–300',
    },
    {
      slabIndex: 4,
      capacity: 100,
      rangeText: '301–400',
    },
    {
      slabIndex: 5,
      capacity: 200,
      rangeText: '401–600',
    },
    {
      slabIndex: 6,
      capacity: Infinity,
      rangeText: '601+',
    },
  ];

  let remaining = totalUnits;
  const items = [];
  let energyCharge = 0;

  for (const step of stepBoundaries) {
    if (remaining <= 0) break;
    const slab = activeSlabs[step.slabIndex];
    const sliceUnits =
      step.capacity === Infinity ? remaining : Math.min(remaining, step.capacity);
    const amount = round2(sliceUnits * slab.rate);
    items.push({
      id: slab.id,
      labelEn: step.labelEn || slab.labelEn,
      labelBn: step.labelBn || slab.labelBn,
      units: sliceUnits,
      rate: slab.rate,
      amount,
      rangeText: step.rangeText,
    });
    energyCharge = round2(energyCharge + amount);
    remaining = round4(remaining - sliceUnits);
  }

  return {
    isLifeline: totalUnits <= 50,
    items,
    energyCharge,
  };
}

export function calculateElectricityBill(inputs) {
  const errors = [];
  const { category, inputMode, todMode } = inputs;

  let totalUnits = 0;
  let energyCharge = 0;
  let breakdown = [];
  let isLifelineApplied = false;

  if (category.rateType === 'slab') {
    const units = computePairUnits(
      inputs.flatReading,
      inputMode,
      'flat',
      'Meter',
      'মিটার',
      errors
    );
    totalUnits = units;
    const slabResult = calculateProgressiveSlabs(units, category.slabs);
    breakdown = slabResult.items;
    energyCharge = slabResult.energyCharge;
    isLifelineApplied = slabResult.isLifeline;
  } else if (category.rateType === 'single') {
    const units = computePairUnits(
      inputs.flatReading,
      inputMode,
      'flat',
      'Meter',
      'মিটার',
      errors
    );
    totalUnits = units;
    const rate = category.singleRate || 0;
    energyCharge = round2(units * rate);
    if (units > 0) {
      breakdown = [
        {
          id: 'single',
          labelEn: 'Standard Energy Charge',
          labelBn: 'সাধারণ এনার্জি চার্জ',
          units,
          rate,
          amount: energyCharge,
        },
      ];
    }
  } else if (category.rateType === 'tod' && category.todRates) {
    if (todMode === 'flat') {
      const units = computePairUnits(
        inputs.flatReading,
        inputMode,
        'flat',
        'Flat Meter',
        'ফ্ল্যাট মিটার',
        errors
      );
      totalUnits = units;
      const rate = category.todRates.flat;
      energyCharge = round2(units * rate);
      if (units > 0) {
        breakdown = [
          {
            id: 'flat',
            labelEn: 'Flat Rate',
            labelBn: 'ফ্ল্যাট রেট',
            units,
            rate,
            amount: energyCharge,
          },
        ];
      }
    } else {
      const offPeakUnits = computePairUnits(
        inputs.offPeakReading,
        inputMode,
        'offPeak',
        'Off-Peak',
        'অফ পিক',
        errors
      );
      const superOffPeakUnits =
        category.todRates.superOffPeak !== undefined
          ? computePairUnits(
              inputs.superOffPeakReading,
              inputMode,
              'superOffPeak',
              'Super Off-Peak',
              'সুপার অফ পিক',
              errors
            )
          : 0;
      const peakUnits = computePairUnits(
        inputs.peakReading,
        inputMode,
        'peak',
        'Peak',
        'পিক',
        errors
      );

      totalUnits = round4(offPeakUnits + superOffPeakUnits + peakUnits);

      if (offPeakUnits > 0) {
        const amt = round2(offPeakUnits * category.todRates.offPeak);
        breakdown.push({
          id: 'offPeak',
          labelEn: 'Off-Peak Hours',
          labelBn: 'অফ পিক সময়ে',
          units: offPeakUnits,
          rate: category.todRates.offPeak,
          amount: amt,
        });
        energyCharge = round2(energyCharge + amt);
      }

      if (category.todRates.superOffPeak !== undefined && superOffPeakUnits > 0) {
        const amt = round2(superOffPeakUnits * category.todRates.superOffPeak);
        breakdown.push({
          id: 'superOffPeak',
          labelEn: 'Super Off-Peak Hours',
          labelBn: 'সুপার অফ পিক সময়ে',
          units: superOffPeakUnits,
          rate: category.todRates.superOffPeak,
          amount: amt,
        });
        energyCharge = round2(energyCharge + amt);
      }

      if (peakUnits > 0) {
        const amt = round2(peakUnits * category.todRates.peak);
        breakdown.push({
          id: 'peak',
          labelEn: 'Peak Hours',
          labelBn: 'পিক সময়ে',
          units: peakUnits,
          rate: category.todRates.peak,
          amount: amt,
        });
        energyCharge = round2(energyCharge + amt);
      }
    }
  }

  const loadKw = parseNonNegative(inputs.sanctionedLoadKw);
  const demandMode = inputs.demandMode === 'mdi' ? 'mdi' : 'sanctioned';
  const recordedMdKw = parseNonNegative(inputs.recordedMaxDemandKw);
  const demandFloorPercent = parseNonNegative(inputs.demandFloorPercent) || 80;
  const floorKw = round4(loadKw * (demandFloorPercent / 100));

  let baseDemandKw = loadKw;
  let excessDemandKw = 0;
  let baseDemandCharge = round2(loadKw * category.demandCharge);
  let excessDemandCharge = 0;

  if (demandMode === 'mdi') {
    const effectiveDemandKw = Math.max(recordedMdKw, floorKw);
    if (loadKw > 0 && recordedMdKw > loadKw) {
      baseDemandKw = loadKw;
      excessDemandKw = round4(recordedMdKw - loadKw);
      baseDemandCharge = round2(baseDemandKw * category.demandCharge);
      excessDemandCharge = round2(excessDemandKw * category.demandCharge * 2);
    } else {
      baseDemandKw = effectiveDemandKw;
      excessDemandKw = 0;
      baseDemandCharge = round2(baseDemandKw * category.demandCharge);
      excessDemandCharge = 0;
    }
  }

  const demandCharge = round2(baseDemandCharge + excessDemandCharge);
  const tariffSubtotal = round2(energyCharge + demandCharge);
  const meterRentAmount = round2(parseNonNegative(inputs.meterRent));
  const vatBase = round2(tariffSubtotal + meterRentAmount);
  const vatRate = inputs.vatPercent !== undefined ? parseNonNegative(inputs.vatPercent) / 100 : 0.05;
  const vatAmount = round2(vatBase * vatRate);
  const grandTotal = round2(vatBase + vatAmount);

  const effectiveEnergyRate = totalUnits > 0 ? energyCharge / totalUnits : 0;
  const effectiveAllInRate = totalUnits > 0 ? grandTotal / totalUnits : 0;

  return {
    isValid: errors.length === 0,
    validationErrors: errors,
    totalUnits,
    energyCharge,
    demandMode,
    sanctionedLoadKw: loadKw,
    recordedMdKw,
    demandFloorPercent,
    floorKw,
    baseDemandKw,
    excessDemandKw,
    baseDemandCharge,
    excessDemandCharge,
    demandCharge,
    tariffSubtotal,
    meterRentAmount,
    vatBase,
    vatAmount,
    grandTotal,
    effectiveEnergyRate,
    effectiveAllInRate,
    isLifelineApplied,
    breakdown,
  };
}

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value) {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)]);
}

export function formatMoney(amount, lang) {
  const formatted = Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return lang === 'bn' ? `৳${toBengaliDigits(formatted)}` : `৳${formatted}`;
}

export function formatNumber(num, lang, decimals = 2) {
  const n = Number(num);
  const formatted = n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  });
  return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatBillDateTime(val, lang = 'en') {
  if (!val) return '';
  const str = String(val).trim();
  const ym = str.match(/^(\d{4})-(\d{2})/);
  if (ym) {
    const year = Number(ym[1]);
    const monthIndex = Number(ym[2]) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      const localMonthDate = new Date(year, monthIndex, 1);
      return localMonthDate.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'long',
      });
    }
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'long',
  });
}

function applyEmailTemplate(template, vars) {
  return String(template || '')
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
      Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key] ?? '') : ''
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatBillForEmail({
  distributor,
  tier,
  category,
  result,
  billMonth,
  clientId,
  meterNo,
  userName,
  vatPercent = 5,
  siteConfig = null,
  lang = 'en',
}) {
  const isBn = lang === 'bn';
  const period = billMonth
    ? formatBillDateTime(billMonth, lang)
    : formatBillDateTime(new Date().toISOString().slice(0, 7), lang);

  const brandName = isBn
    ? siteConfig?.brandNameBn || 'GridTariff'
    : siteConfig?.brandNameEn || 'GridTariff';
  const distributorCode = isBn ? distributor.codeBn : distributor.codeEn;
  const distributorName = isBn ? distributor.nameBn : distributor.nameEn;
  const tierName = isBn ? tier.nameBn || tier.id : tier.nameEn || tier.id;
  const categoryCode = isBn ? category.codeBn : category.codeEn;
  const categoryName = isBn ? category.nameBn : category.nameEn;

  const breakdownText =
    Array.isArray(result.breakdown) && result.breakdown.length > 0
      ? result.breakdown
          .map(
            (b) =>
              `${isBn ? b.labelBn : b.labelEn}: ${b.units} kWh x BDT ${Number(b.rate).toFixed(2)} = BDT ${Number(b.amount).toFixed(2)}`
          )
          .join('\n')
      : isBn
        ? 'কোনো ইউনিট ব্যয় প্রযোজ্য নয়'
        : 'No energy units recorded';

  const baseDemandKw = result.baseDemandKw ?? result.sanctionedLoadKw ?? 0;
  const baseDemandCharge = Number(result.baseDemandCharge ?? result.demandCharge ?? 0);
  const excessDemandKw = Number(result.excessDemandKw || 0);
  const excessDemandCharge = Number(result.excessDemandCharge || 0);
  const meterRentAmount = Number(result.meterRentAmount || 0);

  const vars = {
    brandName,
    customerName: userName || (isBn ? 'অতিথি গ্রাহক' : 'Guest Subscriber'),
    clientId: clientId || '—',
    meterNo: meterNo || '—',
    billMonth: period,
    distributorCode,
    distributorName,
    tierName,
    categoryCode,
    categoryName,
    totalKwh: String(result.totalUnits ?? 0),
    breakdown: breakdownText,
    energyCharge: Number(result.energyCharge || 0).toFixed(2),
    baseDemandKw: String(baseDemandKw),
    baseDemandCharge: baseDemandCharge.toFixed(2),
    demandCharge: Number(result.demandCharge || baseDemandCharge).toFixed(2),
    excessDemandLine:
      excessDemandKw > 0
        ? `${isBn ? 'অতিরিক্ত চাহিদা জরিমানা (২×)' : 'Excess Demand Penalty (2x)'} (${excessDemandKw} kW): BDT ${excessDemandCharge.toFixed(2)}`
        : '',
    meterRent: meterRentAmount.toFixed(2),
    meterRentLine:
      meterRentAmount > 0
        ? `${isBn ? 'মিটার ভাড়া' : 'Meter Rent'}: BDT ${meterRentAmount.toFixed(2)}`
        : '',
    vatPercent: String(vatPercent),
    vatAmount: Number(result.vatAmount || 0).toFixed(2),
    totalPayable: Number(result.grandTotal || 0).toFixed(2),
  };

  const defaultSubject = isBn
    ? 'বিদ্যুৎ বিল বিবরণী ({{billMonth}}) — {{distributorCode}} / {{categoryCode}}'
    : 'Electricity Bill Statement ({{billMonth}}) — {{distributorCode}} / {{categoryCode}}';

  const defaultBody = isBn
    ? `=== {{brandName}} বিদ্যুৎ বিল বিবরণী ===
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
    : `=== {{brandName}} ELECTRICITY BILL STATEMENT ===
Subscriber: {{customerName}}
Client ID: {{clientId}}
Meter No: {{meterNo}}
Billing Month: {{billMonth}}
Distributor: {{distributorName}} ({{distributorCode}})
Voltage Tier: {{tierName}}
Consumer Class: {{categoryCode}} - {{categoryName}}

Total Consumed Units: {{totalKwh}} kWh
--- Breakdown ---
{{breakdown}}
Energy Charge Subtotal: BDT {{energyCharge}}
Demand Charge ({{baseDemandKw}} kW): BDT {{baseDemandCharge}}
{{excessDemandLine}}
{{meterRentLine}}
VAT ({{vatPercent}}%): BDT {{vatAmount}}
----------------------------------
TOTAL PAYABLE BILL: BDT {{totalPayable}}`;

  const subjectTpl = String(siteConfig?.emailSubjectTemplate || '').trim() || defaultSubject;
  const bodyTpl = String(siteConfig?.emailBodyTemplate || '').trim() || defaultBody;

  const subject = applyEmailTemplate(subjectTpl, vars).replace(/\n+/g, ' ');
  const rawBody = applyEmailTemplate(bodyTpl, vars);
  const body = rawBody
    .split('\n')
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n');

  return { subject, body };
}

