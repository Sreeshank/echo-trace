import type { Parcel } from "./ui";
import { Box } from "lucide-react";

function Product({ item }: { item: string }) {
  if (item === "Other") return <Box size={65} />;
  return (
    <svg
      viewBox="0 0 128 116"
      width="128"
      height="116"
      aria-label={item}
      role="img"
    >
      <defs>
        <linearGradient id="face" x2="1" y2="1">
          <stop stopColor="#385474" />
          <stop offset="1" stopColor="#071227" />
        </linearGradient>
        <linearGradient id="shell" x2=".25" y2="1">
          <stop stopColor="white" />
          <stop offset=".6" stopColor="#eaf3ff" />
          <stop offset="1" stopColor="#96b0ce" />
        </linearGradient>
        <linearGradient id="frame">
          <stop stopColor="#52698a" />
          <stop offset=".28" stopColor="#fafcff" />
          <stop offset=".71" stopColor="#8096ab" />
          <stop offset=".92" stopColor="#ebeef4" />
          <stop offset="1" stopColor="#425473" />
        </linearGradient>
      </defs>
      {item === "Watch" ? (
        <g transform="rotate(14 64 58)">
          <rect x="45" y="1" width="38" height="114" rx="10" fill="#183fbd" />
          <rect x="48" y="1" width="32" height="111" rx="9" fill="#315de4" />
          <rect x="94" y="44" width="8" height="15" rx="3" fill="url(#frame)" />
          <rect
            x="30"
            y="20"
            width="68"
            height="75"
            rx="19"
            fill="url(#frame)"
            stroke="#4d607b"
          />
          <rect
            x="34"
            y="23"
            width="60"
            height="68"
            rx="16"
            fill="url(#face)"
            stroke="#080e17"
            strokeWidth="3"
          />
          <circle
            cx="64"
            cy="57"
            r="23"
            fill="none"
            stroke="#93caff"
            strokeWidth="3"
            strokeDasharray="2 10.04"
          />
          <path
            d="M50 49 L64 57 78 43"
            stroke="white"
            strokeLinecap="round"
            strokeWidth="4"
            fill="none"
          />
          <path d="M64 57L72 73" stroke="#ff9a3e" strokeWidth="2" />
          <circle cx="64" cy="57" r="3" fill="#ff9a3e" />
        </g>
      ) : (
        <g transform="rotate(-7 64 58)">
          <rect
            x="15"
            y="12"
            width="98"
            height="47"
            rx="22"
            fill="url(#shell)"
            stroke="#6984a1"
          />
          <rect x="20" y="17" width="88" height="36" rx="17" fill="#90a7c1" />
          {[0, 1].map((i) => (
            <g transform={i ? "translate(128 0) scale(-1 1)" : ""} key={i}>
              <rect
                x="34"
                y="38"
                width="16"
                height="48"
                rx="8"
                fill="url(#shell)"
              />
              <ellipse
                cx="43"
                cy="41"
                rx="17"
                ry="15"
                fill="url(#shell)"
                stroke="#93a5c1"
              />
              <ellipse cx="38" cy="38" rx="5" ry="8" fill="#172945" />
              <circle cx="51" cy="43" r="2" fill="#193549" />
            </g>
          ))}
          <path
            d="M14 58Q64 53 114 58V78Q113 106 85 106H43Q16 105 14 78Z"
            fill="url(#shell)"
            stroke="#7087a1"
          />
          <circle cx="64" cy="73" r="3" fill="#04ac7a" />
        </g>
      )}
    </svg>
  );
}
export function Reveal({ parcel }: { parcel: Parcel }) {
  return (
    <div
      className={"unbox " + (parcel.observed ? "opened" : "sealed")}
      aria-live="polite"
    >
      <div className="packShadow" />
      <div className="pack" aria-hidden="true">
        <div className="packbase" />
        <div className="side wallBack">
          <div className="lid" />
        </div>
        <div className="side wallLeft">
          <div className="lid" />
        </div>
        <div className="side wallRight">
          <div className="lid" />
        </div>
        <div className="side wallFront">
          <div className="lid" />
          <b>#{parcel.id}</b>
        </div>
      </div>
      {parcel.observed && (
        <div className="product">
          <Product item={parcel.observed} />
        </div>
      )}
    </div>
  );
}
