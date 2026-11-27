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

export function calculateProgressiveSlabs(totalUnits) {
  if (totalUnits <= 0) {
    return { isLifeline: false, items: [], energyCharge: 0 };
  }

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
    const slab = LT_A_SLABS[step.slabIndex];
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
    const slabResult = calculateProgressiveSlabs(units);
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
  const vatAmount = inputs.includeVat ? round2(vatBase * 0.05) : 0;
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
