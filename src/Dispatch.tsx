import { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Box,
  ChevronRight,
  History,
  Play,
  RotateCcw,
  ScanLine,
  ArrowDownUp,
  CheckCircle2,
  QrCode,
} from "lucide-react";
import { motion } from "motion/react";
import { type Props, type Parcel, Head, Batch, Modal, pad, date } from "./ui";
import { Floor, Replay } from "./Floor";
type Detector = new (options: { formats: string[] }) => {
  detect: (video: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
function Camera({ found }: { found: (id: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [active, start] = useState(false),
    [error, E] = useState("");
  const Reader = (window as Window & { BarcodeDetector?: Detector })
    .BarcodeDetector;
  useEffect(() => {
    if (!active || !Reader) return;
    let stream: MediaStream | undefined,
      closed = false,
      timer = 0;
    function stop() {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function read() {
      try {
        if (!Reader) return;
        const detector = new Reader({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (closed || !video.current) {
          stop();
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        async function frame() {
          if (closed) return;
          const codes = await detector.detect(video.current!).catch(() => []);
          const id = codes[0]?.rawValue;
          if (id && /^\d+$/.test(id)) {
            found(id);
            stop();
            start(false);
          } else timer = window.setTimeout(frame, 180);
        }
        await frame();
      } catch {
        stop();
        E("Camera unavailable. Type the parcel ID.");
        start(false);
      }
    }
    read();
    return stop;
  }, [active, Reader, found]);
  return active ? (
    <>
      <video style={{ width: "100%" }} muted playsInline ref={video} />
      <button onClick={() => start(false)}>Stop camera</button>
    </>
  ) : Reader && isSecureContext ? (
    <>
      <button onClick={() => start(true)}>Use camera</button>
      <small>{error}</small>
    </>
  ) : (
    <small>Camera scanning unavailable here. Use manual entry.</small>
  );
}
import { MemoryTrace, Physical, ChallengeButton } from "./Challenge";
import { Reveal } from "./Reveal";
import { Glance } from "./Glance";
const echo = "Echo Trace";
export default function Dispatch(props: Props) {
  const { s, batch, go, send, physical } = props;
  const trial = s.challenge && s.batch === "B-73";
  const key = "selection-" + localStorage.run + s.batch;
  const [id, I] = useState(Number(sessionStorage[key])),
    [hover, H] = useState(-1),
    [policy, P] = useState(echo),
    [sort, Q] = useState("Priority"),
    [modal, M] = useState(""),
    [manual, U] = useState(""),
    [item, J] = useState<"Watch" | "Earbuds" | "Other" | "">(""),
    [previous, V] = useState(true),
    [saving, W] = useState(false);
  const rows = s.parcels,
    order = s.orders[policy],
    top = order.find((i) => !rows.find((r) => r.id === i)?.observed),
    p =
      rows.find((r) => r.id === id) ||
      rows.find((r) => r.id === top) ||
      rows[0],
    idx = rows.indexOf(p);
  const pending = rows.filter((r) => !r.observed).length,
    correct = p.observed === "Earbuds",
    hit = s.support.find((r) => r.item !== "Earbuds"),
    st = s.revision?.station,
    previousStation = s.records
      .filter(
        (r) =>
          r.kind === "Procedure" &&
          s.revision &&
          r.effective < s.revision.effective,
      )
      .at(-1)?.station,
    prior = rows.findIndex((r) => r.transfer && r.station === previousStation),
    changed = !!st && !!previousStation && st !== previousStation,
    matched = p.score > 0;
  const sorted = order.map((i) => rows.find((r) => r.id === i)!);
  if (sort === "Packed") sorted.sort((a, b) => a.time.localeCompare(b.time));
  if (sort === "Parcel") sorted.sort((a, b) => a.id - b.id);
  function select(n: number) {
    I(n);
    sessionStorage[key] = String(n);
  }
  function reset() {
    I(0);
    delete sessionStorage[key];
    Q("Priority");
    P(echo);
  }
  function toggle() {
    const next = policy === echo ? "Memory off" : echo;
    reset();
    P(next);
  }
  const trace = (
    <MemoryTrace
      {...props}
      policy={policy}
      toggle={toggle}
      off={policy !== echo || s.mode === "disabled"}
      reset={reset}
    />
  );
  function inspect() {
    J("");
    select(p.id);
    M(physical && !p.observed ? "physical" : "inspect");
  }
  function openCase() {
    sessionStorage.eventIndex = "1";
    go(1);
  }
  function choose(n: number) {
    select(n);
    if (innerWidth < 960)
      document
        .querySelector(".inspector")
        ?.scrollIntoView({ block: "nearest" });
  }
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        (e.target as Element).closest("select,input,textarea") ||
        document.querySelector("#story")!.getBoundingClientRect().top <
          innerHeight * 0.45
      )
        return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        choose(
          order[(order.indexOf(p.id) + (e.key === "ArrowUp" ? 3 : 1)) % 4],
        );
      }
      if (e.key === "Enter" && e.target === document.body) inspect();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  async function verify(physical = false) {
    if (physical && !item) return;
    W(true);
    const r = await send({
      action: "inspect",
      id: p.id,
      item: physical && item ? item : null,
      transfer: p.transfer,
    });
    W(false);
    M(r ? "inspect" : "");
  }
  const reason = p.observed
    ? correct
      ? "The observed item matched the order. Other parcels remain independent."
      : "The observed item differs from the order. Review the handoff before dispatch."
    : policy === "Memory off"
      ? "Only current scans count. Interrupted transfers receive no historical adjustment."
      : policy === "Packing order"
        ? "Packing order follows the earliest scan, regardless of history."
        : policy === "Fixed rule"
          ? "The original rule checks interrupted transfers to Station 06 first."
          : matched
            ? "A restart preceded this transfer to Station " +
              pad(p.station) +
              ". " +
              (changed
                ? s.revision?.id +
                  " replaced Station " +
                  pad(previousStation!) +
                  ". Only interrupted work qualifies."
                : "A verified mismatch followed the same handoff.")
            : p.transfer && st && st !== p.station
              ? "This transfer went to Station " +
                pad(p.station) +
                ". " +
                s.revision?.id +
                " directs interrupted work to Station " +
                pad(st) +
                "."
              : !s.revision || !hit
                ? s.sync === "Pending"
                  ? "Waiting for memory. The queue follows packing order until the finding and procedure return."
                  : "No matching history available. Check in packing order until both the finding and procedure are available."
                : !p.transfer
                  ? "No interrupted transfer on this scan. A restart alone does not establish a swap."
                  : "Correct checks offset the previous mismatch. Verify before drawing a conclusion.";
  const status = (r: Parcel) =>
    r.observed
      ? r.observed === "Earbuds"
        ? "Verified"
        : "Mismatch"
      : r.id === top
        ? "Check first"
        : "Queued";
  return (
    <>
      <Head
        title="Dispatch review"
        sub={
          s.facility +
          " / Station 04 / Batch " +
          s.batch +
          " · " +
          pending +
          " awaiting inspection"
        }
      >
        <Batch s={s} batch={batch} />
        {trial ? (
          <button onClick={() => props.start("challenge")}>
            New challenge
          </button>
        ) : (
          <ChallengeButton start={props.start} />
        )}
        <button
          onClick={() => {
            sessionStorage.returnY = scrollY;
            document.querySelector("#story")?.scrollIntoView({
              behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
                ? "instant"
                : "smooth",
            });
          }}
        >
          <RotateCcw />
          Case replay
        </button>
        <button onClick={() => go(3)}>
          <Play />
          Run comparison
        </button>
      </Head>
      <Glance
        live={s.mode === "local" || s.mode === "cloud"}
        open={() => go(4)}
      />
      {trial && trace}
      {physical && (
        <Physical
          s={s}
          open={() => {
            U("");
            M("scan");
          }}
          scan={(n) => {
            select(n);
            J("");
            M("physical");
          }}
        />
      )}
      {changed && policy === echo && (
        <div className="notice">
          <b>
            {s.revision?.id} · Station {pad(previousStation!)} → {pad(st!)}
          </b>{" "}
          Interrupted transfers only{" "}
          <button onClick={() => V(!previous)}>
            {previous ? "Hide" : "Show"} previous route
          </button>
        </div>
      )}
      <button className="primary compactAction" onClick={inspect}>
        <ScanLine />
        {p.observed ? "Review" : "Inspect"} #{p.id} · {status(p)}
      </button>
      <div className="grid">
        <Floor
          rows={rows}
          idx={idx}
          hover={hover}
          prior={
            policy === echo && changed && previous && prior !== idx ? prior : -1
          }
          select={(i) => select(rows[i].id)}
          peek={H}
          inspect={inspect}
          events={() => M("events")}
        />
        <aside className="card inspector">
          <h3>
            <ScanLine />{" "}
            {top === p.id ? "Recommended inspection" : "Parcel details"}
          </h3>
          <div className="details" key={p.id} aria-live="polite">
            <div className="split">
              <h2>Parcel #{p.id}</h2>
              <b
                className={
                  "badge " + (correct ? "ok" : p.observed ? "red" : "warn")
                }
              >
                {status(p)}
              </b>
            </div>
            <p>
              Earbuds　/　{p.route} · {pad(p.station)}　/　
              {p.observed ? "Opened" : "Sealed"}
            </p>
            <h4>
              {p.observed ? "Observed · " + p.observed : "Why this parcel?"}
            </h4>
            <p>{reason}</p>
          </div>
          {hit && policy === echo ? (
            <button
              className="evidence"
              onClick={hit.batch === "ET-041" ? openCase : () => go(2)}
            >
              <History />
              <span>
                Case {hit.batch} · {date(hit.effective)}
                <small>
                  {hit.item} found in #{hit.parcel} · {hit.status}
                </small>
              </span>
              <ArrowUpRight />
            </button>
          ) : (
            <button className="evidence" onClick={openCase}>
              <History />
              Review original complaint <ChevronRight />
            </button>
          )}
          <small>
            {pending === 0
              ? rows.every((r) => r.observed === "Earbuds")
                ? "No mismatch found"
                : "Checks complete · review mismatches"
              : p.observed
                ? "Recorded · " + pending + " still unverified"
                : "Contents unverified. Operator check required."}
          </small>
          {p.observed === "Watch" &&
          s.batch === "ET-041" &&
          !s.records.some((r) => r.batch === s.batch && r.item === "Watch") ? (
            <button className="primary" onClick={() => M("confirm")}>
              Review handoff
            </button>
          ) : p.observed && top ? (
            <button className="primary" onClick={() => select(top)}>
              Next parcel #{top}
            </button>
          ) : (
            <button className="primary" onClick={inspect}>
              <ScanLine />
              {p.observed ? "View inspection" : "Inspect parcel"}
            </button>
          )}
          <div className="inspectorLinks">
            <button className="link" onClick={() => M("events")}>
              View supporting events
            </button>
            {!trial && (
              <button className="link" onClick={() => M("trace")}>
                <History />
                Memory trace
              </button>
            )}
          </div>
        </aside>
      </div>
      <section className="card queue">
        <div className="split qhead">
          <h3>
            Inspection queue <span className="badge">{rows.length}</span>
          </h3>
          <div className="row">
            <button
              className="icon"
              title="Scan or enter parcel ID"
              aria-label="Enter parcel ID"
              onClick={() => {
                U("");
                M("scan");
              }}
            >
              <QrCode />
            </button>
            <div className="seg">
              {Object.keys(s.orders)
                .slice(0, 3)
                .map((name) => (
                  <button
                    key={name}
                    className={
                      policy === name ||
                      (policy === "Memory off" && name === "Packing order")
                        ? "active"
                        : ""
                    }
                    onClick={() => {
                      P(name);
                      Q("Priority");
                      select(s.orders[name][0]);
                    }}
                  >
                    {name}
                  </button>
                ))}
            </div>
          </div>
        </div>
        <div className="qrow labels">
          {[
            "Priority",
            "Parcel",
            "Expected item",
            "Packing route",
            "Packed",
            "Inspection",
          ].map((label) =>
            ["Priority", "Parcel", "Packed"].includes(label) ? (
              <button key={label} onClick={() => Q(label)}>
                {label}
                {label === "Packed" ? " · IST" : ""}
                {sort === label && <ArrowDownUp />}
              </button>
            ) : (
              <span key={label}>{label}</span>
            ),
          )}
        </div>
        {sorted.map((r) => (
          <motion.button
            layout="position"
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            key={r.id}
            className={
              "qrow " +
              (p.id === r.id ? "selected " : "") +
              (hover === rows.indexOf(r) ? "hover" : "")
            }
            onMouseEnter={() => H(rows.indexOf(r))}
            onMouseLeave={() => H(-1)}
            onFocus={() => H(rows.indexOf(r))}
            onBlur={() => H(-1)}
            onClick={() => choose(r.id)}
          >
            <b>{pad(order.indexOf(r.id) + 1)}</b>
            <b>
              <Box />#{r.id}
            </b>
            <span>Wireless earbuds</span>
            <span>
              {r.route} · {pad(r.station)}
            </span>
            <span>{r.time}</span>
            <span
              className={
                r.observed
                  ? r.observed === "Earbuds"
                    ? "green"
                    : "red"
                  : r.id === top
                    ? "blue"
                    : ""
              }
            >
              •　{status(r)}
            </span>
            <ChevronRight />
          </motion.button>
        ))}
      </section>
      {!trial && trace}
      <Replay s={s} open={openCase} />
      {modal === "trace" ? (
        <Modal close={() => M("")} title="Decision evidence">
          <div className="traceModal">{trace}</div>
        </Modal>
      ) : (
        modal && (
          <Modal
            close={() => M("")}
            title={
              modal === "events"
                ? "Supporting events"
                : modal === "scan"
                  ? "Identify parcel"
                  : modal === "confirm"
                    ? "Confirm order match"
                    : (p.observed
                        ? correct
                          ? "Item verified"
                          : "Mismatch found"
                        : "Inspect parcel") +
                      " #" +
                      p.id
            }
          >
            {modal === "events" ? (
              <>
                <h3>
                  #{p.id} · {policy}
                </h3>
                <p>{s.trigger} IST · P-04 restarted at Station 04.</p>
                <p>
                  {p.time} · {p.scan} · {p.route} at Station {pad(p.station)} ·{" "}
                  {p.transfer ? "Interrupted" : "Normal"}
                </p>
                <p>{s.alternative}</p>
                {policy !== echo ? (
                  <p>{reason}</p>
                ) : (
                  <>
                    <p>
                      Echo Trace adjustment +{p.score.toFixed(3)} ·{" "}
                      {s.revision?.id || "No current revision"} ·{" "}
                      {s.support.filter((r) => r.item === "Earbuds").length}{" "}
                      correct transfer checks
                    </p>
                    {[s.revision, ...s.support].map(
                      (r) => r && <small key={r.id}>{r.summary}</small>,
                    )}
                    {s.reflection && <p>Suggestion · {s.reflection}</p>}
                  </>
                )}
                <button onClick={() => go(2)}>Review memory</button>
                <button onClick={openCase}>Open case</button>
              </>
            ) : modal === "confirm" ? (
              <>
                <p>
                  Confirm the watch in #{p.id} belongs to order #298. {p.scan}{" "}
                  recorded {p.route} at Station {pad(p.station)}.{" "}
                  {p.transfer
                    ? "Approve this overflow destination."
                    : "No overflow transfer recorded."}
                </p>
                <button
                  className="primary"
                  onClick={async () => {
                    if (await send({ action: "confirm", id: p.id })) {
                      M("");
                      batch("B-62");
                    }
                  }}
                >
                  Confirm match and open B-62
                </button>
              </>
            ) : modal === "scan" ? (
              <>
                <p>
                  Scan with a keyboard reader or type the label ID. This
                  identifies the parcel only.
                </p>
                <Camera found={U} />
                {manual && !rows.some((r) => String(r.id) === manual) && (
                  <small className="red">No matching ID in {s.batch}.</small>
                )}
                <input
                  aria-label="Parcel ID"
                  autoFocus
                  placeholder="Parcel ID"
                  value={manual}
                  onChange={(e) => U(e.target.value.replace("#", "").trim())}
                />
                <button
                  disabled={!rows.some((r) => String(r.id) === manual)}
                  onClick={() => {
                    select(Number(manual));
                    J("");
                    M("physical");
                  }}
                >
                  Use this parcel
                </button>
              </>
            ) : (
              <>
                <Reveal parcel={p} />
                <h3>Expected · Wireless earbuds</h3>
                {p.observed ? (
                  <>
                    <p>
                      {p.source} · Observed {p.observed}
                    </p>
                    <button className="primary" onClick={() => M("")}>
                      Return to queue
                    </button>
                  </>
                ) : modal === "physical" ? (
                  <>
                    <label>
                      Observed item{" "}
                      <select
                        value={item}
                        onChange={(e) => J(e.target.value as typeof item)}
                      >
                        <option value="" disabled>
                          Select item
                        </option>
                        {["Earbuds", "Watch", "Other"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      disabled={saving || !item}
                      className="primary"
                      onClick={() => verify(true)}
                    >
                      Record physical observation
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      disabled={saving}
                      className="primary"
                      onClick={() => verify()}
                    >
                      <CheckCircle2 />
                      Open in simulation
                    </button>
                    <button
                      onClick={() => {
                        J("");
                        M("physical");
                      }}
                    >
                      Enter physical observation
                    </button>
                  </>
                )}
              </>
            )}
          </Modal>
        )
      )}
    </>
  );
}
