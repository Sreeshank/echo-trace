import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import type { components } from "./schema";
export type Snapshot = components["schemas"]["Snapshot"];
export type Parcel = components["schemas"]["Parcel"];
export type Action = Partial<components["schemas"]["Action"]>;
export type Props = {
  s: Snapshot;
  go: (i: number) => void;
  batch: (b: string) => void;
  send: (a: Action) => Promise<Snapshot | undefined>;
  url: string;
  dialog: (name: string) => void;
  refresh: () => Promise<void>;
  start: (type: string) => Promise<void>;
  physical: boolean;
};
export const pad = (n: number) => String(n).padStart(2, "0");
export const date = (d: string, time = false) =>
  new Date(d).toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
export const api = (import.meta.env.VITE_API_URL || "") + "/api/v1";
export async function request(path: string, data?: unknown) {
  const r = await fetch(
    path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!r.ok) {
    const m = await r.json();
    throw Error(
      typeof m.detail === "string" ? m.detail : "Check your input and retry.",
    );
  }
  return r.json();
}
export function Icon({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button className="icon" aria-label={title} title={title} onClick={onClick}>
      {children}
    </button>
  );
}
export function Modal({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog">
        <div className="split">
          <h2>{title}</h2>
          <Icon title="Close" onClick={close}>
            <X />
          </Icon>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Head({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <div className="head split">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <div className="row actions">{children}</div>
    </div>
  );
}
export function Batch({ s, batch }: Pick<Props, "s" | "batch">) {
  return (
    <select
      aria-label="Batch"
      value={s.batch}
      onChange={(e) => batch(e.target.value)}
    >
      {["ET-041", "B-62", "B-73", "B-84", "Blind"].map((id, i) => (
        <option key={id} value={id}>
          {id} ·{" "}
          {["Complaint", "Original route", "New shift", "Control", "Trial"][i]}
        </option>
      ))}
    </select>
  );
}
