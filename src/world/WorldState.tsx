import { createContext, type ReactNode, useContext, useMemo, useState } from "react";

export type RevenueScenario = "conservative" | "baseline" | "aggressive";
export type PaymentMonths = 1 | 3 | 6;
export type PaymentStructure = "upfront" | "emi" | "lockout";
export type ProjectionRange = 3 | 6 | 12;
export type BillingFrequency = "monthly" | "annual";
export type LockInPeriod = 0 | 6 | 12;

type WorldStateValue = {
  decisionPath: "act" | "ahead";
  setDecisionPath: (value: "act" | "ahead") => void;
  purchaseName: string;
  setPurchaseName: (value: string) => void;
  purchaseCost: number;
  setPurchaseCost: (value: number) => void;
  alternativeCost: number;
  setAlternativeCost: (value: number) => void;
  liquidCash: number;
  setLiquidCash: (value: number) => void;
  monthlyIncome: number;
  setMonthlyIncome: (value: number) => void;
  paymentStructure: PaymentStructure;
  setPaymentStructure: (value: PaymentStructure) => void;
  paymentMonths: PaymentMonths;
  setPaymentMonths: (value: PaymentMonths) => void;
  savingsAllocation: number;
  setSavingsAllocation: (value: number) => void;
  projectionRange: ProjectionRange;
  setProjectionRange: (value: ProjectionRange) => void;
  selectedMonth: number;
  setSelectedMonth: (value: number) => void;
  safetyBuffer: number;
  studentProjection: number[];
  baselineProjection: number[];
  delayedProjection: number[];
  alternativeProjection: number[];
  student: {
    monthlyPayment: number;
    projectedLiquid: number;
    goalDelayMonths: number;
    delayedGoalMonths: number;
    alternativeGoalMonths: number;
    safetyBreachMonth: number | null;
  };
  allocations: {
    savings: number;
    travel: number;
    emergency: number;
  };
  commitmentName: string;
  setCommitmentName: (value: string) => void;
  recurringCost: number;
  setRecurringCost: (value: number) => void;
  billingFrequency: BillingFrequency;
  setBillingFrequency: (value: BillingFrequency) => void;
  contractDuration: number;
  setContractDuration: (value: number) => void;
  lockInPeriod: LockInPeriod;
  setLockInPeriod: (value: LockInPeriod) => void;
  terminationPenalty: number;
  setTerminationPenalty: (value: number) => void;
  fixedOverhead: number;
  setFixedOverhead: (value: number) => void;
  lowestMonthlyRevenue: number;
  setLowestMonthlyRevenue: (value: number) => void;
  averageRevenue: number;
  setAverageRevenue: (value: number) => void;
  operationalCash: number;
  setOperationalCash: (value: number) => void;
  hourlyRate: number;
  setHourlyRate: (value: number) => void;
  retainerValue: number;
  setRetainerValue: (value: number) => void;
  revenueScenario: RevenueScenario;
  setRevenueScenario: (value: RevenueScenario) => void;
  businessProjection: number[];
  business: {
    monthlyRevenue: number;
    monthlyCommitment: number;
    monthlyNet: number;
    runway: number;
    breakEvenHours: number;
    additionalRetainers: number;
    liability: number;
    fcr: number;
    risk: "low" | "moderate" | "high" | "unavailable";
    reserveBreachMonth: number | null;
  };
};

const WorldState = createContext<WorldStateValue | null>(null);
const LIVING_COST_ASSUMPTION = 18000;
const BUSINESS_RESERVE = 50000;

function purchaseImpact(
  month: number,
  cost: number,
  structure: PaymentStructure,
  duration: PaymentMonths,
  delayMonths = 0,
) {
  if (month < delayMonths) return 0;
  const paymentMonth = month - delayMonths;
  if (structure === "upfront") return cost;
  if (structure === "lockout") return paymentMonth <= duration ? cost : 0;
  return Math.min(duration, paymentMonth + 1) * (cost / duration);
}

export function FinancialWorldProvider({ children }: { children: ReactNode }) {
  const [decisionPath, setDecisionPath] = useState<"act" | "ahead">("ahead");
  const [purchaseName, setPurchaseName] = useState("Laptop upgrade");
  const [purchaseCost, setPurchaseCost] = useState(48000);
  const [alternativeCost, setAlternativeCost] = useState(36000);
  const [liquidCash, setLiquidCash] = useState(120000);
  const [monthlyIncome, setMonthlyIncome] = useState(26000);
  const [paymentStructure, setPaymentStructure] = useState<PaymentStructure>("emi");
  const [paymentMonths, setPaymentMonths] = useState<PaymentMonths>(6);
  const [savingsAllocation, setSavingsAllocation] = useState(3000);
  const [projectionRange, setProjectionRange] = useState<ProjectionRange>(12);
  const [selectedMonth, setSelectedMonth] = useState(6);

  const [commitmentName, setCommitmentName] = useState("Creative software stack");
  const [recurringCost, setRecurringCost] = useState(6500);
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>("monthly");
  const [contractDuration, setContractDuration] = useState(6);
  const [lockInPeriod, setLockInPeriod] = useState<LockInPeriod>(6);
  const [terminationPenalty, setTerminationPenalty] = useState(8000);
  const [fixedOverhead, setFixedOverhead] = useState(30000);
  const [lowestMonthlyRevenue, setLowestMonthlyRevenue] = useState(40000);
  const [averageRevenue, setAverageRevenue] = useState(80000);
  const [operationalCash, setOperationalCash] = useState(240000);
  const [hourlyRate, setHourlyRate] = useState(850);
  const [retainerValue, setRetainerValue] = useState(12000);
  const [revenueScenario, setRevenueScenario] = useState<RevenueScenario>("baseline");

  const value = useMemo<WorldStateValue>(() => {
    const safetyBuffer = 5000;
    const monthlySurplus = monthlyIncome - LIVING_COST_ASSUMPTION - savingsAllocation;
    const baselineProjection = Array.from(
      { length: 13 },
      (_, month) => liquidCash + month * monthlySurplus,
    );
    const makeStudentProjection = (cost: number, delayMonths = 0) =>
      baselineProjection.map((balance, month) =>
        Math.round(
          balance - purchaseImpact(month, cost, paymentStructure, paymentMonths, delayMonths),
        ),
      );
    const studentProjection = makeStudentProjection(purchaseCost);
    const delayedProjection = makeStudentProjection(purchaseCost, 2);
    const alternativeProjection = makeStudentProjection(alternativeCost);
    const monthlyPayment = paymentStructure === "emi" ? purchaseCost / paymentMonths : purchaseCost;
    const goalDelayMonths = Math.max(
      0,
      (baselineProjection[12] - studentProjection[12]) / Math.max(1, savingsAllocation),
    );
    const delayedGoalMonths = Math.max(
      0,
      (baselineProjection[12] - delayedProjection[12]) / Math.max(1, savingsAllocation),
    );
    const alternativeGoalMonths = Math.max(
      0,
      (baselineProjection[12] - alternativeProjection[12]) / Math.max(1, savingsAllocation),
    );
    const safetyBreach = studentProjection.findIndex((balance) => balance < safetyBuffer);

    const availableAfterDecision = Math.max(0, monthlyIncome - monthlyPayment);
    const emergency = Math.max(8, Math.min(58, 42 - purchaseCost / 4200));
    const travel = Math.max(8, Math.min(50, 28 + availableAfterDecision / 1800));
    const savings = Math.max(8, 100 - emergency - travel + savingsAllocation / 1200);
    const allocationTotal = savings + travel + emergency;

    const monthlyCommitment = billingFrequency === "annual" ? recurringCost / 12 : recurringCost;
    const scenarioMultiplier =
      revenueScenario === "conservative" ? 0.7 : revenueScenario === "aggressive" ? 1.2 : 1;
    const monthlyRevenue = averageRevenue * scenarioMultiplier;
    const projectedFixedOverhead = fixedOverhead + monthlyCommitment;
    const monthlyNet = monthlyRevenue - projectedFixedOverhead;
    const businessProjection = Array.from(
      { length: 13 },
      (_, month) => operationalCash + month * monthlyNet,
    );
    const negativeMonth = businessProjection.findIndex((balance) => balance < 0);
    const runway =
      negativeMonth > -1
        ? Math.max(0, negativeMonth)
        : monthlyNet >= 0
          ? 12
          : Math.min(12, operationalCash / Math.max(1, Math.abs(monthlyNet)));
    const fcr =
      lowestMonthlyRevenue > 0 ? projectedFixedOverhead / lowestMonthlyRevenue : Number.NaN;
    const risk = Number.isNaN(fcr)
      ? "unavailable"
      : fcr < 0.3
        ? "low"
        : fcr <= 0.5
          ? "moderate"
          : "high";
    const reserveBreach = businessProjection.findIndex((balance) => balance < BUSINESS_RESERVE);
    const lockedMonths = Math.min(contractDuration, lockInPeriod || contractDuration);

    return {
      decisionPath,
      setDecisionPath,
      purchaseName,
      setPurchaseName,
      purchaseCost,
      setPurchaseCost,
      alternativeCost,
      setAlternativeCost,
      liquidCash,
      setLiquidCash,
      monthlyIncome,
      setMonthlyIncome,
      paymentStructure,
      setPaymentStructure,
      paymentMonths,
      setPaymentMonths,
      savingsAllocation,
      setSavingsAllocation,
      projectionRange,
      setProjectionRange,
      selectedMonth,
      setSelectedMonth,
      safetyBuffer,
      studentProjection,
      baselineProjection,
      delayedProjection,
      alternativeProjection,
      student: {
        monthlyPayment,
        projectedLiquid: studentProjection[Math.min(selectedMonth, 12)],
        goalDelayMonths,
        delayedGoalMonths,
        alternativeGoalMonths,
        safetyBreachMonth: safetyBreach > -1 ? safetyBreach : null,
      },
      allocations: {
        savings: (savings / allocationTotal) * 100,
        travel: (travel / allocationTotal) * 100,
        emergency: (emergency / allocationTotal) * 100,
      },
      commitmentName,
      setCommitmentName,
      recurringCost,
      setRecurringCost,
      billingFrequency,
      setBillingFrequency,
      contractDuration,
      setContractDuration,
      lockInPeriod,
      setLockInPeriod,
      terminationPenalty,
      setTerminationPenalty,
      fixedOverhead,
      setFixedOverhead,
      lowestMonthlyRevenue,
      setLowestMonthlyRevenue,
      averageRevenue,
      setAverageRevenue,
      operationalCash,
      setOperationalCash,
      hourlyRate,
      setHourlyRate,
      retainerValue,
      setRetainerValue,
      revenueScenario,
      setRevenueScenario,
      businessProjection,
      business: {
        monthlyRevenue,
        monthlyCommitment,
        monthlyNet,
        runway,
        breakEvenHours: hourlyRate > 0 ? monthlyCommitment / hourlyRate : 0,
        additionalRetainers: retainerValue > 0 ? monthlyCommitment / retainerValue : 0,
        liability: monthlyCommitment * lockedMonths + (lockInPeriod > 0 ? terminationPenalty : 0),
        fcr,
        risk,
        reserveBreachMonth: reserveBreach > -1 ? reserveBreach : null,
      },
    };
  }, [
    alternativeCost,
    averageRevenue,
    billingFrequency,
    commitmentName,
    contractDuration,
    decisionPath,
    fixedOverhead,
    hourlyRate,
    liquidCash,
    lockInPeriod,
    lowestMonthlyRevenue,
    monthlyIncome,
    operationalCash,
    paymentMonths,
    paymentStructure,
    projectionRange,
    purchaseCost,
    purchaseName,
    recurringCost,
    retainerValue,
    revenueScenario,
    savingsAllocation,
    selectedMonth,
    terminationPenalty,
  ]);

  return <WorldState.Provider value={value}>{children}</WorldState.Provider>;
}

export function useFinancialWorld() {
  const value = useContext(WorldState);
  if (!value) throw new Error("useFinancialWorld must be used inside FinancialWorldProvider");
  return value;
}

export const formatRupees = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
