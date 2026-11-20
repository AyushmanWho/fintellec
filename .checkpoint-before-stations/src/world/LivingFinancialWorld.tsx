import { useRef, useState } from "react";
import { useCinematicMotion } from "../motion/CinematicMotion";
import { BusinessRunwayScene } from "./scenes/BusinessRunwayScene";
import { DecisionPathScene } from "./scenes/DecisionPathScene";
import { IntelligenceScene } from "./scenes/IntelligenceScene";
import { StudentAllocationScene } from "./scenes/StudentAllocationScene";
import { WorldCanvas } from "./WorldCanvas";
import {
  BUSINESS_PRESETS,
  FinancialWorldProvider,
  formatRupees,
  type PaymentMonths,
  type PaymentStructure,
  type ProjectionRange,
  type RevenueScenario,
  type BillingFrequency,
  type LockInPeriod,
  STUDENT_PRESETS,
  useFinancialWorld,
} from "./WorldState";

function RangeControl({
  label,
  value,
  displayValue,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="world-range">
      <span>{label}</span>
      <strong>{displayValue}</strong>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function TextControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="world-text-control">
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function DecisionSection() {
  const { decisionPath, setDecisionPath, purchaseCost, student } = useFinancialWorld();
  return (
    <section
      className="world-scene-section decision-world"
      id="decision-world"
      data-motion-section="decision"
    >
      <div className="world-copy" data-motion-reveal>
        <p className="section-kicker">01 · One choice, many tomorrows</p>
        <h2>Every decision moves something.</h2>
        <p className="world-intro">
          One decision leaves a single origin, then changes the direction of everything that
          follows. Select a branch below to inspect its downstream trajectory.
        </p>
        <div className="decision-ledger-card" aria-live="polite">
          <div>
            <span>Selected Branch</span>
            <strong>{decisionPath === "act" ? "Path A · Act Now" : "Path B · Think Ahead"}</strong>
          </div>
          <div>
            <span>Illustrative Outlay</span>
            <strong>{formatRupees(purchaseCost)}</strong>
          </div>
          <div>
            <span>Goal Timeline Impact</span>
            <strong className="mint-ink">
              {decisionPath === "act"
                ? `+${student.goalDelayMonths.toFixed(1)} mo`
                : `+${student.delayedGoalMonths.toFixed(1)} mo`}
            </strong>
          </div>
        </div>
      </div>
      <div className="path-labels" aria-label="Decision paths">
        <button
          className={decisionPath === "act" ? "active" : ""}
          aria-pressed={decisionPath === "act"}
          onClick={() => setDecisionPath("act")}
        >
          <span>Path A</span>
          <strong>Act now</strong>
          <small>Make the purchase today.</small>
        </button>
        <button
          className={decisionPath === "ahead" ? "active" : ""}
          aria-pressed={decisionPath === "ahead"}
          onClick={() => setDecisionPath("ahead")}
        >
          <span>Path B</span>
          <strong>Think ahead</strong>
          <small>Explore what delaying the decision could change.</small>
        </button>
      </div>
    </section>
  );
}

export function IntelligenceSection() {
  const {
    purchaseCost,
    setPurchaseCost,
    selectedMonth,
    setSelectedMonth,
    projectionRange,
    setProjectionRange,
    safetyBuffer,
    student,
    studentProjection,
    baselineProjection,
  } = useFinancialWorld();
  const visibleMonth = Math.min(selectedMonth, projectionRange);
  const baseline = baselineProjection[visibleMonth];
  const simulated = studentProjection[visibleMonth];

  return (
    <section
      className="world-scene-section intelligence-world"
      id="intelligence-world"
      data-motion-section="intelligence"
    >
      <div className="world-copy world-copy--right" data-motion-reveal>
        <p className="section-kicker">02 · Financial intelligence</p>
        <h2>See the decisions before you make them.</h2>
        <p className="world-intro">
          Move through the next twelve months. The fresh mint trajectory reflects your simulated
          purchase against the baseline cash curve.
        </p>
        <div className="world-controls">
          <RangeControl
            label="Illustrative purchase"
            value={purchaseCost}
            displayValue={formatRupees(purchaseCost)}
            min={15000}
            max={120000}
            step={1000}
            onChange={setPurchaseCost}
          />
          <RangeControl
            label="Selected month"
            value={visibleMonth}
            displayValue={visibleMonth === 0 ? "Now" : `Month ${visibleMonth}`}
            min={0}
            max={projectionRange}
            step={1}
            onChange={setSelectedMonth}
          />
          <div className="world-control-group">
            <span>Projection range</span>
            <div className="world-segments" role="group" aria-label="Projection range">
              {([3, 6, 12] as ProjectionRange[]).map((range) => (
                <button
                  key={range}
                  aria-pressed={projectionRange === range}
                  className={projectionRange === range ? "active" : ""}
                  onClick={() => {
                    setProjectionRange(range);
                    setSelectedMonth(Math.min(selectedMonth, range));
                  }}
                >
                  {range}M
                </button>
              ))}
            </div>
          </div>
          <div className="projection-readout" aria-live="polite">
            <div>
              <span>Baseline</span>
              <strong>{formatRupees(baseline)}</strong>
            </div>
            <div>
              <span>Simulated</span>
              <strong className="mint-ink">{formatRupees(simulated)}</strong>
            </div>
            <div>
              <span>Difference</span>
              <strong>{formatRupees(simulated - baseline)}</strong>
            </div>
            <div>
              <span>Safety buffer</span>
              <strong>{formatRupees(safetyBuffer)}</strong>
            </div>
          </div>
          <p className="impact-note">
            {student.safetyBreachMonth === null
              ? "Status · The illustrative projection remains above the selected safety buffer."
              : `Warning · The illustrative balance crosses the safety buffer in month ${student.safetyBreachMonth}.`}
          </p>
        </div>
        <small className="world-disclaimer">Illustrative sample data · Not financial advice.</small>
      </div>
    </section>
  );
}

export function StudentSection() {
  const [cohortOpen, setCohortOpen] = useState(false);
  const {
    purchaseCost,
    setPurchaseCost,
    purchaseName,
    setPurchaseName,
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
    alternativeCost,
    setAlternativeCost,
    student,
    allocations,
    applyStudentPreset,
  } = useFinancialWorld();

  return (
    <section
      className="world-scene-section student-world"
      id="student-world"
      data-motion-section="student"
    >
      <div className="world-copy" data-motion-reveal>
        <p className="section-kicker">01 · Personal decision instrument</p>
        <h2>Make room for what matters.</h2>
        <p className="world-intro">
          Understand how today’s spending decisions affect your future goals. Choose a preset
          scenario or dial in your exact numbers below.
        </p>

        <div className="world-preset-strip" role="group" aria-label="Student purchase presets">
          <span className="world-preset-kicker">Quick Scenarios</span>
          <div className="world-preset-buttons">
            {STUDENT_PRESETS.map((preset) => {
              const isSelected =
                purchaseName === preset.purchaseName && purchaseCost === preset.purchaseCost;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`world-preset-btn whitespace-nowrap shrink-0 ${
                    isSelected ? "is-active" : ""
                  }`}
                  onClick={() => applyStudentPreset(preset)}
                >
                  <span>{preset.label}</span>
                  <strong>{formatRupees(preset.purchaseCost)}</strong>
                </button>
              );
            })}
          </div>
        </div>

        <div className="world-controls">
          <TextControl label="Purchase name" value={purchaseName} onChange={setPurchaseName} />
          <RangeControl
            label="Available liquid cash"
            value={liquidCash}
            displayValue={formatRupees(liquidCash)}
            min={0}
            max={300000}
            step={5000}
            onChange={setLiquidCash}
          />
          <RangeControl
            label="Monthly income or allowance"
            value={monthlyIncome}
            displayValue={formatRupees(monthlyIncome)}
            min={0}
            max={150000}
            step={1000}
            onChange={setMonthlyIncome}
          />
          <RangeControl
            label="Purchase cost"
            value={purchaseCost}
            displayValue={formatRupees(purchaseCost)}
            min={15000}
            max={120000}
            step={1000}
            onChange={setPurchaseCost}
          />
          <div className="world-control-group">
            <span>Payment structure</span>
            <div className="world-segments" role="group" aria-label="Payment structure">
              {(["upfront", "emi", "lockout"] as PaymentStructure[]).map((structure) => (
                <button
                  key={structure}
                  aria-pressed={paymentStructure === structure}
                  className={`whitespace-nowrap shrink-0 ${
                    paymentStructure === structure ? "active" : ""
                  }`}
                  onClick={() => setPaymentStructure(structure)}
                >
                  {structure === "upfront"
                    ? "Full upfront"
                    : structure === "emi"
                      ? "EMI"
                      : "Savings lockout"}
                </button>
              ))}
            </div>
          </div>
          {paymentStructure !== "upfront" && (
            <div className="world-control-group">
              <span>Payment duration</span>
              <div className="world-segments" role="group" aria-label="Payment duration">
                {([3, 6] as PaymentMonths[]).map((months) => (
                  <button
                    key={months}
                    aria-pressed={paymentMonths === months}
                    className={`whitespace-nowrap shrink-0 ${
                      paymentMonths === months ? "active" : ""
                    }`}
                    onClick={() => setPaymentMonths(months)}
                  >
                    {months} months
                  </button>
                ))}
              </div>
            </div>
          )}
          <RangeControl
            label="Monthly savings allocation"
            value={savingsAllocation}
            displayValue={formatRupees(savingsAllocation)}
            min={1000}
            max={8000}
            step={500}
            onChange={setSavingsAllocation}
          />
          <div className="allocation-readout" aria-live="polite">
            {Object.entries(allocations).map(([label, value]) => {
              const pct = Math.round(value);
              return (
                <div key={label} className="allocation-cell">
                  <div className="allocation-cell-head">
                    <span>{label}</span>
                    <strong>{pct}%</strong>
                  </div>
                  <div className="allocation-mini-bar" aria-hidden="true">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="alternative-paths">
            <div>
              <span>Current path ({formatRupees(Math.round(student.monthlyPayment))} / mo)</span>
              <strong>{student.goalDelayMonths.toFixed(1)} mo goal impact</strong>
            </div>
            <div>
              <span>Delay 45 days</span>
              <strong className="mint-ink">
                {student.delayedGoalMonths.toFixed(1)} mo goal impact
              </strong>
            </div>
            <label>
              <span>Lower-cost comparison</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={alternativeCost}
                onChange={(event) => setAlternativeCost(Math.max(0, Number(event.target.value)))}
              />
              <strong>{student.alternativeGoalMonths.toFixed(1)} mo goal impact</strong>
            </label>
          </div>
        </div>
        <small className="world-disclaimer">Illustrative allocation model only.</small>
        <button className="cohort-trigger" onClick={() => setCohortOpen(true)}>
          View cohort data availability
        </button>
      </div>
      <div className="destination-labels" aria-hidden="true">
        <span>01 · Savings</span>
        <span>02 · Travel</span>
        <span>03 · Emergency reserve</span>
      </div>
      {cohortOpen && (
        <div
          className="cohort-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cohort-title"
        >
          <button
            className="cohort-close"
            onClick={() => setCohortOpen(false)}
            aria-label="Close cohort insights"
          >
            Close
          </button>
          <p className="section-kicker">Cohort insights</p>
          <h3 id="cohort-title">No authenticated cohort dataset is connected.</h3>
          <p>
            Fintellec will only display peer comparisons when a verified, anonymised data source is
            available. No fictional percentages are shown in this demonstration.
          </p>
        </div>
      )}
    </section>
  );
}

export function BusinessSection() {
  const {
    revenueScenario,
    setRevenueScenario,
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
    business,
    applyBusinessPreset,
  } = useFinancialWorld();

  return (
    <section
      className="world-scene-section business-world"
      id="business-world"
      data-motion-section="business"
    >
      <div className="world-copy world-copy--right" data-motion-reveal>
        <p className="section-kicker">02 · Commitment intelligence</p>
        <h2>Know what your commitments cost tomorrow.</h2>
        <p className="world-intro">
          Understand how recurring expenses behave when revenue changes. Test a commitment preset or
          calibrate your operating model.
        </p>

        <div
          className="world-preset-strip world-preset-strip--dark"
          role="group"
          aria-label="Business commitment presets"
        >
          <span className="world-preset-kicker">Commitment Presets</span>
          <div className="world-preset-buttons">
            {BUSINESS_PRESETS.map((preset) => {
              const isSelected =
                commitmentName === preset.commitmentName && recurringCost === preset.recurringCost;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`world-preset-btn whitespace-nowrap shrink-0 ${
                    isSelected ? "is-active" : ""
                  }`}
                  onClick={() => applyBusinessPreset(preset)}
                >
                  <span>{preset.label}</span>
                  <strong>{formatRupees(preset.recurringCost)}/mo</strong>
                </button>
              );
            })}
          </div>
        </div>

        <div className="world-controls">
          <TextControl
            label="Commitment name"
            value={commitmentName}
            onChange={setCommitmentName}
          />
          <div className="world-control-group">
            <span>Revenue scenario</span>
            <div className="world-segments" role="group" aria-label="Revenue scenario">
              {(["conservative", "baseline", "aggressive"] as RevenueScenario[]).map((scenario) => (
                <button
                  key={scenario}
                  aria-pressed={revenueScenario === scenario}
                  className={`whitespace-nowrap shrink-0 ${
                    revenueScenario === scenario ? "active" : ""
                  }`}
                  onClick={() => setRevenueScenario(scenario)}
                >
                  {scenario === "conservative"
                    ? "−30%"
                    : scenario === "aggressive"
                      ? "+20%"
                      : "Baseline"}
                </button>
              ))}
            </div>
          </div>
          <div className="world-control-group">
            <span>Billing frequency</span>
            <div className="world-segments" role="group" aria-label="Billing frequency">
              {(["monthly", "annual"] as BillingFrequency[]).map((frequency) => (
                <button
                  key={frequency}
                  aria-pressed={billingFrequency === frequency}
                  className={`whitespace-nowrap shrink-0 ${
                    billingFrequency === frequency ? "active" : ""
                  }`}
                  onClick={() => setBillingFrequency(frequency)}
                >
                  {frequency}
                </button>
              ))}
            </div>
          </div>
          <RangeControl
            label={billingFrequency === "annual" ? "Annual commitment" : "Monthly commitment"}
            value={recurringCost}
            displayValue={`${formatRupees(recurringCost)} / ${
              billingFrequency === "annual" ? "year" : "month"
            }`}
            min={1000}
            max={25000}
            step={500}
            onChange={setRecurringCost}
          />
          <RangeControl
            label="Contract duration"
            value={contractDuration}
            displayValue={`${contractDuration} months`}
            min={1}
            max={12}
            step={1}
            onChange={setContractDuration}
          />
          <div className="world-control-group">
            <span>Contract lock-in</span>
            <div className="world-segments" role="group" aria-label="Contract lock-in">
              {([0, 6, 12] as LockInPeriod[]).map((months) => (
                <button
                  key={months}
                  aria-pressed={lockInPeriod === months}
                  className={`whitespace-nowrap shrink-0 ${
                    lockInPeriod === months ? "active" : ""
                  }`}
                  onClick={() => setLockInPeriod(months)}
                >
                  {months === 0 ? "None" : `${months} mo`}
                </button>
              ))}
            </div>
          </div>
          <RangeControl
            label="Early termination penalty"
            value={terminationPenalty}
            displayValue={formatRupees(terminationPenalty)}
            min={0}
            max={100000}
            step={1000}
            onChange={setTerminationPenalty}
          />
          <RangeControl
            label="Existing fixed overhead"
            value={fixedOverhead}
            displayValue={formatRupees(fixedOverhead)}
            min={0}
            max={200000}
            step={1000}
            onChange={setFixedOverhead}
          />
          <RangeControl
            label="Lowest monthly revenue"
            value={lowestMonthlyRevenue}
            displayValue={formatRupees(lowestMonthlyRevenue)}
            min={0}
            max={250000}
            step={1000}
            onChange={setLowestMonthlyRevenue}
          />
          <RangeControl
            label="Historical average revenue"
            value={averageRevenue}
            displayValue={formatRupees(averageRevenue)}
            min={0}
            max={300000}
            step={1000}
            onChange={setAverageRevenue}
          />
          <RangeControl
            label="Current operational cash"
            value={operationalCash}
            displayValue={formatRupees(operationalCash)}
            min={0}
            max={1000000}
            step={5000}
            onChange={setOperationalCash}
          />
          <RangeControl
            label="Average billable hourly rate"
            value={hourlyRate}
            displayValue={`${formatRupees(hourlyRate)} / hr`}
            min={0}
            max={10000}
            step={100}
            onChange={setHourlyRate}
          />
          <RangeControl
            label="Average client retainer"
            value={retainerValue}
            displayValue={formatRupees(retainerValue)}
            min={0}
            max={200000}
            step={1000}
            onChange={setRetainerValue}
          />
          <div className="business-readout" aria-live="polite">
            <div>
              <span>Cash runway</span>
              <strong className="mint-accent">{business.runway.toFixed(1)} mo</strong>
            </div>
            <div>
              <span>Break-even</span>
              <strong>{business.breakEvenHours.toFixed(1)} hrs</strong>
            </div>
            <div>
              <span>Contract liability</span>
              <strong>{formatRupees(business.liability)}</strong>
            </div>
            <div>
              <span>Fixed commitment ratio</span>
              <strong>
                {Number.isFinite(business.fcr)
                  ? `${Math.round(business.fcr * 100)}%`
                  : "Unavailable"}
              </strong>
            </div>
            <div>
              <span>Risk state</span>
              <strong className={`risk-state risk-state--${business.risk}`}>{business.risk}</strong>
            </div>
            <div>
              <span>Additional retainers</span>
              <strong>{business.additionalRetainers.toFixed(1)} / mo</strong>
            </div>
          </div>
          <p className="impact-note">
            FCR = projected fixed overhead ÷ lowest monthly revenue.{" "}
            {business.reserveBreachMonth === null
              ? "The illustrative runway stays above the operational reserve."
              : `The illustrative runway enters the reserve zone in month ${business.reserveBreachMonth}.`}
          </p>
        </div>
        <small className="world-disclaimer">Illustrative operating model only.</small>
      </div>
    </section>
  );
}

function WorldExperience() {
  const world = useRef<HTMLDivElement>(null);
  useCinematicMotion(world, { includeIntro: false });

  return (
    <div className="living-world" ref={world}>
      <WorldCanvas>
        <DecisionPathScene />
        <IntelligenceScene />
        <StudentAllocationScene />
        <BusinessRunwayScene />
      </WorldCanvas>
      <div className="world-sections">
        <DecisionSection />
        <IntelligenceSection />
        <StudentSection />
        <BusinessSection />
      </div>
    </div>
  );
}

export default function LivingFinancialWorld() {
  return (
    <FinancialWorldProvider>
      <WorldExperience />
    </FinancialWorldProvider>
  );
}
