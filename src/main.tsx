import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "motion/react";
import {
  Boxes,
  Search,
  Brain,
  ChartNoAxesCombined,
  CircleHelp,
  ArrowRight,
  UserSearch,
  RefreshCw,
} from "lucide-react";
import { type Snapshot, type Action, Modal, api, request } from "./ui";
import Dispatch from "./Dispatch";
import { Investigations, Memory, Compare } from "./Pages";
import Trace from "./Trace";
import "@fontsource-variable/inter";
import "./style.css";
import "./polish.css";
const tabs = [
  "Dispatch",
  "Investigations",
  "Memory",
  "Compare",
  "Silent customers",
];
// The original workstation pages stay available behind ?lab for reference.
const lab = /[?&]lab\b/.test(location.search) || localStorage.lab === "1";
const order = lab ? [4, 0, 1, 2, 3] : [4];
const current = () => {
  const i = tabs.indexOf(decodeURIComponent(location.hash.slice(1)));
  return i < 0 || !order.includes(i) ? 4 : i;
};
function App() {
  const [tab, T] = useState(current),
    [batch, B] = useState(localStorage.batch || "B-62"),
    [run, R] = useState(localStorage.run || ""),
    [s, S] = useState<Snapshot>(),
    [error, E] = useState(""),
    [dialog, D] = useState(""),
    [guide, G] = useState(-1),
    [busy, H] = useState(false),
    [offline, O] = useState(false);
  const pos = useRef([0, 0, 0, 0]),
    latest = useRef(0),
    focus = useRef(0);
  const url = api + "/" + run + "/" + batch;
  const currentUrl = useRef(url);
  currentUrl.current = url;
  function go(i: number) {
    D("");
    location.hash = tabs[i];
    if (i === tab) scrollTo(0, 0);
  }
  function change(b: string) {
    localStorage.batch = b;
    B(b);
    pos.current[0] = 0;
    scrollTo(0, 0);
  }
  async function start(start = "sample") {
    try {
      E("");
      H(true);
      const fallback =
        start === "offline" ||
        (s?.mode === "rehearsal" && Boolean(localStorage.liveBookmark));
      if (start === "offline" && run && s?.mode !== "rehearsal")
        localStorage.liveBookmark = JSON.stringify({ run, batch });
      const data = await request(api + "/runs", {
        start: start === "offline" ? "sample" : start,
        rehearsal: fallback,
      });
      pos.current.fill(0);
      localStorage.run = data.run;
      R(data.run);
      S(undefined);
      change(
        start === "clean"
          ? "ET-041"
          : start === "blind"
            ? "Blind"
            : start === "challenge"
              ? "B-73"
              : "B-62",
      );
      if (run || current() !== 4) go(start === "clean" ? 1 : 0);
      G(-1);
    } catch (e) {
      E(String(e));
    } finally {
      H(false);
    }
  }
  function resume() {
    const prior = JSON.parse(localStorage.liveBookmark);
    localStorage.run = prior.run;
    R(prior.run);
    change(prior.batch);
    S(undefined);
    go(0);
    delete localStorage.liveBookmark;
  }
  async function refresh(fresh = false) {
    if (url !== currentUrl.current) return;
    const token = ++latest.current;
    try {
      const data = await request(url + (fresh ? "?fresh=true" : ""));
      if (url === currentUrl.current && token === latest.current) {
        S(data);
        E("");
      }
    } catch (e) {
      if (url === currentUrl.current && token === latest.current) E(String(e));
    }
  }
  async function send(a: Action) {
    if (busy || !s) return;
    H(true);
    E("");
    try {
      const data: Snapshot = await request(url, {
        version: s.version,
        key: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
        ...a,
      });
      if (url !== currentUrl.current) return;
      latest.current++;
      S(data);
      return data;
    } catch (e) {
      if (url !== currentUrl.current) return;
      E(String(e));
      D("");
    } finally {
      H(false);
    }
  }
  useEffect(() => {
    if (!run) {
      start();
      return;
    }
    refresh(true);
    let stream: EventSource | undefined;
    const timer = setTimeout(() => {
      stream = new EventSource(url + "/events");
      stream.onmessage = (e) => {
        O(false);
        if (Number(e.data) !== focus.current) refresh();
      };
      stream.onerror = () => O(true);
      stream.onopen = () => O(false);
    }, 500);
    return () => {
      clearTimeout(timer);
      stream?.close();
    };
  }, [url]);
  focus.current = s?.seq || 0;
  useEffect(() => {
    history.scrollRestoration = "manual";
    function nav() {
      pos.current[tab] = scrollY;
      T(current());
      D("");
      requestAnimationFrame(() => scrollTo(0, pos.current[current()]));
    }
    function key(e: KeyboardEvent) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target as Element).closest("input,textarea,select")
      )
        return;
      if (/^[1-5]$/.test(e.key) && order[+e.key - 1] !== undefined)
        go(order[+e.key - 1]);
    }
    window.addEventListener("hashchange", nav);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("hashchange", nav);
      window.removeEventListener("keydown", key);
    };
  }, [tab]);
  const tour = [
    "Follow the confirmed handoff in the evidence map.",
    "Read the verified finding and current procedure.",
    "Inspect the priority parcel or challenge the queue.",
    "Preview and confirm the new route, then test it on B-73.",
    "Play the comparison at the same budget.",
  ];
  function guideStep(n: number) {
    G(n === 5 ? -1 : n);
    if (n < 5) go([1, 2, 0, 2, 3][n]);
  }
  const props = s
    ? {
        s,
        go,
        batch: change,
        send,
        url,
        dialog: D,
        refresh,
        start,
        physical: s.physical,
      }
    : null;
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <div className="shell bar">
          <a href="#Silent%20customers" className="brand" onClick={() => go(4)}>
            <img src="/icon.svg?v=2" alt="" width="36" height="36" />
            Echo Trace
          </a>
          <nav>
            {order.map((i) => {
              const name = tabs[i];
              const I = [Boxes, Search, Brain, ChartNoAxesCombined, UserSearch][
                i
              ];
              return (
                <a
                  href={"#" + name}
                  key={name}
                  aria-current={tab === i ? "page" : undefined}
                >
                  <I />
                  {name}
                  {tab === i && (
                    <motion.i
                      layoutId="active"
                      transition={{ duration: 0.22 }}
                    />
                  )}
                </a>
              );
            })}
          </nav>
          <div className="tools">
            {lab && (
              <button
                className={
                  "connection " +
                  (s?.sync === "Indexed" && !offline ? "green" : "")
                }
                onClick={() => D("status")}
              >
                ●　
                {offline
                  ? "Reconnecting"
                  : s?.mode === "rehearsal"
                    ? "Rehearsal"
                    : s?.mode === "disabled"
                      ? "Memory off"
                      : s
                        ? "Hindsight · " + s.sync
                        : "Connecting"}
              </button>
            )}
            <button aria-label="Demo menu" onClick={() => D("help")}>
              <CircleHelp />
            </button>
            <b>OP</b>
          </div>
        </div>
      </header>
      <main className="shell" aria-busy={busy}>
        {error && (
          <div role="alert" className="notice">
            {error}
            <button onClick={() => (run ? refresh() : start())}>
              <RefreshCw />
              Retry
            </button>
            <button onClick={() => start()}>New run</button>
          </div>
        )}
        {s && s.mode === "rehearsal" && localStorage.liveBookmark && (
          <div className="notice">
            Isolated rehearsal · Live history preserved
            <button onClick={resume}>Resume live run</button>
          </div>
        )}
        {s && ["Review", "Offline"].includes(s.sync) && (
          <div className="notice" role="status">
            Memory unavailable · Verify the queue before acting.
            <button onClick={() => send({ action: "retry" })}>
              Retry memory
            </button>
            <button onClick={() => start("offline")}>
              Switch to rehearsal
            </button>
          </div>
        )}
        {guide >= 0 && (
          <div className="notice">
            {guide + 1}/5 · {tour[guide]}
            <button onClick={() => G(-1)}>Skip</button>
            <button onClick={() => guideStep(guide + 1)}>
              Next <ArrowRight />
            </button>
          </div>
        )}
        {tab === 4 ? (
          <div key="trace" className="enter">
            <Trace />
          </div>
        ) : props && s?.batch === batch ? (
          <div key={tab} className="enter">
            {tab === 0 ? (
              <Dispatch {...props} />
            ) : tab === 1 ? (
              <Investigations {...props} />
            ) : tab === 2 ? (
              <Memory {...props} />
            ) : (
              <Compare key={batch + props.s.version} {...props} />
            )}
          </div>
        ) : (
          !error && <p role="status">Loading inspection records…</p>
        )}
      </main>
      {dialog === "help" && (
        <Modal title="Demo menu" close={() => D("")}>
          <p>
            Four sealed parcels. One final check before dispatch. Follow the
            earlier case, then change where interrupted work goes.
          </p>
          <button className="primary" onClick={() => guideStep(0)}>
            Start guided demo <ArrowRight />
          </button>
          <button onClick={() => start("challenge")}>
            New judge challenge · B-73
          </button>
          <button onClick={() => start("physical")}>
            Physical demo · four cartons
          </button>
          {s?.mode !== "rehearsal" && (
            <button onClick={() => start("offline")}>
              Isolated offline rehearsal
            </button>
          )}
          <button onClick={() => start("clean")}>
            Start from first complaint
          </button>
          <button onClick={() => start()}>
            Jump to dispatch review · verified sample
          </button>
          <button onClick={() => start("blind")}>New blind run</button>
          <button onClick={() => start()}>Reset simulation</button>
          <small>
            Resets create isolated runs and preserve the old audit. A refresh
            reopens this run.
          </small>
          <h3>Keyboard shortcuts</h3>
          <p>
            1–4 switch tabs · ↑ ↓ select parcel · ← → step replay or timeline ·
            Enter activates · Esc closes
          </p>
        </Modal>
      )}
      {dialog === "status" && s && (
        <Modal title="System status" close={() => D("")}>
          <p>
            {s.mode === "rehearsal"
              ? "Simulated rehearsal · no Hindsight calls"
              : s.mode === "disabled"
                ? "Memory disabled"
                : "Hindsight " + s.mode + " · " + s.sync}
          </p>
          <p>
            {s.database} · deterministic parser ·{" "}
            {s.sample ? "verified sample history" : "clean start"}
          </p>
          <small>
            {s.reflection
              ? "Hindsight synthesis available"
              : "Deterministic explanation · no generated synthesis"}
          </small>
          <p>Last recall · {s.retrieved || "None"}</p>
          <button
            onClick={() => {
              send({ action: "retry" });
              D("");
            }}
          >
            Refresh memory
          </button>
        </Modal>
      )}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
