import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Brain,
  Check,
  CircleCheck,
  Copy,
  FastForward,
  Gauge,
  Layers,
  MessageSquareText,
  PackageSearch,
  RotateCcw,
  ScanSearch,
  Sparkles,
  TriangleAlert,
  Warehouse,
} from "lucide-react";
import { Modal, request } from "./ui";
import "./trace.css";

const base = (import.meta.env.VITE_API_URL || "") + "/api/v2/trace";
const ease = [0.22, 1, 0.36, 1] as const;
const inr = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });
const time = (d: string) =>
  new Date(d).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
const initials = (n: string) =>
  n
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

type Flag = {
  tier: "Probable" | "Possible";
  breakdown: { k: string; v: string }[];
  order: string;
  customer: string;
  city: string;
  station: number;
  queue: number;
  packed: string;
  expected_name: string;
  likely_name: string;
  measured: number;
  weight_expected: number;
  weight_likely: number;
  evidence: string;
  confidence: number;
  exposure: number;
};
type Cell = {
  order: string;
  station: number;
  queue: number;
  packed: string;
  item: string;
  sku: string;
  likely: string;
  measured: number;
};
type Result = {
  error?: string;
  complaint: {
    order: string;
    customer: string;
    expected_name: string;
    received_name: string;
    station: number;
    printer: string;
  };
  playbook: { summary: string[]; notes: string[]; sources: string[] };
  restart: { printer: string; at: string } | null;
  reviewed: string[];
  window: Cell[];
  flagged: Flag[];
  edges: { source: string; target: string; item: string }[];
  exposure: number;
};
type Memory = {
  id: string;
  kind: string;
  summary: string;
  status?: string;
  off: boolean;
  incident: string;
};
type Score = {
  found: number;
  silent: number;
  false_alarms: number;
  saved: number;
  at_risk: number;
};
type Session = {
  id: string;
  facility: string;
  city: string;
  index: number;
  total: number;
  memory: string;
  live: boolean;
  mode: string;
  bank: string;
  log: Receipt[];
  belief: Record<string, unknown> | null;
  llm: string | null;
  incident: {
    id: string;
    day: string;
    complaint: string;
    orders: number;
    printer_events: { printer: string; at: string }[];
  } | null;
  records: Memory[];
  history: {
    incident: string;
    mechanism: string;
    memories: number;
    on: Score;
    off: Score;
  }[];
  last: {
    text: string;
    parsed: { order: string; received: string; reader: string };
    recalled: string[];
    recall: string;
    receipt: Receipt;
    steps: { name: string; ms: number; detail: string; live?: boolean }[];
    on: Result;
    off: Result;
    incident: string;
  } | null;
  closed: {
    incident: string;
    mechanism: string;
    caught: string[];
    false_alarms: string[];
    late: string[];
    new: string[];
  } | null;
  reflection: string;
};
type Receipt = {
  op: string;
  ms: number;
  live: boolean;
  at: string;
  bank?: string;
  docs?: string[];
  hits?: { doc: string | null; text: string; type: string }[];
  tokens?: number | null;
  structured?: boolean;
  failed?: boolean;
  error?: string;
};
type Totals = Record<
  string,
  Score & {
    found_after_first: number;
    silent_after_first: number;
    precision: number;
    recall: number;
    f1: number;
  }
>;
type Eval = {
  incidents: number;
  totals: Totals;
  held_out: Totals;
  facilities: Record<
    string,
    {
      incident: string;
      memory_on: Score;
      memory_off: Score;
      fixed_rule: Score;
    }[]
  >;
};

/** Card that rises in once, with an optional stagger. */
function Card({
  className = "",
  delay = 0,
  children,
}: {
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <motion.section
      layout="position"
      className={"card " + className}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease, delay }}
    >
      {children}
    </motion.section>
  );
}

export default function Trace() {
  const [s, S] = useState<Session>();
  const [text, setText] = useState("");
  const [view, V] = useState<"on" | "off">("on");
  const [page, P] = useState<"investigate" | "evaluate">("investigate");
  const [open, O] = useState<string | null>(null);
  const [busy, B] = useState("");
  const [step, setStep] = useState(-1);
  const [error, E] = useState("");
  const [toast, T] = useState("");
  const [fresh, F] = useState<string[]>([]);
  const [draft, D] = useState<{
    order: string;
    message: string;
    writer: string;
  }>();
  const [copied, C] = useState(false);
  const [bench, setBench] = useState<Eval>();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => T(""), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  async function call(path: string, data: unknown, label = "busy") {
    B(label);
    E("");
    try {
      const next: Session = await request(base + path, data);
      S(next);
      localStorage.traceSession = next.id;
      return next;
    } catch (e) {
      E(String(e).replace(/^Error: /, ""));
    } finally {
      B("");
    }
  }
  async function begin(facility = s?.facility || "HYD-01") {
    const next = await call("/sessions", { facility }, "start");
    if (next) {
      setText(next.incident?.complaint || "");
      F([]);
    }
  }
  /** One real request. The steps shown afterwards are the backend's own timings. */
  async function investigate() {
    if (!s) return;
    setStep(0);
    await call("/sessions/" + s.id + "/investigate", { text }, "run");
    setStep(-1);
  }
  async function close() {
    if (!s) return;
    const before = new Set(s.records.map((r) => r.id));
    const v = await call("/sessions/" + s.id + "/close", {}, "close");
    if (!v) return;
    const added = v.records.filter((r) => !before.has(r.id)).map((r) => r.id);
    F(added);
    setText(v.incident?.complaint || "");
    if (v.log[0]?.failed) {
      E("Saved locally. Hindsight did not retain these findings.");
      return;
    }
    T(
      `${added.length} verified ${added.length === 1 ? "memory" : "memories"} retained${v.live ? " to Hindsight" : ""}`,
    );
  }

  useEffect(() => {
    const id = localStorage.traceSession;
    if (id)
      request(base + "/sessions/" + id)
        .then((v: Session) => {
          S(v);
          setText(v.last?.text || v.incident?.complaint || "");
        })
        .catch(() => begin());
    else begin();
    request(base + "/evaluation")
      .then(setBench)
      .catch(() => {});
  }, []);

  if (!s)
    return (
      <div className="trace">
        <div className="thero skeleton" />
        <div className="tgrid top">
          <div className="card skeleton tall" />
          <div className="card skeleton tall" />
        </div>
        {error && <div className="notice">{error}</div>}
      </div>
    );

  const sid = "/sessions/" + s.id;
  const last = s.last;
  const r = last ? (view === "on" ? last.on : last.off) : undefined;
  const other = last ? (view === "on" ? last.off : last.on) : undefined;
  const recalled = new Set(last?.recalled || []);
  const done = s.index >= s.total;
  const running = step >= 0;
  const mode =
    s.live && (last?.recall === "unavailable" || s.log[0]?.failed)
      ? "FALLBACK"
      : s.mode;

  return (
    <div className="trace">
      <motion.div
        className="thero"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="thero-text">
          <span
            className={"eyebrow " + mode.toLowerCase()}
            title={
              s.live
                ? "Memory bank " + s.bank
                : "No Hindsight server configured"
            }
          >
            <i className={"pulse " + (mode === "LIVE" ? "live" : "")} />
            <b>{mode}</b>
            {mode === "LIVE"
              ? s.memory
              : mode === "FALLBACK"
                ? "Hindsight unreachable, generic rule"
                : "Simulated recall"}
            {s.llm && <em>· Groq {s.llm.split("/").pop()}</em>}
          </span>
          <h1>Silent customers</h1>
          <p>
            Start with one complaint. Find other customers who may have received
            the wrong item.
          </p>
        </div>
        <div className="thero-side">
          <div className="controls-row">
            <label className="facility">
              <Warehouse />
              <select
                aria-label="Facility"
                value={s.facility}
                disabled={!!busy}
                onChange={(e) => begin(e.target.value)}
              >
                <option value="HYD-01">HYD-01 · Hyderabad</option>
                <option value="BLR-02">BLR-02 · Bengaluru</option>
                <option value="PUN-03">PUN-03 · Pune (unseen)</option>
              </select>
            </label>
            <Switch view={view} set={V} />
            <button
              className="ghostbtn"
              onClick={() => begin()}
              disabled={!!busy}
              title="New session"
            >
              <RotateCcw /> Reset
            </button>
          </div>
          <Progress s={s} />
        </div>
      </motion.div>

      <div className="ptabs" role="tablist">
        {(
          [
            ["investigate", "Investigate"],
            ["evaluate", "Evaluation"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={page === k}
            className={page === k ? "sel" : ""}
            onClick={() => P(k)}
          >
            {page === k && (
              <motion.i
                layoutId="ptab"
                className="pthumb"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span>{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            role="alert"
            className="notice"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {page === "evaluate" ? (
        <Evaluation
          s={s}
          bench={bench}
          busy={!!busy}
          fastForward={() =>
            call(sid + "/autopilot", { count: 3 }, "auto").then((v) => {
              if (!v) return;
              setText(v.incident?.complaint || "");
              if (
                v.records
                  .slice(s.records.length)
                  .some((r) => r.status === "Failed")
              )
                E(
                  "Some outcomes were saved only locally. Check memory activity.",
                );
              else
                T(`${v.index - s.index} incident(s) investigated and verified`);
            })
          }
        />
      ) : (
        <>
          <div className="tgrid top">
            <Card className="pad complaint">
              <div className="split">
                <h3>
                  <MessageSquareText /> Customer complaint
                </h3>
                {s.incident && (
                  <span className="chip mono">{s.incident.id}</span>
                )}
              </div>
              {done ? (
                <p>
                  All {s.total} incidents at {s.facility} are closed. Reset or
                  switch warehouse to continue.
                </p>
              ) : (
                <>
                  <div className={"quote " + (running ? "reading" : "")}>
                    <textarea
                      aria-label="Complaint"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </div>
                  <div className="row wrap">
                    <button
                      className="primary go"
                      disabled={!!busy || running || !text.trim()}
                      onClick={investigate}
                    >
                      {running ? <span className="spin" /> : <ScanSearch />}
                      {running ? "Investigating" : "Find affected customers"}
                    </button>
                  </div>
                  <AnimatePresence mode="wait">
                    {running ? (
                      <motion.p
                        key="pending"
                        className="pending"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        <span className="spin dark" />
                        {mode === "LIVE"
                          ? "Reading the complaint and checking warehouse memory…"
                          : "Reading the complaint and reconstructing…"}
                      </motion.p>
                    ) : !last ? (
                      <motion.ol
                        key="how"
                        className="how"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        {[
                          ["Investigate", "Find everyone the same failure hit"],
                          [
                            "Verify",
                            "Open flagged cartons, retain what is true",
                          ],
                          ["Learn", "The next complaint uses that memory"],
                        ].map(([t, d], i) => (
                          <li key={t}>
                            <b>{i + 1}</b>
                            <div>
                              <span>{t}</span>
                              <small>{d}</small>
                            </div>
                          </li>
                        ))}
                      </motion.ol>
                    ) : (
                      last && (
                        <motion.div
                          key={"parsed" + last.incident}
                          className="parsed"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.35, ease }}
                        >
                          <span>
                            Order <b>#{last.on.complaint.order}</b>
                          </span>
                          <span>
                            Ordered <b>{last.on.complaint.expected_name}</b>
                          </span>
                          <span className="warn">
                            Received <b>{last.on.complaint.received_name}</b>
                          </span>
                          <span>
                            Stn {last.on.complaint.station} · Printer{" "}
                            {last.on.complaint.printer}
                          </span>
                          <ol className="steps real">
                            {last.steps.map((st, i) => (
                              <motion.li
                                key={st.name}
                                className="done"
                                initial={{ opacity: 0, x: -6 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.06 * i, ease }}
                              >
                                <i>
                                  <Check />
                                </i>
                                <span>
                                  {st.name}
                                  {st.live && (
                                    <em className="livechip">live</em>
                                  )}
                                  <small>{st.detail}</small>
                                </span>
                                <time>{st.ms} ms</time>
                              </motion.li>
                            ))}
                          </ol>
                        </motion.div>
                      )
                    )}
                  </AnimatePresence>
                </>
              )}
            </Card>

            <Card className="pad kpis three" delay={0.06}>
              <Kpi
                icon={<TriangleAlert />}
                label="Silent customers found"
                value={r ? r.flagged.length : null}
                note={
                  r && other
                    ? `${view === "on" ? "Memory off" : "Memory on"} finds ${other.flagged.length}`
                    : "Run an investigation"
                }
                tone="accent"
                loading={running}
              />
              <Kpi
                icon={<Gauge />}
                label="Caught before they complain"
                value={r ? r.exposure : null}
                money
                note={
                  r
                    ? `${r.reviewed.length} records screened`
                    : "Item value + pickup and reship"
                }
                loading={running}
              />
              <Kpi
                icon={<Brain />}
                label="Memories used"
                value={
                  last
                    ? view === "on"
                      ? r?.playbook.sources.length || 0
                      : 0
                    : null
                }
                note={
                  last?.recall === "unavailable"
                    ? "Recall unavailable, generic rule"
                    : `${s.records.length} stored for ${s.facility}`
                }
                loading={running}
              />
            </Card>
          </div>

          <AnimatePresence mode="popLayout">
            {s.closed && !last && (
              <Card className="pad closed" key={"closed" + s.closed.incident}>
                <div className="split">
                  <h3>
                    <CircleCheck /> {s.closed.incident} closed
                  </h3>
                  <span className="chip">{s.closed.mechanism}</span>
                </div>
                <div className="facts">
                  {(
                    [
                      [
                        s.closed.caught.length,
                        "caught before complaint",
                        "good",
                      ],
                      [s.closed.false_alarms.length, "false alarms", ""],
                      [s.closed.late.length, "complained later", "late"],
                      [s.closed.new.length, "verified memories", "memtone"],
                    ] as const
                  ).map(([n, label, tone], i) => (
                    <motion.div
                      key={label}
                      className={"fact " + tone}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 * i + 0.1, ease }}
                    >
                      <b>{n}</b>
                      <span>{label}</span>
                    </motion.div>
                  ))}
                </div>
                <p>
                  The next complaint is loaded. Investigate it to see the
                  learned playbook at work.
                </p>
              </Card>
            )}
          </AnimatePresence>

          {r && !r.error && last && (
            <>
              <Card className="pad" delay={0.04}>
                <div className="split">
                  <div>
                    <h3>
                      <PackageSearch /> Swap reconstruction
                    </h3>
                    <p>
                      Each arrow is an item that went into another customer's
                      box. Orange is the customer who complained.
                    </p>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={view}
                      className={"chip " + (view === "on" ? "blue" : "")}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                    >
                      {view === "on" ? "With memory" : "Generic rule"}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={view + last.incident + last.on.playbook.sources.join()}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <Graph r={r} scanning={running} />
                  </motion.div>
                </AnimatePresence>
              </Card>

              <Card className="customers" delay={0.08}>
                <div className="split pad">
                  <h3>
                    <TriangleAlert /> Customers who have not complained yet
                  </h3>
                  <span className="hint">
                    Probable = two independent signals · Possible = one, open
                    the carton first · click a row for evidence
                  </span>
                </div>
                <LayoutGroup>
                  <div className="rows">
                    <AnimatePresence initial={false} mode="popLayout">
                      {r.flagged.map((f, i) => (
                        <motion.div
                          layout
                          key={f.order}
                          className={"crow " + (open === f.order ? "open" : "")}
                          onClick={() => O(open === f.order ? null : f.order)}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{
                            opacity: 0,
                            x: 12,
                            transition: { duration: 0.18 },
                          }}
                          transition={{ duration: 0.45, ease, delay: 0.04 * i }}
                        >
                          <div className="who">
                            <span className="avatar">
                              {initials(f.customer)}
                            </span>
                            <div>
                              <b>{f.customer}</b>
                              <small>
                                #{f.order} · {f.city}
                              </small>
                            </div>
                          </div>
                          <div className="swap">
                            <span className="was">{f.expected_name}</span>
                            <span className="arrow">→</span>
                            <b>{f.likely_name}</b>
                            <small>
                              Stn {f.station} · packed {time(f.packed)}
                            </small>
                          </div>
                          <div className="ev">
                            <span className={"tier " + f.tier.toLowerCase()}>
                              {f.tier}
                            </span>
                            <span
                              className={
                                "evtag " +
                                (f.evidence.startsWith("Implied") ? "soft" : "")
                              }
                            >
                              {f.evidence}
                            </span>
                            <small>
                              {f.measured} g on scale · {f.weight_expected} g
                              expected · {f.weight_likely} g fits
                            </small>
                          </div>
                          <div className="confcol">
                            <div className="conf">
                              <motion.i
                                initial={{ width: 0 }}
                                animate={{ width: f.confidence * 100 + "%" }}
                                transition={{
                                  duration: 0.8,
                                  ease,
                                  delay: 0.1 + 0.04 * i,
                                }}
                              />
                            </div>
                            <small>
                              {Math.round(f.confidence * 100)}% confident
                            </small>
                          </div>
                          <div className="money">{inr(f.exposure)}</div>
                          <button
                            className="draftbtn"
                            disabled={view === "off" || f.tier === "Possible"}
                            title={
                              f.tier === "Possible"
                                ? "One signal only. Open the carton before contacting the customer."
                                : "Draft a proactive message for approval"
                            }
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                C(false);
                                D(
                                  await request(base + sid + "/draft", {
                                    order: f.order,
                                  }),
                                );
                              } catch (e) {
                                E(String(e));
                              }
                            }}
                          >
                            <MessageSquareText />{" "}
                            {f.tier === "Possible"
                              ? "Check carton"
                              : view === "off"
                                ? "Preview only"
                                : "Draft message"}
                          </button>
                          <AnimatePresence initial={false}>
                            {open === f.order && (
                              <motion.div
                                className="breakdown"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.3, ease }}
                              >
                                {f.breakdown.map((b) => (
                                  <div key={b.k}>
                                    <strong>{b.k}</strong>
                                    <span>{b.v}</span>
                                  </div>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </LayoutGroup>
                {!r.flagged.length && (
                  <p className="pad empty">
                    No other customer is implicated by this search.
                    {view === "off" &&
                      " The generic rule only looks near the complaint's station."}
                  </p>
                )}
              </Card>

              <Card className="pad closebar" delay={0.1}>
                <div>
                  <h3>
                    <CircleCheck /> Verify and learn
                  </h3>
                  <p>
                    Open the flagged cartons and wait for late complaints. Only
                    what is verified is retained, then the next complaint loads.
                  </p>
                </div>
                <button
                  className="primary"
                  disabled={!!busy || running}
                  onClick={close}
                >
                  {busy === "close" ? <span className="spin" /> : <Check />}
                  {busy === "close"
                    ? "Retaining"
                    : "Open cartons and retain outcome"}
                </button>
              </Card>
            </>
          )}
          {r?.error && <div className="notice">{r.error}</div>}

          <div className="tgrid">
            <Card className="pad memory" delay={0.06}>
              <h3>
                <Brain /> What Echo Trace remembered
              </h3>
              {last && (
                <>
                  <div className="playbooks">
                    <div>
                      <strong>Generic rule</strong>
                      {last.off.playbook.summary.map((x) => (
                        <p key={x}>{x}</p>
                      ))}
                    </div>
                    <motion.div
                      className="learned"
                      key={last.on.playbook.sources.join()}
                      initial={{ opacity: 0.4 }}
                      animate={{ opacity: 1 }}
                    >
                      <strong>Learned for {s.facility}</strong>
                      {last.on.playbook.summary.map((x, i) => (
                        <p
                          key={x}
                          className={
                            x !== last.off.playbook.summary[i] ? "diff" : ""
                          }
                        >
                          {x}
                        </p>
                      ))}
                    </motion.div>
                  </div>
                  {last.on.playbook.notes.length > 0 && (
                    <ul className="notes">
                      {last.on.playbook.notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <Memories
                s={s}
                recalled={recalled}
                fresh={fresh}
                busy={!!busy}
                toggle={(id) => call(sid + "/toggle", { id }, "toggle")}
              />
            </Card>
            <div className="stack">
              <Card className="pad profile" delay={0.06}>
                <div className="split">
                  <h3>
                    <Sparkles /> Reflect
                  </h3>
                  <button
                    className="ghostbtn"
                    disabled={!!busy || !s.records.length}
                    onClick={() => call(sid + "/reflect", {}, "reflect")}
                  >
                    {busy === "reflect" ? (
                      <span className="spin dark" />
                    ) : (
                      <Sparkles />
                    )}
                    Reflect and update plan
                  </button>
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={s.reflection || "empty"}
                    className={"reflection " + (s.reflection ? "" : "muted")}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    {s.reflection ||
                      "Reflect reasons over every verified memory for this warehouse and returns a structured belief. Echo Trace applies it only where opened cartons back it up."}
                  </motion.p>
                </AnimatePresence>
                {s.belief && (
                  <div className="belief">
                    {Object.entries(s.belief)
                      .filter(([k]) => k !== "summary")
                      .map(([k, v]) => (
                        <span key={k}>
                          {k.replace("_", " ")}{" "}
                          <b>
                            {Array.isArray(v)
                              ? v.join(", ") || "none"
                              : String(v)}
                          </b>
                        </span>
                      ))}
                  </div>
                )}
              </Card>
              <Activity s={s} />
            </div>
          </div>
        </>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.4, ease }}
          >
            <span>
              <Brain />
            </span>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {draft && (
        <Modal close={() => D(undefined)} title={`Message for #${draft.order}`}>
          <textarea
            aria-label="Message draft"
            className="wide"
            value={draft.message}
            onChange={(e) => {
              C(false);
              D({ ...draft, message: e.target.value });
            }}
          />
          <small>
            Written by {draft.writer}. Nothing is sent without a person
            approving it.
          </small>
          <button
            className="dark"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft.message);
                C(true);
              } catch {
                C(false);
                document
                  .querySelector<HTMLTextAreaElement>("dialog textarea")
                  ?.select();
              }
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
          </button>
        </Modal>
      )}
    </div>
  );
}

function Switch({
  view,
  set,
}: {
  view: "on" | "off";
  set: (v: "on" | "off") => void;
}) {
  return (
    <div className="switch" role="group" aria-label="Memory">
      {(["on", "off"] as const).map((v) => (
        <button
          key={v}
          aria-pressed={view === v}
          className={view === v ? "sel" : ""}
          onClick={() => set(v)}
        >
          {view === v && (
            <motion.i
              layoutId="memswitch"
              className="thumb"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            />
          )}
          <span>Memory {v}</span>
        </button>
      ))}
    </div>
  );
}

function Progress({ s }: { s: Session }) {
  return (
    <div className="progress">
      <div className="plabel">
        <span>
          {s.facility} · {s.city}
        </span>
        <b>
          Incident {Math.min(s.index + 1, s.total)}
          <em> / {s.total}</em>
        </b>
      </div>
      <div className="segs">
        {Array.from({ length: s.total }, (_, i) => {
          const h = s.history[i];
          const pct = h && h.on.silent ? h.on.found / h.on.silent : 0;
          return (
            <span
              key={i}
              className={i < s.index ? "done" : i === s.index ? "now" : ""}
              title={
                h ? `${h.incident}: found ${h.on.found}/${h.on.silent}` : ""
              }
            >
              {i < s.index && (
                <motion.i
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.6, ease }}
                  style={{ opacity: 0.45 + 0.55 * pct }}
                />
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Count-up value with the library's ghost swap: the old figure rises away. */
function Kpi({
  icon,
  label,
  value,
  note,
  tone,
  money,
  loading,
}: {
  icon: ReactNode;
  label: string;
  value: number | null;
  note: string;
  tone?: string;
  money?: boolean;
  loading?: boolean;
}) {
  const [shown, setShown] = useState(value ?? 0);
  const [ghost, setGhost] = useState<string | null>(null);
  const prev = useRef<number | null>(value);
  useEffect(() => {
    if (value === null) return;
    const from = prev.current ?? 0;
    if (prev.current !== null && prev.current !== value)
      setGhost(money ? inr(prev.current) : String(prev.current));
    prev.current = value;
    const t0 = performance.now(),
      dur = 650;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(from + (value - from) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const g = setTimeout(() => setGhost(null), 760);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(g);
    };
  }, [value]);
  const text =
    value === null ? "–" : money ? inr(shown) : String(Math.round(shown));
  return (
    <div className={"kpi " + (tone || "") + (loading ? " loading" : "")}>
      <div className="klabel">
        <i>{icon}</i>
        <strong>{label}</strong>
      </div>
      <div className="kval">
        <b>{text}</b>
        {ghost && (
          <b className="ghostnum" aria-hidden>
            {ghost}
          </b>
        )}
      </div>
      <small>{note}</small>
    </div>
  );
}

function Memories({
  s,
  recalled,
  fresh,
  busy,
  toggle,
}: {
  s: Session;
  recalled: Set<string>;
  fresh: string[];
  busy: boolean;
  toggle: (id: string) => void;
}) {
  return (
    <>
      <strong>Memories ({s.records.length})</strong>
      <div className="mems">
        {s.records.length === 0 && (
          <p className="empty">
            Nothing yet. Close this incident and Echo Trace retains what it
            proved.
          </p>
        )}
        <AnimatePresence initial={false}>
          {[...s.records].reverse().map((m) => (
            <motion.div
              layout
              key={m.id}
              className={
                "mem " +
                (m.off ? "off " : "") +
                (fresh.includes(m.id) ? "fresh" : "")
              }
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: m.off ? 0.55 : 1, height: "auto" }}
              transition={{ duration: 0.4, ease }}
            >
              <div className="split">
                <span className="kind">
                  {m.kind}
                  {fresh.includes(m.id) && <em className="new">new</em>}
                  {recalled.has(m.id) && !m.off && (
                    <em className="hit">recalled</em>
                  )}
                </span>
                <button
                  className={"toggle " + (m.off ? "" : "on")}
                  role="switch"
                  aria-checked={!m.off}
                  aria-label={(m.off ? "Turn on " : "Turn off ") + m.id}
                  disabled={busy}
                  onClick={() => toggle(m.id)}
                >
                  <motion.i
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                  />
                </button>
              </div>
              <p>{m.summary}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}

function Graph({ r, scanning }: { r: Result; scanning: boolean }) {
  const cells = r.window;
  const flagged = new Set(r.flagged.map((f) => f.order));
  const show = cells.length > 40;
  const visible = (
    show
      ? cells.filter(
          (c) =>
            flagged.has(c.order) ||
            c.order === r.complaint.order ||
            r.edges.some((e) => e.source === c.order),
        )
      : cells
  )
    .slice()
    .sort((a, b) => +new Date(a.packed) - +new Date(b.packed));
  const stations = [...new Set(visible.map((c) => c.station))].sort();
  const W = 1000,
    lane = 92,
    H = Math.max(160, stations.length * lane + 50);
  const step = (W - 200) / Math.max(1, visible.length - 1);
  const xAt = (i: number) =>
    150 + (visible.length > 1 ? i * step : (W - 200) / 2);
  const pos = useMemo(() => {
    const m: Record<string, [number, number]> = {};
    visible.forEach((c, i) => {
      m[c.order] = [
        xAt(i),
        40 + stations.indexOf(c.station) * lane + lane / 2 - 10,
      ];
    });
    return m;
  }, [r]);
  const [hover, setHover] = useState<Cell | null>(null);
  const after = r.restart
    ? visible.findIndex((c) => +new Date(c.packed) >= +new Date(r.restart!.at))
    : -1;
  const restartX =
    after < 0
      ? null
      : after === 0
        ? Math.max(48, xAt(0) - 30)
        : (xAt(after - 1) + xAt(after)) / 2;
  const nodeDelay = (i: number) =>
    0.05 + i * Math.min(0.06, 0.9 / Math.max(1, visible.length));
  const edgeStart = nodeDelay(visible.length) + 0.1;
  return (
    <div className={"swapgraph " + (scanning ? "scanning" : "")}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Swap reconstruction"
      >
        <defs>
          <marker
            id="ah"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="#2557e7" />
          </marker>
          <linearGradient id="edge" x1="0" x2="1">
            <stop offset="0" stopColor="#7d9bff" />
            <stop offset="1" stopColor="#2557e7" />
          </linearGradient>
        </defs>
        {stations.map((st, i) => (
          <motion.g
            key={st}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.04 * i }}
          >
            <rect
              x="0"
              y={30 + i * lane}
              width={W}
              height={lane - 8}
              rx="12"
              fill={i % 2 ? "#f6f8fc" : "#fafbfe"}
            />
            <text x="14" y={30 + i * lane + 19} className="lane">
              STATION {st}
            </text>
          </motion.g>
        ))}
        {restartX !== null && (
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <line
              x1={restartX}
              x2={restartX}
              y1="24"
              y2={H - 6}
              stroke="#e8890c"
              strokeWidth="1.5"
              strokeDasharray="4 5"
            />
            <rect
              x={restartX - 4}
              y="4"
              width="150"
              height="20"
              rx="10"
              fill="#fff4e5"
            />
            <text x={restartX + 6} y="18" className="restart">
              {r.restart!.printer} restart · {time(r.restart!.at)}
            </text>
          </motion.g>
        )}
        {r.edges.map((e, i) => {
          const a = pos[e.source],
            b = pos[e.target];
          if (!a || !b) return null;
          const mx = (a[0] + b[0]) / 2,
            my =
              a[0] <= b[0]
                ? Math.min(a[1], b[1]) - 36
                : Math.max(a[1], b[1]) + 36;
          return (
            <motion.path
              key={e.source + e.target}
              d={`M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`}
              fill="none"
              stroke="url(#edge)"
              strokeWidth="2.2"
              strokeLinecap="round"
              markerEnd="url(#ah)"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.75, ease, delay: edgeStart + i * 0.09 }}
            />
          );
        })}
        {visible.map((c, i) => {
          const [x, y] = pos[c.order];
          const me = c.order === r.complaint.order;
          const hit = flagged.has(c.order);
          return (
            <g
              key={c.order}
              style={{ animationDelay: nodeDelay(i) + "s" }}
              onMouseEnter={() => setHover(c)}
              onMouseLeave={() => setHover(null)}
              className="node"
            >
              {me && (
                <circle
                  cx={x}
                  cy={y}
                  r="18"
                  className="ping"
                  fill="none"
                  stroke="#e8890c"
                />
              )}
              <rect
                x={x - 14}
                y={y - 12}
                width="28"
                height="24"
                rx="7"
                fill={me ? "#fff3e3" : hit ? "#eaf0ff" : "#fff"}
                stroke={me ? "#e8890c" : hit ? "#2557e7" : "#cfd9e8"}
                strokeWidth={me || hit ? 2 : 1}
              />
              <path
                d={`M${x - 14} ${y - 4} H${x + 14} M${x} ${y - 12} V${y - 4}`}
                stroke={me ? "#f0b26a" : hit ? "#9db4f5" : "#e1e7f0"}
                strokeWidth="1"
              />
              {(me || hit) && (
                <text
                  x={x}
                  y={i % 2 ? y - 20 : y + 30}
                  textAnchor="middle"
                  className="nodetag"
                >
                  {c.order.slice(-5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <AnimatePresence>
        {hover && pos[hover.order] && (
          <motion.div
            className="tip"
            style={{
              left: `${(pos[hover.order][0] / W) * 100}%`,
              top: `${(pos[hover.order][1] / H) * 100}%`,
            }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <b>#{hover.order}</b>
            <span>Label: {hover.item}</span>
            {hover.likely !== hover.sku && (
              <span className="alertx">Likely holds another item</span>
            )}
            <span>
              Station {hover.station} · {time(hover.packed)} · {hover.measured}{" "}
              g
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {show && (
        <small>
          {cells.length} records screened · showing the ones involved
        </small>
      )}
    </div>
  );
}

function Curve({ s }: { s: Session }) {
  const h = s.history;
  const W = 520,
    H = 200;
  const pct = (x: Score) => (x.silent ? x.found / x.silent : 0);
  const X = (i: number) => 44 + (i * (W - 68)) / Math.max(1, s.total - 1);
  const Y = (v: number) => H - 32 - v * (H - 64);
  const line = (k: "on" | "off") =>
    h.map((row, i) => `${X(i)},${Y(pct(row[k]))}`).join(" ");
  const area = h.length
    ? `M${X(0)},${Y(0)} ` +
      h.map((row, i) => `L${X(i)},${Y(pct(row.on))}`).join(" ") +
      ` L${X(h.length - 1)},${Y(0)} Z`
    : "";
  return (
    <Card className="pad">
      <h3>Learning curve</h3>
      <p>Share of silent customers found in each closed incident.</p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="curve"
        role="img"
        aria-label="Learning curve"
      >
        <defs>
          <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#2557e7" stopOpacity="0.22" />
            <stop offset="1" stopColor="#2557e7" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((g) => (
          <g key={g}>
            <line x1="44" x2={W - 24} y1={Y(g)} y2={Y(g)} stroke="#e9eef6" />
            <text x="6" y={Y(g) + 4} className="axis">
              {g * 100}%
            </text>
          </g>
        ))}
        {Array.from({ length: s.total }, (_, i) => (
          <text key={i} x={X(i)} y={H - 8} className="axis" textAnchor="middle">
            {i + 1}
          </text>
        ))}
        {h.length > 0 ? (
          <g key={h.length}>
            <motion.path
              d={area}
              fill="url(#area)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            />
            <motion.polyline
              points={line("off")}
              fill="none"
              stroke="#a6b3c5"
              strokeWidth="2.5"
              strokeDasharray="6 5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            />
            <motion.polyline
              points={line("on")}
              fill="none"
              stroke="#2557e7"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease }}
            />
            {h.map((row, i) => (
              <circle
                key={i}
                className="dot"
                cx={X(i)}
                cy={Y(pct(row.on))}
                r="5"
                fill="#fff"
                stroke="#2557e7"
                strokeWidth="2.5"
                style={{ animationDelay: 0.15 + i * 0.08 + "s" }}
              >
                <title>{`${row.incident}: ${row.on.found}/${row.on.silent} found with memory, ${row.off.found} without`}</title>
              </circle>
            ))}
          </g>
        ) : (
          <text x={W / 2} y={H / 2} textAnchor="middle" className="axis">
            Close an incident to start the curve
          </text>
        )}
      </svg>
      <div className="row legend">
        <span>
          <i className="on" /> Memory on
        </span>
        <span>
          <i className="off" /> Memory off
        </span>
      </div>
    </Card>
  );
}

const STRATS: [string, string][] = [
  ["memory_on", "Echo Trace with memory"],
  ["fixed_rule", "Fixed expert rule"],
  ["memory_off", "Same agent, memory off"],
  ["check_all", "Weigh every parcel"],
];

function Bench({ e }: { e: Eval }) {
  return (
    <div className="benches">
      {(
        [
          ["totals", "HYD-01 + BLR-02", "Sites the agent was built against"],
          [
            "held_out",
            "PUN-03 (unseen)",
            "Added after tuning: 6 stations, day-shift swaps, heavier scale drift",
          ],
        ] as const
      ).map(([key, title, sub]) => (
        <div key={key} className="bench">
          <div>
            <strong>{title}</strong>
            <small>{sub}</small>
          </div>
          {STRATS.map(([k, name], i) => {
            const t = e[key][k];
            return (
              <div
                key={k}
                className={"brow " + (k === "memory_on" ? "best" : "")}
              >
                <div className="split">
                  <span>{name}</span>
                  <span>
                    F1 <b>{t.f1.toFixed(2)}</b> · found {t.found_after_first}/
                    {t.silent_after_first} ·{" "}
                    {t.false_alarms.toLocaleString("en-IN")} false alarms
                  </span>
                </div>
                <div className="bar">
                  <motion.i
                    initial={{ width: 0 }}
                    whileInView={{ width: t.f1 * 100 + "%" }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, ease, delay: 0.08 * i }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ))}
      <small>
        Scored on every incident after the first at each site, {e.incidents}{" "}
        incidents per site, synthetic data. Run python -m api.trace.evaluate to
        reproduce.
      </small>
    </div>
  );
}

function Evaluation({
  s,
  bench,
  busy,
  fastForward,
}: {
  s: Session;
  bench?: Eval;
  busy: boolean;
  fastForward: () => void;
}) {
  return (
    <div className="evalpage">
      <div className="tgrid">
        <Curve s={s} />
        <Card className="pad" delay={0.05}>
          <h3>
            <FastForward /> Replay incidents
          </h3>
          <p>
            Investigates, verifies and retains the next three incidents at{" "}
            {s.facility} with {s.live ? "live" : "simulated"} memory calls, so
            the learning curve fills without clicking through each one.
          </p>
          <button
            className="primary"
            disabled={busy || s.index >= s.total}
            onClick={fastForward}
          >
            {busy ? <span className="spin" /> : <FastForward />} Fast-forward 3
            incidents
          </button>
          {s.history.length > 0 && (
            <table className="hist">
              <thead>
                <tr>
                  <th>Incident</th>
                  <th>With memory</th>
                  <th>Memory off</th>
                </tr>
              </thead>
              <tbody>
                {s.history.map((h) => (
                  <tr key={h.incident}>
                    <td>{h.incident}</td>
                    <td>
                      <b>
                        {h.on.found}/{h.on.silent}
                      </b>
                    </td>
                    <td>
                      {h.off.found}/{h.off.silent}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
      <Card className="pad" delay={0.1}>
        <h3>
          <Gauge /> Benchmark
        </h3>
        <p>
          Same sealed incidents for every strategy. Only Echo Trace with memory
          learns between incidents.
        </p>
        {bench ? <Bench e={bench} /> : <div className="skeleton tall" />}
      </Card>
    </div>
  );
}

function Activity({ s }: { s: Session }) {
  const [openAt, setOpen] = useState<string | null>(null);
  return (
    <Card className="pad activity" delay={0.1}>
      <div className="split">
        <h3>
          <Layers /> Hindsight activity
        </h3>
        <span className={"chip " + (s.live ? "green" : "")}>
          {s.live ? "Live" : "Simulated"}
        </span>
      </div>
      <small className="bankid">bank {s.bank}</small>
      <div className="ops">
        {s.log.length === 0 && <p className="empty">No calls yet.</p>}
        {s.log.map((x, i) => {
          const key = x.at + x.op + i;
          return (
            <div
              key={key}
              className={"op " + (x.failed ? "failed" : "")}
              onClick={() => setOpen(openAt === key ? null : key)}
            >
              <div className="split">
                <span className="opname">
                  <i className={"dot " + x.op} />
                  {x.op}
                  {x.live && !x.failed && <em className="livechip">live</em>}
                </span>
                <time>{x.failed ? "failed" : `${x.ms} ms`}</time>
              </div>
              <small>
                {x.failed
                  ? x.error
                  : x.op === "retain"
                    ? `${x.docs?.length || 0} memories · ${x.docs?.join(", ")}`
                    : x.op === "recall"
                      ? `${x.hits?.length || 0} results returned`
                      : x.op === "reflect"
                        ? x.structured
                          ? "structured belief returned"
                          : "profile returned"
                        : "memory bank ready"}
                {x.tokens
                  ? ` · ${x.tokens.toLocaleString("en-IN")} tokens`
                  : ""}
              </small>
              <AnimatePresence initial={false}>
                {openAt === key && x.hits && x.hits.length > 0 && (
                  <motion.ul
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    {x.hits.map((h, j) => (
                      <li key={j}>
                        <b>{h.doc || h.type}</b> {h.text}
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
