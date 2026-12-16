import {
  lazy,
  Suspense,
  useState,
  useRef,
  useEffect,
  Component,
  type ReactNode,
} from "react";
import {
  Crosshair,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Printer,
  ScanLine,
  ArrowRight,
  ArrowUp,
} from "lucide-react";
import { type Parcel, type Snapshot, pad, date, Icon } from "./ui";
const Scene = lazy(() => import("./Scene"));
class Safe extends Component<
  { children: ReactNode; fail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
type Base = {
  rows: Parcel[];
  idx: number;
  hover: number;
  prior: number;
  select: (i: number) => void;
  peek: (i: number) => void;
  inspect: () => void;
  events: () => void;
  t?: number;
};
export type FloorProps = Base & {
  ready: () => void;
  fail: () => void;
  angle: number;
  tilt: number;
  zoom: number;
  fit: boolean;
};
function Vector({ rows, idx, select, peek, hover, prior, t }: Base) {
  return (
    <svg viewBox="0 0 680 300" className="vector" aria-label="Packing lanes">
      {rows.map((p, i) => {
        const color =
          i === idx ? "#2557e7" : i === prior ? "#ce7200" : "#92a5ba";
        return (
          <g
            key={p.id}
            transform={"translate(30 " + (14 + 71 * i) + ")"}
            onClick={() => select(i)}
            onMouseEnter={() => peek(i)}
            onMouseLeave={() => peek(-1)}
            style={{ cursor: "pointer" }}
          >
            <rect
              width="620"
              height="58"
              rx="10"
              fill={hover === i ? "#e8efff" : "#fff"}
              stroke={color}
              strokeWidth={idx === i ? 3 : 1}
            />
            <rect x="10" y="10" width="44" height="38" rx="7" fill="#203650" />
            <rect x="17" y="18" width="30" height="7" fill="#ffb445" />
            <path d="M20 31h25v11H20" fill="white" />
            <text x="69" y="36" fontSize="21" fill="#233752">
              {p.route} · {pad(p.station)}
            </text>
            <path
              d="M255 29H482"
              stroke={color}
              strokeWidth="4"
              strokeDasharray={prior === i ? "10 6" : undefined}
              pathLength="1"
              style={
                t !== undefined && i === idx
                  ? {
                      strokeDasharray: 1,
                      strokeDashoffset: 1 - Math.min(1, 2 * t),
                    }
                  : {}
              }
            />
            <path
              d="M460 19l12 10-12 10"
              stroke={color}
              strokeWidth="4"
              fill="none"
            />
            <rect
              x="489"
              y="9"
              width="119"
              height="40"
              rx="7"
              fill={i === idx ? "#2557e7" : "#edf2f8"}
            />
            <text
              x="504"
              y="36"
              fontSize="22"
              fontWeight="700"
              fill={i === idx ? "white" : "#203650"}
            >
              #{p.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export function Floor(p: Base) {
  const [ok, setOk] = useState(false),
    [fail, setFail] = useState(
      () => !document.createElement("canvas").getContext("webgl2"),
    ),
    [plan, setPlan] = useState(false);
  const [zoom, Z] = useState(1),
    [large, L] = useState(false),
    [angle, A] = useState(0.775),
    [tilt, T] = useState(0.474),
    [fit, F] = useState(false);
  const drag = useRef<number[]>([]),
    box = useRef<HTMLDivElement>(null);
  const { idx, rows, t } = p,
    film = t !== undefined,
    show = ok && !plan && !fail;
  useEffect(() => {
    F(false);
  }, [idx]);
  useEffect(() => {
    if (!large) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") L(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [large]);
  return (
    <div
      className={film ? "movie" : large ? "map card big" : "map card"}
      ref={box}
    >
      <div
        className={"surface " + (show ? "ready" : "")}
        onPointerDown={(e) => {
          if (film || !show || (e.target as Element).closest("button")) return;
          drag.current = [e.clientX, e.clientY, angle, tilt];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const [x, y, a, b] = drag.current;
          if (x === undefined) return;
          A(Math.max(-0.75, Math.min(1.55, a - (e.clientX - x) * 0.005)));
          T(Math.max(0.27, Math.min(0.91, b + (e.clientY - y) * 0.003)));
        }}
        onLostPointerCapture={() => (drag.current = [])}
      >
        {!show && (
          <div className="plan" style={{ transform: "scale(" + zoom + ")" }}>
            <Vector {...p} />
          </div>
        )}
        {!fail && !plan && (
          <Safe fail={() => setFail(true)}>
            <Suspense fallback={null}>
              <Scene
                {...p}
                angle={angle}
                tilt={tilt}
                fit={fit}
                zoom={zoom}
                ready={() => setOk(true)}
                fail={() => setFail(true)}
              />
            </Suspense>
          </Safe>
        )}
        {!film &&
          rows.map((r, j) => (
            <button
              key={r.id}
              aria-label={"Select parcel " + r.id}
              className="hotspot"
              onClick={() => p.select(j)}
              onMouseEnter={() => p.peek(j)}
              onMouseLeave={() => p.peek(-1)}
              onFocus={() => p.peek(j)}
              onBlur={() => p.peek(-1)}
            />
          ))}
        {film ? (
          <span className="tag">
            {t < 0.27
              ? "Printer P-04"
              : t < 0.73
                ? rows[idx].scan
                : "#" + rows[idx].id + " · Verified"}
          </span>
        ) : (
          <>
            <button className="tag" onClick={p.inspect}>
              <ScanLine /> #{rows[idx].id} ·{" "}
              {rows[idx].observed ? "View" : "Inspect"}
            </button>
            <button className="pin" onClick={p.events}>
              <Printer />
              Printer restart
            </button>
          </>
        )}
      </div>
      {!film && (
        <>
          <div className="maptop split">
            <div>
              <h3>Warehouse floor</h3>
              <small>{show ? "Drag to orbit" : "Select a lane"}</small>
            </div>
            <div className="row">
              <div className="seg">
                <button
                  disabled={fail}
                  className={!plan && !fail ? "active" : ""}
                  onClick={() => setPlan(false)}
                >
                  3D
                </button>
                <button
                  className={plan || fail ? "active" : ""}
                  onClick={() => {
                    setOk(false);
                    setPlan(true);
                  }}
                >
                  2D
                </button>
              </div>
              <Icon
                title={large ? "Minimize" : "Expand"}
                onClick={() => L(!large)}
              >
                {large ? <Minimize /> : <Maximize />}
              </Icon>
            </div>
          </div>
          <div className="mapbottom split">
            <small>
              ━　Selected route{" "}
              {p.prior >= 0 && <span className="amber"> · Previous</span>}
            </small>
            <div className="row">
              <Icon
                title="Zoom out"
                onClick={() => Z(Math.max(0.75, zoom - 0.15))}
              >
                <Minus />
              </Icon>
              <Icon
                title="Fit view"
                onClick={() => {
                  A(0.775);
                  T(0.474);
                  Z(1);
                  F(true);
                }}
              >
                <Crosshair />
              </Icon>
              <Icon
                title="Zoom in"
                onClick={() => {
                  F(false);
                  Z(Math.min(1.65, zoom + 0.15));
                }}
              >
                <Plus />
              </Icon>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function Replay({ s, open }: { s: Snapshot; open: () => void }) {
  const ref = useRef<HTMLElement>(null),
    [t, set] = useState(0),
    [visible, V] = useState(false);
  const [caseIndex, C] = useState(0),
    story = s.cases[caseIndex],
    r = story?.source;
  const idx = story?.rows.findIndex((p) => p.id === r?.parcel);
  function jump(k: number) {
    const el = ref.current!,
      panel = el.firstElementChild as HTMLElement;
    scrollTo({
      top:
        scrollY +
        el.getBoundingClientRect().top -
        parseFloat(getComputedStyle(panel).top) +
        ((el.offsetHeight - panel.offsetHeight) * k) / 2,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    const el = ref.current!;
    let frame = 0;
    function update() {
      frame = 0;
      const box = el.getBoundingClientRect(),
        panel = el.firstElementChild as HTMLElement;
      if (!panel || box.top > innerHeight || box.bottom < 0) return;
      V(true);
      const n = Math.max(
        0,
        Math.min(
          1,
          (parseFloat(getComputedStyle(panel).top) - box.top) /
            (el.offsetHeight - panel.offsetHeight),
        ),
      );
      set(
        matchMedia("(prefers-reduced-motion:reduce)").matches
          ? Math.round(n * 2) / 2
          : n,
      );
    }
    function handle() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", handle);
    window.addEventListener("resize", handle);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handle);
      window.removeEventListener("resize", handle);
    };
  }, [idx]);
  const k = t < 0.27 ? 0 : t < 0.73 ? 1 : 2;
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        ref.current!.getBoundingClientRect().top > innerHeight * 0.45 ||
        document.querySelector("dialog[open]") ||
        !(e.key === "ArrowLeft" || e.key === "ArrowRight") ||
        !r
      )
        return;
      jump(Math.max(0, Math.min(2, k + (e.key === "ArrowRight" ? 1 : -1))));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [k, r]);
  if (!r || idx < 0)
    return (
      <section ref={ref} id="story">
        <button className="card wide" onClick={open}>
          Case replay awaits a verified handoff · Open investigation{" "}
          <ArrowRight />
        </button>
      </section>
    );
  const p = story.rows[idx],
    noop = () => {};
  return (
    <section ref={ref} className="story" id="story">
      <div className="stage">
        {visible && (
          <Floor
            t={t}
            rows={story.rows}
            idx={idx}
            hover={-1}
            prior={-1}
            select={noop}
            peek={noop}
            inspect={noop}
            events={noop}
          />
        )}
        <div className="storytop split">
          <b>
            {s.cases.length > 1 ? (
              <select
                aria-label="Historical case"
                value={caseIndex}
                onChange={(e) => C(+e.target.value)}
              >
                {s.cases.map((c, i) => (
                  <option key={i} value={i}>
                    {c.source.batch} · #{c.source.parcel}
                  </option>
                ))}
              </select>
            ) : (
              r.batch
            )}{" "}
            · {s.facility} · {r.status}
          </b>
          <button
            onClick={() => scrollTo(0, Number(sessionStorage.returnY) || 0)}
          >
            Back to dispatch <ArrowUp />
          </button>
        </div>
        <div className="caption" key={k}>
          <strong>
            {date(r.effective)}　/　
            {[story.trigger, p.time.slice(0, 5), story.verified][k]} IST
          </strong>
          <h2>
            {
              [
                "The printer restarted.",
                p.transfer
                  ? "One parcel changed lanes."
                  : "The parcel was scanned.",
                "The watch was found.",
              ][k]
            }
          </h2>
          <p>
            {
              [
                "P-04 restarted during a four-order packing window. " +
                  (r.batch === "ET-041"
                    ? "The restart alone could not explain the complaint."
                    : "There was no customer complaint. The scan triggered a review."),
                p.scan +
                  " placed #" +
                  p.id +
                  " at Station " +
                  pad(p.station) +
                  " on the " +
                  p.route.toLowerCase() +
                  " route.",
                "At " +
                  story.found +
                  " the operator found a watch in #" +
                  p.id +
                  ". " +
                  (r.batch === "ET-041"
                    ? "At " +
                      story.verified +
                      " they confirmed the match to order #298."
                    : "The order called for earbuds. The cause remains unconfirmed."),
              ][k]
            }
          </p>
          <button
            onClick={() =>
              k === 2
                ? r.batch === "ET-041"
                  ? open()
                  : (location.hash = "Memory")
                : jump(k + 1)
            }
          >
            <ArrowRight />
            {k === 2
              ? r.batch === "ET-041"
                ? "Open investigation"
                : "Open memory"
              : "Next scene"}
          </button>
        </div>
        <div className="chapters">
          <div className="rail">
            <div style={{ transform: "scaleX(" + t + ")" }} />
          </div>
          <div className="split">
            {["Printer restart", "Handoff", "Verification"].map((c, i) => (
              <button key={c} aria-pressed={k === i} onClick={() => jump(i)}>
                <b>0{i + 1}</b>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
