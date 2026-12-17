import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { request } from "./ui";

type Score = { f1: number };
type Totals = Record<"memory_on" | "memory_off" | "fixed_rule", Score>;

const steps = [
  "Complaint",
  "Recall",
  "Find silent customers",
  "Retain",
  "Reflect",
];

export function Glance({ open, live }: { open: () => void; live: boolean }) {
  const [seen, S] = useState<Totals>();
  const [held, H] = useState<Totals>();
  useEffect(() => {
    request((import.meta.env.VITE_API_URL || "") + "/api/v2/trace/evaluation")
      .then((d) => {
        S(d.totals);
        H(d.held_out);
      })
      .catch(() => {});
  }, []);
  const f = (v?: number) => (v === undefined ? "–" : v.toFixed(2));
  return (
    <section className="glance">
      <div className="loop">
        <span className="label">Hindsight loop</span>
        <ol>
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
      <dl>
        <div className="win">
          <dt>With memory</dt>
          <dd>{f(seen?.memory_on.f1)}</dd>
        </div>
        <div>
          <dt>Fixed rule</dt>
          <dd>{f(seen?.fixed_rule.f1)}</dd>
        </div>
        <div>
          <dt>No memory</dt>
          <dd>{f(seen?.memory_off.f1)}</dd>
        </div>
        <div>
          <dt>Unseen site</dt>
          <dd>{f(held?.memory_on.f1)}</dd>
        </div>
      </dl>
      <button className="dark" onClick={open}>
        {live ? "Run live investigation" : "Run investigation"} <ArrowRight />
      </button>
      <small>Synthetic F1 after the first incident at each site</small>
    </section>
  );
}
