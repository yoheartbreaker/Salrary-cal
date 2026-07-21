// Tax rules module (updated for FY 2026-27)
// - Supports New and Old tax regimes
// - Computes professional tax (Karnataka sample) and monthly TDS (annualizes monthly gross)
// - Configurable: pass deductions/exemptions for more accurate TDS

// Note: This is an estimator. For exact TDS calculations, include employee-specific exemptions (80C, 80D, HRA computations, NPS, etc.)

// --- Professional tax (Karnataka sample) ---
// Prototype uses an average monthly value for professional tax; replace with exact month logic if needed.
const PROFESSIONAL_TAX = {
  compute: function (grossMonthly) {
    if (grossMonthly <= 24999) return 0;
    // Average monthly PT from the 2026 amendment sample: (200 * 10 months + 300 for Feb + 0 for Mar) / 12 = ~216.67
    // Round to nearest integer for payroll
    return Math.round(216.67);
  }
};

// --- Income tax slab definitions for FY 2026-27 ---
// New Regime slabs (FY 2026-27) - as used after Budget announcements
const NEW_REGIME_SLABS = [
  { upto: 400000, rate: 0.00 },
  { upto: 800000, rate: 0.05 },
  { upto: 1200000, rate: 0.10 },
  { upto: 1600000, rate: 0.15 },
  { upto: 2000000, rate: 0.20 },
  { upto: 2400000, rate: 0.25 },
  { upto: Infinity, rate: 0.30 }
];

// Old Regime slabs (individuals < 60) - FY 2026-27 (classical)
const OLD_REGIME_SLABS = [
  { upto: 250000, rate: 0.00 },
  { upto: 500000, rate: 0.05 },
  { upto: 1000000, rate: 0.20 },
  { upto: Infinity, rate: 0.30 }
];

// Surcharge rules (basic implementation)
function computeSurcharge(annualTax, annualIncome) {
  // Use common surcharge slabs (simplified)
  if (annualIncome > 50000000) return annualTax * 0.37; // >5 Cr (rare)
  if (annualIncome > 20000000) return annualTax * 0.25; // >2 Cr <=5 Cr
  if (annualIncome > 10000000) return annualTax * 0.15; // >1 Cr <=2 Cr
  if (annualIncome > 5000000)  return annualTax * 0.10; // >50L <=1Cr
  return 0;
}

// Compute progressive tax from slabs array
function computeProgressiveTax(annualTaxable, slabs) {
  let tax = 0;
  let prev = 0;
  for (const slab of slabs) {
    const top = slab.upto;
    const rate = slab.rate;
    if (annualTaxable > prev) {
      const taxableInSlab = Math.min(annualTaxable, top) - prev;
      tax += taxableInSlab * rate;
      prev = top;
    } else break;
  }
  return tax;
}

// Apply rebate under section 87A (new regime behavior can differ by year). Prototype: 87A upto 12L (new regime) or as per old rules
function applyRebate(annualTax, annualTaxable, regime) {
  // Prototype behaviour:
  // - New regime: rebate available upto taxable income = 12,00,000 (per sources)
  // - Old regime: rebate is as per law (older: upto 5L or 3.5L historically) — for safety, apply new-regime 87A when regime === 'new' and taxable <= 1200000
  if (regime === 'new' && annualTaxable <= 1200000) {
    return Math.max(0, Math.min(annualTax, 60000)); // rebate capped - example implementation
  }
  // else no rebate applied in prototype
  return 0;
}

function round2(x){ return Math.round(x); }

// Exported API
module.exports = {
  // Compute professional tax (monthly)
  computeProfessionalTax: function (grossMonthly) {
    return PROFESSIONAL_TAX.compute(grossMonthly);
  },

  // Compute monthly TDS
  // Inputs:
  //  - grossMonthly: number
  //  - opts: object {
  //      regime: 'new' | 'old' (default: 'new'),
  //      annualDeductions: number (total annual deductions like 80C etc.),
  //      standardDeduction: number (e.g., 75000 for new regime salary standard deduction if applicable),
  //      taxableExemptions: number (other exemptions to subtract)
  //    }
  computeMonthlyTds: function (grossMonthly, opts = {}) {
    const regime = opts.regime || 'new';
    const annualDeductions = Number(opts.annualDeductions || 0);
    const standardDeduction = Number(opts.standardDeduction || 0); // e.g., 75000 or 50000
    const taxableExemptions = Number(opts.taxableExemptions || 0); // HRA exemption computed separately if needed

    const annualGross = grossMonthly * 12;

    // For salaried: apply standard deduction first (if provided)
    let annualTaxableIncome;
    if (regime === 'new') {
      // New regime generally does not allow 80C etc.; but some allowances/deductions still apply (NPS, employer contribution). Use passed annualDeductions.
      annualTaxableIncome = Math.max(0, annualGross - standardDeduction - taxableExemptions - annualDeductions);
    } else {
      // Old regime: allow deductions (80C etc.)
      annualTaxableIncome = Math.max(0, annualGross - standardDeduction - taxableExemptions - annualDeductions);
    }

    // Pick slab set
    const slabs = (regime === 'new') ? NEW_REGIME_SLABS : OLD_REGIME_SLABS;

    // Compute annual tax progressive
    let annualTax = computeProgressiveTax(annualTaxableIncome, slabs);

    // Compute surcharge
    const surcharge = computeSurcharge(annualTax, annualTaxableIncome);
    annualTax += surcharge;

    // Cess @ 4%
    const cess = annualTax * 0.04;
    annualTax += cess;

    // Apply rebate (section 87A) prototype (adjustable)
    const rebate = applyRebate(annualTax, annualTaxableIncome, regime);
    annualTax = Math.max(0, annualTax - rebate);

    // Monthly TDS estimate (simple division)
    const monthlyTds = annualTax / 12;

    return round2(monthlyTds);
  },

  // Utility: update slab sets at runtime (if you want to call from server)
  updateSlabs: function (newSlabsNewRegime, newSlabsOldRegime) {
    if (Array.isArray(newSlabsNewRegime)) {
      NEW_REGIME_SLABS.length = 0;
      newSlabsNewRegime.forEach(s => NEW_REGIME_SLABS.push(s));
    }
    if (Array.isArray(newSlabsOldRegime)) {
      OLD_REGIME_SLABS.length = 0;
      newSlabsOldRegime.forEach(s => OLD_REGIME_SLABS.push(s));
    }
  }
};
