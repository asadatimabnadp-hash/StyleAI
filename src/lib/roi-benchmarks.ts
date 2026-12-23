export interface RoiInputs {
  monthlyOrders: number;
  averageOrderValue: number;
  returnRatePct: number;
  expectedReductionPct: number;
  returnHandlingCost: number;
}

export interface RoiMetrics {
  currentMonthlyReturns: number;
  projectedMonthlyReturns: number;
  projectedReturnRatePct: number;
  returnsAvoidedMonthly: number;
  monthlyRevenueRetained: number;
  monthlyHandlingSaved: number;
  monthlyTotalSaved: number;
  annualTotalSaved: number;
  co2AvoidedKgMonthly: number;
  co2AvoidedTonsAnnual: number;
}

export interface RoiPreset {
  id: string;
  label: string;
  inputs: RoiInputs;
}

export const ROI_PRESETS: RoiPreset[] = [
  {
    id: "boutique",
    label: "Emerging Boutique",
    inputs: {
      monthlyOrders: 1200,
      averageOrderValue: 135,
      returnRatePct: 26,
      expectedReductionPct: 16,
      returnHandlingCost: 13
    }
  },
  {
    id: "midmarket",
    label: "Mid-Market Brand",
    inputs: {
      monthlyOrders: 5000,
      averageOrderValue: 165,
      returnRatePct: 30,
      expectedReductionPct: 18,
      returnHandlingCost: 15
    }
  },
  {
    id: "enterprise",
    label: "Enterprise Retailer",
    inputs: {
      monthlyOrders: 25000,
      averageOrderValue: 190,
      returnRatePct: 32,
      expectedReductionPct: 20,
      returnHandlingCost: 16
    }
  }
];

// Conservative estimate for round-trip parcel transport & repackaging emissions per avoided apparel return
const KG_CO2_PER_AVOIDED_RETURN = 1.8;

export function calculateRoiMetrics(inputs: RoiInputs): RoiMetrics {
  const returnRatio = Math.max(0, Math.min(0.6, inputs.returnRatePct / 100));
  const reductionRatio = Math.max(0, Math.min(0.5, inputs.expectedReductionPct / 100));

  const currentMonthlyReturns = inputs.monthlyOrders * returnRatio;
  const returnsAvoidedMonthly = currentMonthlyReturns * reductionRatio;
  const projectedMonthlyReturns = Math.max(0, currentMonthlyReturns - returnsAvoidedMonthly);
  const projectedReturnRatePct = Math.max(0, inputs.returnRatePct * (1 - reductionRatio));

  const monthlyRevenueRetained = returnsAvoidedMonthly * inputs.averageOrderValue;
  const monthlyHandlingSaved = returnsAvoidedMonthly * inputs.returnHandlingCost;
  const monthlyTotalSaved = monthlyRevenueRetained + monthlyHandlingSaved;
  const annualTotalSaved = monthlyTotalSaved * 12;

  const co2AvoidedKgMonthly = returnsAvoidedMonthly * KG_CO2_PER_AVOIDED_RETURN;
  const co2AvoidedTonsAnnual = (co2AvoidedKgMonthly * 12) / 1000;

  return {
    currentMonthlyReturns: Math.round(currentMonthlyReturns),
    projectedMonthlyReturns: Math.round(projectedMonthlyReturns),
    projectedReturnRatePct: Number(projectedReturnRatePct.toFixed(1)),
    returnsAvoidedMonthly: Math.round(returnsAvoidedMonthly),
    monthlyRevenueRetained: Math.round(monthlyRevenueRetained),
    monthlyHandlingSaved: Math.round(monthlyHandlingSaved),
    monthlyTotalSaved: Math.round(monthlyTotalSaved),
    annualTotalSaved: Math.round(annualTotalSaved),
    co2AvoidedKgMonthly: Math.round(co2AvoidedKgMonthly),
    co2AvoidedTonsAnnual: Number(co2AvoidedTonsAnnual.toFixed(1))
  };
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(amount);
}
