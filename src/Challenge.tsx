import { useEffect, useState } from "react";
import {
  ArrowRight,
  Brain,
  Check,
  MessageSquareText,
  Package,
  ScanLine,
  Split,
  Sparkles,
  Watch,
  Printer,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
} from "lucide-react";
import { type Props, type Snapshot, pad, date, request, api } from "./ui";

type TraceProps = Props & {
  policy: string;
  off: boolean;
  toggle: () => void;
  reset: () => void;
};
export function MemoryTrace({
  s,
  go,
  off,
  policy,
  toggle,
  url,
  refresh,
  send,
  reset,
  physical,
}: TraceProps) {
  const r = s.revision,
    finding = s.support.find((x) => x.item === "Watch"),
    healthy = s.support.filter((x) => x.item === "Earbuds").length;
  const trial = s.challenge && s.batch === "B-73";
  const [expanded, expand] = useState(true),
    [error, fail] = useState(""),
    [asking, ask] = useState(false);
  const pending = s.sync === "Pending";
  const fixed = policy === "Fixed rule",
    sealed = s.parcels.every((p) => !p.observed);
  const next = s.parcels.find(
    (p) => p.id === (off ? s.orders[policy][0] : s.next_id) && !p.observed,
  );
  const match = next && next.score > 0 && !off;
  const reliable = !off && !!finding && !!r;
  const live = s.mode === "local" || s.mode === "cloud";
  const firstOff = s.parcels.find(
    (p) => p.id === s.orders["Memory off"][0] && !p.observed,
  );
  const firstOn = s.parcels.find((p) => p.id === s.next_id);
  const previous = s.records
    .filter((x) => x.kind === "Procedure" && r && x.effective < r.effective)
    .at(-1);
  async function generate() {
    ask(true);
    fail("");
    try {
      await request(url + "/reflect", {});
      await refresh();
    } catch (e) {
      fail(String(e));
    } finally {
      ask(false);
    }
  }
  return (
    <section
      className={"card tracepanel " + (trial ? "trial" : "")}
      aria-label="Memory trace"
    >
      <div className="tracehead split">
        <button
          className="traceTitle"
          onClick={() => expand(!expanded)}
          aria-expanded={expanded}
        >
          <Brain />
          What did Echo Trace remember?
          {expanded ? <ChevronUp /> : <ChevronDown />}
        </button>
        <div className="row">
          <small>
            {off
              ? fixed
                ? "Fixed rule · Station 06"
                : "Packing order only"
              : s.mode === "rehearsal"
                ? "Simulated recall"
                : s.sync}
          </small>
          <button
            role="switch"
            className="memoryswitch"
            aria-checked={!off}
            disabled={s.mode === "disabled"}
            onClick={toggle}
          >
            <span />
            Memory {off ? "off" : "on"}
          </button>
        </div>
      </div>
      {expanded && (
        <>
          {trial && (
            <ChallengeEditor
              s={s}
              send={send}
              reset={reset}
              locked={off || !finding || !r || pending}
            />
          )}
          <div
            className="nodes"
            key={[s.batch, r?.id, off, next?.id, healthy].join("-")}
          >
            <button onClick={() => go(1)}>
              <MessageSquareText />
              <span>
                <strong>Complaint</strong>
                <b>Order #298</b>
                <small>Watch ordered · Earbuds received</small>
              </span>
            </button>
            <button onClick={() => go(1)}>
              <Watch />
              <span>
                <strong>Verified finding</strong>
                <b>{s.cases[0]?.source.batch || "Unconfirmed"}</b>
                <small>
                  {s.cases[0]
                    ? "Watch in #" + s.cases[0].source.parcel
                    : "Check the handoff"}
                </small>
              </span>
            </button>
            <button onClick={() => go(2)} className={off ? "mutedNode" : ""}>
              <Brain />
              <span>
                <strong>{live ? "Hindsight" : "History"}</strong>
                <b>
                  {off
                    ? "Bypassed"
                    : finding
                      ? finding.id
                      : pending
                        ? "Retrieving…"
                        : "No matching case"}
                </b>
                <small>
                  {off
                    ? "No history applied"
                    : finding
                      ? healthy + " healthy transfer checks"
                      : "No adjustment"}
                </small>
              </span>
            </button>
            <button onClick={() => go(2)} className={off ? "mutedNode" : ""}>
              <Split />
              <span>
                <strong>Procedure</strong>
                <b>
                  {off
                    ? "Not applied"
                    : r
                      ? r.id +
                        " · " +
                        (previous
                          ? pad(previous.station) + " → "
                          : "Station ") +
                        pad(r.station)
                      : "No active route"}
                </b>
                <small>
                  {!off && r
                    ? date(r.effective, true) + " IST"
                    : "Check current scans"}
                </small>
              </span>
            </button>
            <div className="resultNode">
              <ScanLine />
              <span>
                <strong>Check first</strong>
                <b>{next ? "#" + next.id : "Complete"}</b>
                <small>
                  {next
                    ? next.scan +
                      " · " +
                      (fixed
                        ? "Fixed rule"
                        : match
                          ? "Interrupted transfer"
                          : "Packing order")
                    : "No sealed parcels"}
                </small>
              </span>
            </div>
          </div>
          <div className="tracefoot split">
            <div role="status">
              {s.prior &&
                sealed &&
                trial &&
                reliable &&
                next &&
                s.prior_revision && (
                  <b>
                    {s.prior_revision} #{s.prior} → {r!.id} #{next.id} ·{" "}
                  </b>
                )}
              {next
                ? off
                  ? fixed
                    ? "The fixed rule checks interrupted work at Station 06 first."
                    : "Memory off. The earliest sealed scan leads."
                  : match
                    ? "Only interrupted work at Station " +
                      pad(next.station) +
                      " matches."
                    : "No priority boost. Check in packing order."
                : "All parcels checked."}
              <small>
                Same inventory · Memory off {firstOff ? "#" + firstOff.id : "—"}{" "}
                / on {firstOn ? "#" + firstOn.id : "—"}{" "}
                {s.prior && sealed && trial ? "· Same sealed manifest" : ""}
              </small>
            </div>
            {live && (!physical || !sealed) && (
              <button
                disabled={
                  !reliable ||
                  s.sync !== "Indexed" ||
                  asking ||
                  s.synthesis === "Generating"
                }
                onClick={generate}
              >
                <Sparkles />
                {s.synthesis === "Generating" || asking
                  ? "Reflecting…"
                  : s.synthesis === "Unavailable"
                    ? "Retry Reflect"
                    : "Hindsight Reflect"}
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {reliable && s.synthesis === "Unavailable" && (
            <p className="advice">
              Reflect unavailable. The verified evidence above still determines
              priority.
            </p>
          )}
          {reliable && s.reflection && (!physical || !sealed) && (
            <div className="advice">
              <b>Hindsight Reflect · Advisory only</b>
              <p>{s.reflection}</p>
              <small>
                Evidence · {[r!.id, ...s.support.map((a) => a.id)].join(" / ")}
              </small>
            </div>
          )}
          {!trial && !physical && s.challenge && (
            <small>Choose B-73 to resume the judge challenge.</small>
          )}
        </>
      )}
    </section>
  );
}
function ChallengeEditor({
  s,
  send,
  reset,
  locked,
}: Pick<Props, "s" | "send"> & { reset: () => void; locked: boolean }) {
  const current = s.active || 6;
  function instruction(st: number) {
    return (
      "Starting this shift, interrupted orders from Station 04 go to Station " +
      pad(st) +
      " instead of Station " +
      pad(current) +
      "."
    );
  }
  const [text, set] = useState(instruction(current === 6 ? 8 : 6)),
    [dest, station] = useState<number | null>(null),
    [busy, B] = useState(false);
  useEffect(() => {
    let open = true;
    const timer = setTimeout(
      () =>
        request(api + "/parse/" + current, { text })
          .then((v) => {
            if (open) station(v.station);
          })
          .catch(() => {
            if (open) station(null);
          }),
      90,
    );
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [text, current]);
  const sealed = s.parcels.every((p) => !p.observed);
  const matching = s.parcels.find((p) => p.station === dest && p.transfer);
  async function approve() {
    B(true);
    try {
      const updated = await send({ action: "approve", note: text });
      if (updated) {
        reset();
        set("");
        station(null);
      }
    } finally {
      B(false);
    }
  }
  return (
    <div className="editorline">
      <div className="split">
        <b>
          <ArrowLeftRight /> Judge challenge · {s.batch}
        </b>
        <small>Current destination · Station {pad(current)}</small>
      </div>
      {!sealed ? (
        <p>
          Inspection recorded. Start a new challenge for four sealed parcels.
        </p>
      ) : (
        <>
          <div className="entry">
            <textarea
              rows={1}
              aria-label="Challenge instruction"
              maxLength={280}
              placeholder="Enter the next interrupted handoff from Station 04"
              value={text}
              onChange={(e) => {
                station(null);
                set(e.target.value);
              }}
            />
            <div className="row">
              {[6, 8].map((n) => (
                <button
                  key={n}
                  aria-pressed={dest === n}
                  disabled={current === n}
                  onClick={() => {
                    set(instruction(n));
                    station(n);
                  }}
                >
                  {pad(n)}
                </button>
              ))}
              <button
                className="primary"
                onClick={approve}
                disabled={locked || busy || !matching}
              >
                <Check />
                Approve route
              </button>
            </div>
          </div>
          <small>
            {locked
              ? "Turn on memory and wait for the current procedure and case."
              : matching
                ? "Preview only · " +
                  s.facility +
                  " / 04 → " +
                  pad(matching.station) +
                  " · " +
                  matching.scan +
                  " matches #" +
                  matching.id +
                  " · Effective " +
                  date(s.next_time, true) +
                  " IST"
                : text
                  ? "Use one new destination for this shift. Check the old station and try again."
                  : "Approved. Choose another station to reverse the change."}
          </small>
        </>
      )}
    </div>
  );
}

export function Physical({
  s,
  open,
  scan,
}: {
  s: Snapshot;
  open: () => void;
  scan: (id: number) => void;
}) {
  const count = s.parcels.filter((p) => p.observed).length;
  return (
    <section className="card physical">
      <div className="split">
        <h3>
          <Package />
          Physical demo · {count} of {s.parcels.length} checked
        </h3>
        <div className="row">
          {["B-62", "B-73"].includes(s.batch) && (
            <a
              href={"/labels-" + s.batch + ".html"}
              target="_blank"
              rel="noreferrer"
            >
              <Printer />
              Print labels
            </a>
          )}
          <button onClick={open}>
            <ScanLine />
            Scan label
          </button>
        </div>
      </div>
      <p>
        Choose a carton or scan its ID. Open it yourself and record what you
        see.
      </p>
      <div className="props">
        {s.parcels.map((p) => (
          <button key={p.id} onClick={() => scan(p.id)}>
            {p.observed ? <CheckCircle /> : <Package />}#{p.id} ·{" "}
            {p.observed || "Sealed"}
          </button>
        ))}
      </div>
    </section>
  );
}

export function ChallengeButton({ start }: Pick<Props, "start">) {
  return (
    <button className="challengeBtn" onClick={() => start("challenge")}>
      <ArrowRight />
      Judge challenge
    </button>
  );
}
