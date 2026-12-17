import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Brain,
  CircleCheck,
  FastForward,
  MessageSquareText,
  PackageSearch,
  Power,
  RotateCcw,
  ScanSearch,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Head, Modal, request } from "./ui";
import "./trace.css";

const base = (import.meta.env.VITE_API_URL || "") + "/api/v2/trace";
const inr = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });
const time = (d: string) =>
  new Date(d).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });

type Flag = {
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
type Eval = {
  facilities: Record<
    string,
    {
      incident: string;
      memory_on: Score;
      memory_off: Score;
      check_all: Score;
    }[]
  >;
  totals: Record<
    string,
    Score & {
      found_after_first: number;
      silent_after_first: number;
      reviewed: number;
    }
  >;
};

export default function Trace() {
  const [s, S] = useState<Session>();
  const [text, setText] = useState("");
  const [view, V] = useState<"on" | "off">("on");
  const [busy, B] = useState("");
  const [error, E] = useState("");
  const [draft, D] = useState<{
    order: string;
    message: string;
    writer: string;
  }>();
  const [bench, setBench] = useState<Eval>();

  async function call(path: string, data?: unknown, label = "busy") {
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
    if (next) setText(next.incident?.complaint || "");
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
        <Head title="Silent customers" sub="Starting a session…">
          <span />
        </Head>
        {error && <div className="notice">{error}</div>}
      </div>
    );
  const sid = "/sessions/" + s.id;
  const last = s.last;
  const r = last ? (view === "on" ? last.on : last.off) : undefined;
  const other = last ? (view === "on" ? last.off : last.on) : undefined;
  const recalled = new Set(last?.recalled || []);
  const done = s.index >= s.total;

  return (
    <div className="trace">
      <Head
        title="Silent customers"
        sub={`${s.facility} · ${s.city} · Incident ${Math.min(s.index + 1, s.total)} of ${s.total} · Memory: ${s.memory}${s.llm ? " · Reader: " + s.llm : ""}`}
      >
        <select
          aria-label="Facility"
          value={s.facility}
          onChange={(e) => begin(e.target.value)}
        >
          <option value="HYD-01">HYD-01 · Hyderabad</option>
          <option value="BLR-02">BLR-02 · Bengaluru</option>
        </select>
        <div className="seg" role="group" aria-label="Memory">
          <button
            className={view === "on" ? "active" : ""}
            onClick={() => V("on")}
          >
            <Brain /> Memory on
          </button>
          <button
            className={view === "off" ? "active" : ""}
            onClick={() => V("off")}
          >
            <Power /> Memory off
          </button>
        </div>
        <button onClick={() => begin()} disabled={!!busy}>
          <RotateCcw /> New session
        </button>
      </Head>
      {error && (
        <div role="alert" className="notice">
          {error}
        </div>
      )}

      <div className="tgrid top">
        <section className="card pad complaint">
          <div className="split">
            <h3>
              <MessageSquareText /> Customer complaint
            </h3>
            {s.incident && <span className="badge">{s.incident.id}</span>}
          </div>
          {done ? (
            <p>
              All {s.total} incidents at {s.facility} are closed. Start a new
              session or switch facility.
            </p>
          ) : (
            <>
              <textarea
                aria-label="Complaint"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="row wrap">
                <button
                  className="primary"
                  disabled={!!busy || !text.trim()}
                  onClick={() => call(sid + "/investigate", { text }, "run")}
                >
                  <ScanSearch />
                  {busy === "run"
                    ? "Investigating…"
                    : "Find affected customers"}
                </button>
                <button
                  className="link"
                  disabled={!!busy}
                  onClick={() =>
                    call(sid + "/autopilot", { count: 3 }, "auto").then(
                      (v) => v && setText(v.incident?.complaint || ""),
                    )
                  }
                  title="Investigate and close the next three incidents automatically"
                >
                  <FastForward /> Fast-forward 3 incidents
                </button>
              </div>
              {last && (
                <div className="parsed">
                  <span>
                    Order <b>#{last.on.complaint.order}</b>
                  </span>
                  <span>
                    Ordered <b>{last.on.complaint.expected_name}</b>
                  </span>
                  <span>
                    Received <b>{last.on.complaint.received_name}</b>
                  </span>
                  <span>
                    Station {last.on.complaint.station} · Printer{" "}
                    {last.on.complaint.printer}
                  </span>
                  <small>Read by {last.parsed.reader}</small>
                </div>
              )}
            </>
          )}
        </section>

        <section className="card pad kpis">
          <Kpi
            label="Silent customers found"
            value={r ? String(r.flagged.length) : "–"}
            note={
              r && other
                ? `${view === "on" ? "Memory off" : "Memory on"}: ${other.flagged.length}`
                : "Run an investigation"
            }
            tone="blue"
          />
          <Kpi
            label="Caught before they complain"
            value={r ? inr(r.exposure) : "–"}
            note="Item value + pickup and reship"
          />
          <Kpi
            label="Records screened"
            value={r ? String(r.reviewed.length) : "–"}
            note={r ? `Only ${r.flagged.length} cartons need opening` : ""}
          />
          <Kpi
            label="Memories used"
            value={
              last
                ? String(view === "on" ? r?.playbook.sources.length || 0 : 0)
                : "–"
            }
            note={
              last?.recall === "unavailable"
                ? "Recall unavailable, generic rule"
                : `${s.records.length} stored for ${s.facility}`
            }
          />
        </section>
      </div>

      {r && !r.error && (
        <>
          <section className="card pad">
            <div className="split">
              <div>
                <h3>
                  <PackageSearch /> Swap reconstruction
                </h3>
                <p>
                  Each arrow is an item that went into another customer's box.
                  The orange carton is the one that complained.
                </p>
              </div>
              <span className={"badge " + (view === "on" ? "blue" : "warn")}>
                {view === "on" ? "With memory" : "Generic rule"}
              </span>
            </div>
            <Graph r={r} />
          </section>

          <div className="tgrid">
            <section className="card customers">
              <div className="split pad">
                <h3>
                  <TriangleAlert /> Customers who have not complained yet
                </h3>
                <span className="badge">{r.flagged.length}</span>
              </div>
              {r.flagged.length ? (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Ordered → likely received</th>
                        <th>Evidence</th>
                        <th>Confidence</th>
                        <th>At risk</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {r.flagged.map((f) => (
                        <motion.tr
                          key={f.order}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <td>
                            <b>{f.customer}</b>
                            <small>
                              #{f.order} · {f.city}
                            </small>
                          </td>
                          <td>
                            {f.expected_name} → <b>{f.likely_name}</b>
                            <small>
                              Stn {f.station} · packed {time(f.packed)}
                            </small>
                          </td>
                          <td>
                            {f.evidence}
                            <small>
                              Scale {f.measured} g · expected{" "}
                              {f.weight_expected} g · fits {f.weight_likely} g
                            </small>
                          </td>
                          <td>
                            <div className="conf">
                              <i style={{ width: f.confidence * 100 + "%" }} />
                            </div>
                            <small>{Math.round(f.confidence * 100)}%</small>
                          </td>
                          <td>{inr(f.exposure)}</td>
                          <td>
                            <button
                              className="link"
                              onClick={async () => {
                                try {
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
                              Draft message
                            </button>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="pad">
                  No other customer is implicated by this search.
                  {view === "off" &&
                    " The generic rule only looks near the complaint's station."}
                </p>
              )}
            </section>

            <section className="card pad memory">
              <h3>
                <Brain /> What Echo Trace remembered
              </h3>
              <div className="playbooks">
                <div>
                  <strong>Generic rule</strong>
                  {last!.off.playbook.summary.map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                </div>
                <div className="learned">
                  <strong>Learned for {s.facility}</strong>
                  {last!.on.playbook.summary.map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                </div>
              </div>
              {last!.on.playbook.notes.length > 0 && (
                <ul className="notes">
                  {last!.on.playbook.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
              <strong>Memories ({s.records.length})</strong>
              <div className="mems">
                {s.records.length === 0 && (
                  <p>
                    Nothing yet. Close this incident and Echo Trace retains what
                    it proved.
                  </p>
                )}
                {[...s.records].reverse().map((m) => (
                  <div key={m.id} className={"mem " + (m.off ? "off" : "")}>
                    <div className="split">
                      <span className="kind">
                        {m.kind}
                        {recalled.has(m.id) && !m.off && (
                          <em className="hit">recalled</em>
                        )}
                      </span>
                      <button
                        className="link"
                        disabled={!!busy}
                        onClick={() =>
                          call(sid + "/toggle", { id: m.id }, "toggle")
                        }
                      >
                        {m.off ? "Turn on" : "Turn off"}
                      </button>
                    </div>
                    <p>{m.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="card pad closebar">
            <div>
              <h3>
                <CircleCheck /> Verify and learn
              </h3>
              <p>
                Open the flagged cartons and wait for late complaints. Echo
                Trace retains only what is verified, then moves to the next
                complaint.
              </p>
            </div>
            <button
              className="primary"
              disabled={!!busy}
              onClick={() =>
                call(sid + "/close", {}, "close").then(
                  (v) => v && setText(v.incident?.complaint || ""),
                )
              }
            >
              {busy === "close"
                ? "Retaining…"
                : "Open cartons and retain outcome"}
            </button>
          </section>
        </>
      )}
      {r?.error && <div className="notice">{r.error}</div>}

      {s.closed && !last && (
        <section className="card pad closed">
          <h3>
            <CircleCheck /> {s.closed.incident} closed · {s.closed.mechanism}
          </h3>
          <div className="row wrap facts">
            <span>
              <b>{s.closed.caught.length}</b> caught before complaint
            </span>
            <span>
              <b>{s.closed.false_alarms.length}</b> false alarms
            </span>
            <span>
              <b>{s.closed.late.length}</b> complained later
            </span>
            <span>
              <b>{s.closed.new.length}</b> memories retained
            </span>
          </div>
          <p>
            The next complaint is loaded above. Investigate it to see the
            learned playbook at work.
          </p>
        </section>
      )}

      <div className="tgrid">
        <Curve s={s} />
        <section className="card pad">
          <div className="split">
            <h3>
              <Sparkles /> Facility profile
            </h3>
            <button
              disabled={!!busy || !s.records.length}
              onClick={() => call(sid + "/reflect", {}, "reflect")}
            >
              {busy === "reflect"
                ? "Reflecting…"
                : s.live
                  ? "Hindsight Reflect"
                  : "Reflect"}
            </button>
          </div>
          <p className="reflection">
            {s.reflection ||
              "After an incident closes, Reflect summarises how this warehouse fails."}
          </p>
          {bench && <Bench e={bench} />}
        </section>
      </div>

      {draft && (
        <Modal close={() => D(undefined)} title={`Message for #${draft.order}`}>
          <textarea className="wide" defaultValue={draft.message} />
          <small>
            Written by {draft.writer}. Nothing is sent without a person
            approving it.
          </small>
          <button
            className="dark"
            onClick={() => navigator.clipboard?.writeText(draft.message)}
          >
            Copy
          </button>
        </Modal>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone?: string;
}) {
  return (
    <div className={"kpi " + (tone || "")}>
      <strong>{label}</strong>
      <motion.b key={value} initial={{ opacity: 0.2 }} animate={{ opacity: 1 }}>
        {value}
      </motion.b>
      <small>{note}</small>
    </div>
  );
}

function Graph({ r }: { r: Result }) {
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
  const step = (W - 140) / Math.max(1, visible.length - 1);
  const xAt = (i: number) =>
    90 + (visible.length > 1 ? i * step : (W - 140) / 2);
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
  const after = r.restart
    ? visible.findIndex((c) => +new Date(c.packed) >= +new Date(r.restart!.at))
    : -1;
  const restartX =
    after < 0
      ? null
      : after === 0
        ? Math.max(48, xAt(0) - 30)
        : (xAt(after - 1) + xAt(after)) / 2;
  return (
    <div className="swapgraph">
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
        </defs>
        {stations.map((st, i) => (
          <g key={st}>
            <rect
              x="0"
              y={30 + i * lane}
              width={W}
              height={lane - 8}
              rx="10"
              fill={i % 2 ? "#f7f9fc" : "#fbfcfe"}
            />
            <text x="12" y={30 + i * lane + 18} className="lane">
              Station {st}
            </text>
          </g>
        ))}
        {restartX !== null && restartX >= 0 && restartX <= W && (
          <g>
            <line
              x1={restartX}
              x2={restartX}
              y1="22"
              y2={H - 6}
              stroke="#e8890c"
              strokeDasharray="5 5"
            />
            <text x={restartX + 6} y="18" className="restart">
              {r.restart!.printer} restart {time(r.restart!.at)}
            </text>
          </g>
        )}
        {r.edges.map((e, i) => {
          const a = pos[e.source],
            b = pos[e.target];
          if (!a || !b) return null;
          const mx = (a[0] + b[0]) / 2,
            my =
              a[0] <= b[0]
                ? Math.min(a[1], b[1]) - 34
                : Math.max(a[1], b[1]) + 34;
          return (
            <motion.path
              key={i}
              d={`M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`}
              fill="none"
              stroke="#2557e7"
              strokeWidth="2"
              markerEnd="url(#ah)"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, delay: i * 0.08 }}
            />
          );
        })}
        {visible.map((c, i) => {
          const [x, y] = pos[c.order];
          const me = c.order === r.complaint.order;
          const hit = flagged.has(c.order);
          return (
            <g key={c.order} transform={`translate(${x},${y})`}>
              <rect
                x="-13"
                y="-11"
                width="26"
                height="22"
                rx="5"
                fill={me ? "#fff3e3" : hit ? "#e9efff" : "#fff"}
                stroke={me ? "#e8890c" : hit ? "#2557e7" : "#cfd9e8"}
                strokeWidth={me || hit ? 2 : 1}
              />
              <title>{`#${c.order} · ${c.item} · ${c.measured} g`}</title>
              {(me || hit) && (
                <text
                  y={i % 2 ? -18 : 28}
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
      {show && (
        <small>
          {cells.length} records screened, showing the ones involved.
        </small>
      )}
    </div>
  );
}

function Curve({ s }: { s: Session }) {
  const h = s.history;
  const W = 520,
    H = 190;
  const pct = (x: Score) => (x.silent ? x.found / x.silent : 0);
  const pts = (k: "on" | "off") =>
    h
      .map(
        (row, i) =>
          `${40 + (i * (W - 60)) / Math.max(1, s.total - 1)},${H - 30 - pct(row[k]) * (H - 60)}`,
      )
      .join(" ");
  return (
    <section className="card pad">
      <h3>Learning curve · this session</h3>
      <p>Share of silent customers found in each closed incident.</p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="curve"
        role="img"
        aria-label="Learning curve"
      >
        {[0, 0.5, 1].map((g) => (
          <g key={g}>
            <line
              x1="40"
              x2={W - 20}
              y1={H - 30 - g * (H - 60)}
              y2={H - 30 - g * (H - 60)}
              stroke="#e7edf5"
            />
            <text x="4" y={H - 26 - g * (H - 60)} className="axis">
              {g * 100}%
            </text>
          </g>
        ))}
        {Array.from({ length: s.total }, (_, i) => (
          <text
            key={i}
            x={40 + (i * (W - 60)) / Math.max(1, s.total - 1)}
            y={H - 8}
            className="axis"
            textAnchor="middle"
          >
            {i + 1}
          </text>
        ))}
        {h.length > 0 && (
          <>
            <polyline
              points={pts("off")}
              fill="none"
              stroke="#9aa9bd"
              strokeWidth="2.5"
              strokeDasharray="6 5"
            />
            <polyline
              points={pts("on")}
              fill="none"
              stroke="#2557e7"
              strokeWidth="3"
            />
            {h.map((row, i) => (
              <circle
                key={i}
                cx={40 + (i * (W - 60)) / Math.max(1, s.total - 1)}
                cy={H - 30 - pct(row.on) * (H - 60)}
                r="4.5"
                fill="#2557e7"
              />
            ))}
          </>
        )}
        {!h.length && (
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
    </section>
  );
}

function Bench({ e }: { e: Eval }) {
  const t = e.totals;
  const rows: [string, string][] = [
    ["memory_on", "Echo Trace with memory"],
    ["memory_off", "Same agent, memory off"],
    ["check_all", "Weigh every parcel"],
  ];
  return (
    <div className="bench">
      <strong>Benchmark · 16 sealed incidents, 2 warehouses</strong>
      <table>
        <thead>
          <tr>
            <th />
            <th>Found after 1st incident</th>
            <th>False alarms</th>
            <th>Caught ₹</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, name]) => (
            <tr key={k} className={k === "memory_on" ? "best" : ""}>
              <td>{name}</td>
              <td>
                {t[k].found_after_first}/{t[k].silent_after_first} (
                {Math.round(
                  (100 * t[k].found_after_first) / t[k].silent_after_first,
                )}
                %)
              </td>
              <td>{t[k].false_alarms.toLocaleString("en-IN")}</td>
              <td>{inr(t[k].saved)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>Synthetic data, computed live by api/trace/evaluate.py.</small>
    </div>
  );
}
