import { Calculator, ChevronDown } from "lucide-react";
import { useState } from "react";
export type Metric = {
  first: number;
  miss: number;
  checks: number;
  clean: number;
};
export type Suite = {
  total: number;
  affected: number;
  metrics: Record<string, Metric>;
  overlap?: Record<string, number>;
};
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export function Impact({
  suite,
  budget,
  name,
}: {
  suite: Suite;
  budget: number;
  name: string;
}) {
  const [baseline, base] = useState("Packing order");
  const [cost, C] = useState("25"),
    [miss, M] = useState("450"),
    [volume, V] = useState("100");
  const valid =
    [cost, miss, volume].every(
      (v) => v.trim() && Number.isFinite(+v) && +v >= 0 && +v <= 1000000,
    ) &&
    Number.isInteger(+volume) &&
    +volume >= 1;
  function estimate(strategy: string) {
    const m = suite.metrics[strategy];
    const checks = m.checks + m.clean + m.miss * budget;
    const inspection = (checks * Number(cost) * Number(volume)) / suite.total;
    const missed = (m.miss * Number(miss) * Number(volume)) / suite.total;
    return { checks, inspection, missed, total: inspection + missed };
  }
  const old = estimate(baseline),
    agent = estimate("Echo Trace"),
    delta = old.total - agent.total;
  return (
    <details className="card impact">
      <summary>
        <Calculator />
        Impact calculator <span className="badge">INR · Simulation</span>
        <ChevronDown />
      </summary>
      <div className="impactbody">
        <p>
          {name} · {suite.total} synthetic batches · {budget}{" "}
          {budget === 1 ? "check" : "checks"} maximum per strategy. Assumes the
          same mix of errors and clean batches.
        </p>
        <div className="assumptions">
          <label>
            Compare against
            <select value={baseline} onChange={(e) => base(e.target.value)}>
              {Object.keys(suite.metrics)
                .filter((a) => a !== "Echo Trace")
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
          </label>
          <label>
            Cost per check (₹)
            <input
              type="number"
              min={0}
              max={1000000}
              value={cost}
              onChange={(e) => C(e.target.value)}
            />
          </label>
          <label>
            Cost per missed mismatch (₹)
            <input
              type="number"
              min={0}
              max={1000000}
              value={miss}
              onChange={(e) => M(e.target.value)}
            />
          </label>
          <label>
            Batches per month
            <input
              type="number"
              min={1}
              max={1000000}
              value={volume}
              onChange={(e) => V(e.target.value)}
            />
          </label>
        </div>
        {!valid ? (
          <p role="alert">
            Enter nonnegative costs and a whole batch count from 1 to 10,00,000.
            Maximum cost ₹10,00,000.
          </p>
        ) : (
          <>
            <div className="costs">
              {[baseline, "Echo Trace"].map((label) => {
                const c = estimate(label);
                return (
                  <div key={label}>
                    <strong>{label}</strong>
                    <h2>{money.format(c.total)}</h2>
                    <small>
                      Inspections {money.format(c.inspection)} · Misses{" "}
                      {money.format(c.missed)}
                    </small>
                    <small>
                      {c.checks} checks and {suite.metrics[label].miss} misses
                      in sample
                    </small>
                  </div>
                );
              })}
              <output aria-live="polite">
                <strong>Monthly estimate</strong>
                <h2>{money.format(Math.abs(delta))}</h2>
                {delta > 0
                  ? "Potential savings"
                  : delta < 0
                    ? "Additional cost"
                    : "Equal estimated cost"}
              </output>
            </div>
            <small>
              (Checks × cost per check + misses × cost per miss) × monthly
              batches ÷ sample batches. Misses use the full inspection budget.
              Include staff time in the inspection cost. Estimates exclude
              unmeasured costs and do not represent realized savings.
            </small>
          </>
        )}
      </div>
    </details>
  );
}
