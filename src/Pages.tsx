import { useEffect, useState } from "react";
import {
  Brain,
  ArrowRight,
  ArrowLeft,
  Package,
  Printer,
  Warehouse,
  Split,
  ScanLine,
  CheckCircle,
  MessageSquareText,
  History,
  Plus,
  Minus,
  Maximize,
  Search,
  ChevronRight,
  Watch,
  Headphones,
  ShoppingBag,
  Play,
  Pause,
  StepForward,
  StepBack,
  RotateCcw,
  Lock,
  AlertCircle,
  ListOrdered,
  Workflow,
  Check,
} from "lucide-react";
import {
  type Props,
  type Snapshot,
  Head,
  Batch,
  Modal,
  Icon,
  pad,
  date,
  api,
  request,
} from "./ui";
function useSteps(fn: (n: number) => void) {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as Element).closest("input,select,textarea,dialog") ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight")
        fn(e.key === "ArrowRight" ? 1 : -1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
}
export function Investigations({ s, go, batch }: Props) {
  const found = s.records.find(
      (r) => r.item === "Watch" && r.batch === "ET-041",
    ),
    p = s.history.find((r) => r.transfer)!,
    active = s.history.find((r) => r.id === found?.parcel) || p;
  const [idx, X] = useState(1),
    [branch, B] = useState(s.history.indexOf(active)),
    [zoom, Z] = useState(1),
    [big, L] = useState(false),
    [modal, M] = useState(false),
    [report, R] = useState(""),
    [result, Y] = useState(""),
    [q, Q] = useState("");
  const rows = [
    ["Printer restarted", "Label printer P-04 came back online.", "12:18"],
    [
      "Overflow transfer",
      p.scan + " linked #" + p.id + " to Station " + pad(p.station) + ".",
      "12:19",
    ],
    ["Complaint received", "The customer reported a wrong item.", "13:58"],
  ];
  const checked = s.history.find((r) => r.observed === "Watch");
  if (checked)
    rows.push([
      "Watch found in #" + checked.id,
      "An operator checked the sealed parcel.",
      "14:06",
    ]);
  if (found)
    rows.push([
      "Swap confirmed",
      "The operator matched the watch to #298.",
      "14:09",
    ]);
  const r = s.history[branch];
  function step(i: number) {
    X(Math.max(0, Math.min(rows.length - 1, i)));
    B(s.history.indexOf(i > 2 ? active : p));
  }
  useSteps((n) => step(idx + n));
  function dispatch(id?: number) {
    if (id)
      sessionStorage["selection-" + localStorage.run + "ET-041"] = String(id);
    batch("ET-041");
    go(0);
  }
  function select(i: number) {
    B(i);
    X(1);
  }
  const search = q.trim().replace("#", "").toLowerCase();
  const matching = s.history.findIndex(
    (x) => String(x.id) === search || x.scan.toLowerCase() === search,
  );
  const none = search && matching === -1 && !["298", "et-041"].includes(search);
  const I = [Printer, Split, MessageSquareText, ScanLine, CheckCircle];
  return (
    <>
      <Head
        title="Investigations"
        sub={s.facility + " / Case ET-041 · 09 Dec 2026"}
      >
        <label className="search">
          <Search />
          <input
            placeholder="Search orders or cases"
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              const n = s.history.findIndex(
                (x) => String(x.id) === e.target.value.replace("#", ""),
              );
              if (n >= 0) select(n);
            }}
          />
        </label>
        <button className="dark" onClick={() => M(true)}>
          <Plus />
          New investigation
        </button>
      </Head>
      {none ? (
        <div className="card pad">
          No linked parcels · Try ET-041 or order #298
        </div>
      ) : (
        <>
          <div className="card report">
            <div className="row">
              <i>
                <MessageSquareText />
              </i>
              <div>
                <strong>Customer report</strong>
                <h2>“{s.report}”</h2>
                <small>Order #298 · Reported at 13:58 IST</small>
              </div>
            </div>
            <div>
              <strong>Case status</strong>
              <b className={"badge " + (found ? "ok" : "warn")}>
                {found ? "Swap verified" : "Under review"}
              </b>
            </div>
            <div>
              <strong>Linked parcels</strong>
              <b>{s.history.length} awaiting dispatch</b>
            </div>
            <div>
              <strong>Outcome</strong>
              <b className={found ? "green" : ""}>
                {found?.status || "Unverified"}
              </b>
            </div>
          </div>
          <div className="grid lower">
            <section
              className={"card graph " + (big ? "big" : "")}
              onKeyDown={(e) => {
                if (e.key === "Escape") L(false);
              }}
            >
              <div className="split pad">
                <h3>Evidence map</h3>
                <div className="row">
                  <Icon
                    title="Zoom out"
                    onClick={() => Z(Math.max(0.75, zoom - 0.1))}
                  >
                    <Minus />
                  </Icon>
                  <Icon
                    title="Zoom in"
                    onClick={() => Z(Math.min(1.5, zoom + 0.1))}
                  >
                    <Plus />
                  </Icon>
                  <Icon title="Expand evidence" onClick={() => L(!big)}>
                    <Maximize />
                  </Icon>
                </div>
              </div>
              <div className="grapharea">
                <div
                  className="network"
                  style={{ transform: "scale(" + zoom + ")" }}
                >
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M14 48H36M36 48V19" />
                    {s.history.map((a, i) => (
                      <path
                        key={a.id}
                        className={branch === i ? "trace" : ""}
                        onClick={() => select(i)}
                        d={
                          "M42 48 C51 48 48 " +
                          (16 + i * 21) +
                          " 55 " +
                          (16 + i * 21) +
                          " H85"
                        }
                      />
                    ))}
                  </svg>
                  <button
                    className="node on"
                    style={{ left: "4%", top: "48%" }}
                    onClick={() => step(2)}
                  >
                    <ShoppingBag />
                    <span>
                      Order #298<small>Delivered</small>
                    </span>
                  </button>
                  <button
                    className="node on"
                    style={{ left: "27%", top: "48%" }}
                    onClick={() => step(1)}
                  >
                    <Warehouse />
                    <span>
                      Station 04<small>Packing desk</small>
                    </span>
                  </button>
                  <button
                    className="node"
                    style={{ left: "27%", top: "19%" }}
                    onClick={() => step(0)}
                  >
                    <Printer />
                    <span>
                      Restart<small>Printer P-04</small>
                    </span>
                  </button>
                  {s.history.map((a, i) => (
                    <div key={a.id}>
                      <button
                        className={"node " + (branch === i ? "on" : "")}
                        style={{ left: "52%", top: 16 + i * 21 + "%" }}
                        onClick={() => select(i)}
                      >
                        <Split />
                        <span>
                          {a.route}
                          <small>Station {pad(a.station)}</small>
                        </span>
                      </button>
                      <button
                        className={
                          "node " + (a.observed === "Watch" ? "green" : "")
                        }
                        style={{ left: "77%", top: 16 + i * 21 + "%" }}
                        onClick={() => dispatch(a.id)}
                      >
                        {a.observed === "Watch" ? <Watch /> : <Headphones />}
                        <span>
                          #{a.id}
                          <small>{a.observed || "Unchecked"}</small>
                        </span>
                      </button>
                    </div>
                  ))}
                  <div className="mapnote card">
                    <b>{idx === 1 ? r.scan + " · " + r.time : rows[idx][0]}</b>
                    <p>
                      {idx === 1
                        ? "#" +
                          r.id +
                          " scanned at Station " +
                          pad(r.station) +
                          ". " +
                          (r.transfer
                            ? "Worker note · Interrupted work moved to the overflow bench."
                            : r.route)
                        : rows[idx][1]}
                    </p>
                  </div>
                </div>
              </div>
              <div className="split pad">
                <small>━　Selected path　 ┄　Other links</small>
                <button className="link" onClick={() => dispatch(r.id)}>
                  View linked orders <ArrowRight />
                </button>
              </div>
            </section>
            <section className="card timeline pad">
              <h3>
                Case timeline <span className="badge">IST</span>
              </h3>
              {rows.map(([title, body, time], i) => {
                const Id = I[i];
                return (
                  <button
                    className={idx === i ? "chosen" : ""}
                    key={title}
                    onClick={() => step(i)}
                  >
                    <i>
                      <Id />
                    </i>
                    <span>
                      <b>{title}</b>
                      <small>{body}</small>
                    </span>
                    <small>{time}</small>
                  </button>
                );
              })}
              <div className="row">
                <Icon title="Previous event" onClick={() => step(idx - 1)}>
                  <ArrowLeft />
                </Icon>
                <input
                  aria-label="Timeline"
                  type="range"
                  min="0"
                  max={rows.length - 1}
                  value={idx}
                  onChange={(e) => step(+e.target.value)}
                />
                <Icon title="Next event" onClick={() => step(idx + 1)}>
                  <ArrowRight />
                </Icon>
              </div>
              <button
                className="evidence"
                onClick={() => (found ? go(2) : dispatch(r.id))}
              >
                <Brain />
                {found ? "Open memory record" : "Inspect linked parcel"}{" "}
                <ArrowRight />
              </button>
            </section>
          </div>
        </>
      )}
      {modal && (
        <Modal title="New investigation" close={() => M(false)}>
          <p>
            Paste a synthetic report and order number. Only the sample order has
            packing scans.
          </p>
          <textarea
            aria-label="Customer report"
            value={report}
            onChange={(e) => {
              R(e.target.value);
              Y("");
            }}
          />
          <button
            className="primary"
            onClick={async () =>
              Y((await request(api + "/complaint", { text: report })).result)
            }
          >
            Find evidence
          </button>
          <b>{result}</b>
          {["ET-041", "Confirm order #298"].includes(result) && (
            <button
              onClick={() => {
                Q("");
                step(2);
                M(false);
              }}
            >
              Confirm #298 · Watch → Earbuds
            </button>
          )}
        </Modal>
      )}
    </>
  );
}
export function Memory({ s, go, batch, send }: Props) {
  const [query, Q] = useState(""),
    [filter, F] = useState("All records"),
    [selected, R] = useState(""),
    [history, H] = useState(false),
    [done, D] = useState(false);
  const current = s.active || 0;
  function draft(n: number) {
    return (
      "Starting this shift, send interrupted orders from Station 04 to Station " +
      pad(n) +
      (current ? " instead of Station " + pad(current) : "") +
      "."
    );
  }
  const [note, N] = useState(draft(current === 8 ? 6 : 8)),
    [dest, A] = useState<number | null>(null);
  const procedures = s.records.filter((r) => r.kind === "Procedure"),
    latest = procedures.at(-1),
    finding = s.records.find((r) => r.item === "Watch" && r.batch === "ET-041");
  const records = [
    ...procedures.reverse(),
    ...s.records.filter((r) => r.kind === "Outcome").reverse(),
  ];
  const chosen = records.find((r) => r.id === selected);
  function edit(n: string) {
    N(n);
    R("");
    D(false);
    A(null);
  }
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(
      () =>
        request(api + "/parse/" + current, { text: note })
          .then((d) => {
            if (alive) A(d.station);
          })
          .catch(() => A(null)),
      120,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [note, current]);
  function test() {
    batch("B-73");
    delete sessionStorage["selection-" + localStorage.run + "B-73"];
    go(0);
  }
  const ready = latest && ["Indexed", "Simulated"].includes(latest.status);
  return (
    <>
      <Head
        title="Memory"
        sub={
          s.facility +
          " / Shift history · Verified outcomes and warehouse procedures"
        }
      >
        <button onClick={() => H(true)}>
          <History />
          View history
        </button>
        <button
          className="dark"
          onClick={() => {
            edit("");
            document.querySelector("textarea")?.focus();
          }}
        >
          <Plus />
          Add memory
        </button>
      </Head>
      <div className="memorygrid">
        <section className="card bank">
          <div className="split pad">
            <h3>Memory bank</h3>
            <span className="badge">{records.length} records</span>
          </div>
          <label className="search">
            <Search />
            <input
              value={query}
              placeholder="Search cases or procedures"
              onChange={(e) => Q(e.target.value)}
            />
          </label>
          <div className="row filters">
            {["All records", "Procedures", "Outcomes"].map((n) => (
              <button
                className={n === filter ? "blue" : ""}
                key={n}
                onClick={() => F(n)}
              >
                {n}
              </button>
            ))}
          </div>
          {records
            .filter(
              (r) =>
                (filter === "All records" || filter === r.kind + "s") &&
                (r.summary + r.id + r.batch + r.kind + "overflow routing")
                  .toLowerCase()
                  .includes(query.toLowerCase()),
            )
            .map((r) => (
              <button
                className={
                  "record " + ((chosen || latest) === r ? "selected" : "")
                }
                key={r.id}
                onClick={() => R(r === latest ? "" : r.id)}
              >
                <i>
                  {r.kind === "Procedure" ? (
                    <Split />
                  ) : r.item === "Watch" ? (
                    <Watch />
                  ) : (
                    <Package />
                  )}
                </i>
                <span>
                  {r.kind === "Procedure"
                    ? "Overflow routing"
                    : r.item + " in #" + r.parcel}
                  <small>
                    {r.id} · Station {pad(r.station)}
                  </small>
                  <small className="blue">
                    ●{" "}
                    {r.kind === "Procedure" && r !== latest
                      ? "Replaced"
                      : r.status}
                  </small>
                </span>
                <small>{date(r.effective).slice(0, 6)}</small>
                <ChevronRight />
              </button>
            ))}
          {!records.length && <p className="pad">No verified records yet.</p>}
        </section>
        <section className="card editor pad">
          <div className="split">
            <div className="row">
              <i>
                <Split />
              </i>
              <div>
                <h2>{chosen ? chosen.id : "Overflow routing"}</h2>
                <small>
                  {chosen?.kind || latest?.id || "New procedure"} / {s.facility}{" "}
                  / Station 04
                </small>
              </div>
            </div>
            <b className="badge warn">
              {chosen
                ? chosen.status
                : done
                  ? latest?.status
                  : "Draft revision"}
            </b>
          </div>
          {chosen ? (
            <>
              <p>{chosen.summary}</p>
              <button onClick={() => R("")}>Back to procedure</button>
              <button
                onClick={() => {
                  batch(chosen.batch);
                  go(chosen.batch === "ET-041" ? 1 : 0);
                }}
              >
                View source
              </button>
            </>
          ) : (
            <>
              <label>
                <strong>Operator instruction</strong>
                <textarea
                  maxLength={280}
                  value={note}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <div className="split">
                <h3>Routing preview</h3>
                <small>
                  Effective{" "}
                  {date(done && latest ? latest.effective : s.next_time, true)}{" "}
                  IST
                </small>
              </div>
              <div className="routes">
                {[current, done ? current : dest].map((n, i) => (
                  <div className={"route " + (i ? "draft" : "")} key={i}>
                    <strong>
                      {i
                        ? done
                          ? "Approved route"
                          : "Proposed route"
                        : "Current route"}
                    </strong>
                    <div className="split">
                      <Printer />
                      <Package key={n} />
                      <Warehouse />
                    </div>
                    <div className="split">
                      <b>Station 04</b>
                      <b>{n ? "Station " + pad(n) : "Unassigned"}</b>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h4>Effect on the next batch</h4>
                <p>
                  {done
                    ? "Approved · " +
                      latest?.status +
                      ". Earlier decisions retain their original route."
                    : dest
                      ? "B-73 · " +
                        (finding
                          ? "#" +
                            s.previews[dest] +
                            " matches the proposed handoff."
                          : "A verified mismatch is still needed.") +
                        " Only interrupted transfers to Station " +
                        pad(dest) +
                        " qualify."
                      : "Specify interrupted orders from Station 04 to Station " +
                        (current === 8 ? "06" : "08") +
                        " for this shift."}
                </p>
              </div>
              {finding && (
                <button className="evidence" onClick={() => go(1)}>
                  <History />
                  Case {finding.batch} · Watch found in #{finding.parcel}{" "}
                  <ArrowRight />
                </button>
              )}
              <div className="split foot">
                <small>
                  {latest
                    ? latest.id + " · " + latest.status
                    : "No current procedure"}{" "}
                  {procedures[1] && " · Replaced " + procedures[1].id}
                </small>
                <div className="row">
                  <button onClick={test}>Test on new batch</button>
                  {done && !ready ? (
                    <button onClick={() => send({ action: "retry" })}>
                      Retry indexing
                    </button>
                  ) : done ? (
                    <button onClick={() => edit(draft(current === 8 ? 6 : 8))}>
                      New draft
                    </button>
                  ) : (
                    <button
                      disabled={!dest}
                      className="primary"
                      onClick={async () => {
                        if (await send({ action: "approve", note })) D(true);
                      }}
                    >
                      <Check />
                      Confirm change
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      {history && (
        <Modal title="Revision history" close={() => H(false)}>
          {records.map((r) => (
            <p key={r.id}>
              {r.summary} · {r.status}
            </p>
          ))}
          <button onClick={() => go(3)}>Compare with memory off</button>
        </Modal>
      )}
    </>
  );
}

import { Impact, type Suite } from "./Impact";
type Trial = {
  rows: { name: string; order: number[]; opened: string[] }[];
  benchmark: Record<
    string,
    { first: number; miss: number; checks: number; clean: number }
  >;
  revision: Snapshot["revision"];
  sources: string[];
};
export function Compare({ s, batch, go, url }: Props) {
  const pending = s.sync === "Pending" && s.records.length > 0;
  const key = "position-" + url + "-" + s.version;
  const [pinned, pin] = useState(Number(sessionStorage[key + "-seq"]) || s.seq);
  const [step, X] = useState(Number(sessionStorage[key]) || 0),
    [play, P] = useState(false),
    [speed, V] = useState(1),
    [budget, B] = useState(Number(sessionStorage[key + "-budget"]) || 4),
    [log, L] = useState(false),
    [details, D] = useState(false),
    [data, S] = useState<Trial>(),
    [error, E] = useState("");
  const [suites, load] = useState<Record<string, Suite>>({});
  const [group, G] = useState("Original sample");
  const [evaluatedBudget, completed] = useState(0);
  const [reportError, reportFail] = useState(false);
  useEffect(() => {
    let active = true;
    completed(0);
    reportFail(false);
    request(api + "/evaluation?budget=" + budget)
      .then((v) => {
        if (active) {
          load(v);
          completed(budget);
        }
      })
      .catch(() => {
        if (active) {
          load({});
          G("Original sample");
          reportFail(true);
        }
      });
    return () => {
      active = false;
    };
  }, [budget]);
  const sample: Suite = suites[group] || {
    total: 36,
    affected: 24,
    metrics: data?.benchmark || {},
  };
  const affected = sample.affected;
  function shift(n: number) {
    if (pending && n) return;
    if (!n) pin(s.seq);
    const next = Math.max(0, Math.min(budget, n));
    X(next);
    sessionStorage[key] = String(next);
    P(false);
  }
  useSteps((n) => shift(step + n));
  useEffect(() => {
    let ok = true;
    request(
      url +
        "/compare?step=" +
        step +
        "&budget=" +
        budget +
        "&seq=" +
        (step ? pinned : s.seq),
    )
      .then((d) => {
        if (ok) {
          E("");
          S(d);
        }
      })
      .catch((e) => E(String(e)));
    return () => {
      ok = false;
    };
  }, [step, budget, url, s.seq, pinned]);
  useEffect(() => {
    if (!step) {
      pin(s.seq);
      sessionStorage[key + "-seq"] = String(s.seq);
    }
  }, [s.seq, step]);
  useEffect(() => {
    sessionStorage[key + "-budget"] = String(budget);
    if (!play || pending) return;
    if (step >= budget) {
      P(false);
      return;
    }
    const t = setTimeout(() => {
      sessionStorage[key] = String(step + 1);
      X(step + 1);
    }, 900 / speed);
    return () => clearTimeout(t);
  }, [play, step, budget, speed, pending, key]);
  const rows = data?.rows || [],
    ended = step >= budget;
  const findings = rows.map((r) => r.opened.indexOf("Watch") + 1),
    delta = findings[0] - findings[2];
  return (
    <>
      <Head
        title="Compare"
        sub={
          s.facility +
          " / Station 04 / Batch " +
          s.batch +
          " · Same sealed manifest across strategies"
        }
      >
        <Batch s={s} batch={batch} />
        <button
          disabled={pending}
          className="dark"
          onClick={() => {
            shift(0);
            P(true);
          }}
        >
          <RotateCcw />
          Run again
        </button>
      </Head>
      {pending && (
        <div className="notice" role="status">
          Retrieving evidence. Replay will be available when the decision is
          ready.
        </div>
      )}
      {error ? (
        <div className="card pad">
          {error} <button onClick={() => go(0)}>Return to dispatch</button>
        </div>
      ) : (
        <>
          <section className="card compare">
            <div className="split pad">
              <div>
                <h3>
                  Inspection replay{" "}
                  <span className="badge blue">Simulation</span>
                </h3>
                <p>Stop at first mismatch · Cloned inventory</p>
              </div>
              <div className="row controls" inert={pending}>
                <select
                  aria-label="Inspection budget"
                  value={budget}
                  onChange={(e) => {
                    B(+e.target.value);
                    shift(0);
                  }}
                >
                  {[1, 2, 3, 4].map((x) => (
                    <option value={x} key={x}>
                      {x} {x === 1 ? "check" : "checks"}
                    </option>
                  ))}
                </select>
                <button onClick={() => V(3 - speed)}>{speed}×</button>
                <Icon title="Previous check" onClick={() => shift(step - 1)}>
                  <StepBack />
                </Icon>
                <Icon
                  title={play ? "Pause" : "Play"}
                  onClick={() => {
                    if (ended) shift(0);
                    P(!play);
                  }}
                >
                  {play ? <Pause /> : <Play />}
                </Icon>
                <Icon title="Next check" onClick={() => shift(step + 1)}>
                  <StepForward />
                </Icon>
              </div>
            </div>
            <div className="tracks">
              <div className="track labels">
                {[
                  "Strategy",
                  "Check 01",
                  "Check 02",
                  "Check 03",
                  "Check 04",
                  "First mismatch",
                ].map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </div>
              {rows.slice(0, details ? 5 : 3).map((r, i) => {
                const Id = [ListOrdered, Workflow, Brain, Brain, Workflow][i];
                return (
                  <div
                    className={"track " + (i === 2 ? "selected" : "")}
                    key={r.name}
                  >
                    <div className="row">
                      <i>
                        <Id />
                      </i>
                      <div>
                        <b>{r.name}</b>
                        <small>
                          {
                            [
                              "Earliest scan first",
                              "Original · Station 06",
                              data?.sources.length && data.revision
                                ? data.revision.id + " · " + data.sources[0]
                                : "No adjustment",
                              "Current scans only",
                              "Approved route",
                            ][i]
                          }
                        </small>
                      </div>
                    </div>
                    {r.order.map((id, j) => {
                      const item = r.opened[j];
                      return (
                        <div
                          key={id + String(item)}
                          className={
                            "check " +
                            (!item ? "" : item === "Watch" ? "warn" : "ok")
                          }
                        >
                          <span className="mini" />
                          <div>
                            <b>#{id}</b>
                            <small>{item || "Sealed"}</small>
                          </div>
                          {!item ? (
                            <Lock />
                          ) : item === "Watch" ? (
                            <AlertCircle />
                          ) : (
                            <CheckCircle />
                          )}
                        </div>
                      );
                    })}
                    <div>
                      <h3>
                        {findings[i]
                          ? findings[i] +
                            " check" +
                            (findings[i] > 1 ? "s" : "")
                          : ended
                            ? "None found"
                            : "Awaiting"}
                      </h3>
                      <small>
                        {findings[i]
                          ? "Parcel #" + r.order[findings[i] - 1]
                          : r.opened.length + " checked"}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="split pad">
              <button onClick={() => shift(0)}>
                <RotateCcw />
                Restart
              </button>
              <input
                type="range"
                disabled={pending}
                aria-label="Replay step"
                value={step}
                min={0}
                max={budget}
                onChange={(e) => shift(+e.target.value)}
              />
              <b>
                {step}/{budget}
              </b>
              <button className="link" onClick={() => L(true)}>
                View run log <ChevronRight />
              </button>
            </div>
          </section>
          <div className="grid lower">
            <div
              className="card pad metrics"
              aria-busy={!reportError && evaluatedBudget !== budget}
            >
              <h3>
                First-check success{" "}
                <span className="badge">Synthetic benchmark</span>
              </h3>
              <div className="suitepick">
                <p>
                  {affected} affected batches of {sample.total} ·{" "}
                  {!reportError && evaluatedBudget !== budget
                    ? "Updating…"
                    : "Budget " + budget}
                </p>
                <select
                  aria-label="Evaluation group"
                  value={group}
                  onChange={(e) => G(e.target.value)}
                  disabled={!suites[group]}
                >
                  {Object.keys(suites).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              {reportError && (
                <small role="status">
                  Extended evaluation unavailable. Showing the original sample.
                </small>
              )}
              {Object.entries(sample.metrics).map(([name, v]) => (
                <div className="metric" key={name}>
                  <b>{name}</b>
                  <div>
                    <div style={{ width: (v.first / affected) * 100 + "%" }} />
                  </div>
                  <small>
                    {v.first} / {affected}
                  </small>
                  <b>{Math.round((v.first / affected) * 100)}%</b>
                </div>
              ))}
              {sample.overlap && (
                <small>
                  First hits across affected batches · Both{" "}
                  {sample.overlap.both} · Echo Trace alone {sample.overlap.echo}{" "}
                  · Updated rule alone {sample.overlap.rule} · Neither{" "}
                  {sample.overlap.neither}
                </small>
              )}
              <button className="link" onClick={() => D(!details)}>
                {details ? "Hide" : "Show"} memory off and updated rule
              </button>
            </div>
            <div className="card pad change">
              <h3>What changed?</h3>
              <h2>
                {!ended
                  ? "Step " + step + " of " + budget
                  : findings[0] && findings[2]
                    ? delta === 0
                      ? "Packing order tied"
                      : Math.abs(delta) +
                        (delta > 0 ? " fewer" : " more") +
                        (Math.abs(delta) === 1 ? " check" : " checks")
                    : findings[2]
                      ? "Found within budget"
                      : "No Echo Trace find"}
              </h2>
              <p>
                {ended && Boolean(findings[0] && findings[2] && delta) && (
                  <small>Compared with packing order on {s.batch}</small>
                )}
                {ended && findings[4] && findings[4] === findings[2]
                  ? "The updated rule tied Echo Trace. "
                  : ""}
                {ended &&
                findings[4] &&
                (!findings[2] || findings[4] < findings[2])
                  ? "The updated rule found it sooner. "
                  : ""}
                {ended && findings[1] && findings[1] === findings[2]
                  ? "Fixed rule and Echo Trace tied. "
                  : ""}
                {data?.revision
                  ? "Interrupted transfers use Station " +
                    pad(data.revision.station) +
                    " under " +
                    data.revision.id +
                    ". The original rule keeps 06."
                  : "No retrieved procedure. Compare the current scans."}
              </p>
              <button className="evidence" onClick={() => go(2)}>
                Review procedure <ArrowRight />
              </button>
              <button className="link" onClick={() => go(1)}>
                Open source case
              </button>
            </div>
          </div>
          {suites[group] && (
            <div hidden={evaluatedBudget !== budget}>
              <Impact suite={sample} budget={budget} name={group} />
            </div>
          )}
        </>
      )}
      {log && (
        <Modal title="Run log" close={() => L(false)}>
          <small>
            Fixed rule frozen 09 Dec · All strategies use the same {budget}
            -check budget. No automatic holds.
          </small>
          {rows.map((r, i) => {
            const v = sample.metrics[r.name];
            return (
              <div key={r.name}>
                <b>{r.name}</b>
                <p>
                  {r.opened
                    .map((item, j) => "#" + r.order[j] + " " + item)
                    .join(" → ") || "Paused"}{" "}
                  {ended && !findings[i] ? "· No find" : ""}
                </p>
                <small>
                  {group} · {v.miss}/{affected} missed · {v.checks} checks
                  across {affected - v.miss} finds · {v.clean} checks on{" "}
                  {sample.total - affected} clean batches
                </small>
              </div>
            );
          })}
        </Modal>
      )}
    </>
  );
}
