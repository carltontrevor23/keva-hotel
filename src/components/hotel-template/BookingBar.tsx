"use client";

import { useEffect, useRef, useState } from "react";

// Booking widget — a fully custom UI shell (date-range calendar + occupancy
// popovers). Each popover anchors under its own field. It posts nowhere on
// purpose: wiring a real engine (SynXis, OPERA, Cloudbeds) is the integration a
// property pays SUUR for.

type Pop = "dates" | "guests" | "rooms" | null;
const DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const fmt = (d: Date | null) =>
  d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null;
const sameDay = (a: Date | null, b: Date | null) =>
  !!a && !!b && a.toDateString() === b.toDateString();
const startOfToday = () => {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
};
function monthCells(y: number, m: number): (Date | null)[] {
  const start = (new Date(y, m, 1).getDay() + 6) % 7; // Monday-first
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (Date | null)[] = Array(start).fill(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));
  return cells;
}

export default function BookingBar({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState<Pop>(null);
  const [ci, setCi] = useState<Date | null>(null);
  const [co, setCo] = useState<Date | null>(null);
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [view, setView] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Nav "Reserve" opens the widget on the dates step.
  useEffect(() => {
    const h = () => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setOpen("dates");
    };
    window.addEventListener("aurelia:open-booking", h);
    return () => window.removeEventListener("aurelia:open-booking", h);
  }, []);

  function pickDay(d: Date) {
    if (!ci || (ci && co)) {
      setCi(d);
      setCo(null);
    } else if (d <= ci) {
      setCi(d);
    } else {
      setCo(d);
    }
  }

  const guestsLabel = `${adults + kids} guest${adults + kids !== 1 ? "s" : ""}`;
  const roomsLabel = `${rooms} room${rooms !== 1 ? "s" : ""}`;
  const today = startOfToday();
  const toggle = (p: Pop) => setOpen(open === p ? null : p);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <div className="bg-[#FBF9F4]/95 backdrop-blur-md border border-[#E7E1D6] shadow-[0_20px_60px_-20px_rgba(26,26,26,0.35)]">
        <div className="grid grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          {/* Check in — hosts the range calendar */}
          <div className="relative">
            <FieldButton label="Check in" value={fmt(ci) || "Add date"} active={open === "dates"} onClick={() => toggle("dates")} />
            {open === "dates" && (
              <Panel className="left-0">
                <div className="flex items-center justify-between mb-4">
                  <button type="button" aria-label="Previous month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} className="px-3 py-1 text-[#1A1A1A]/60 hover:text-[#A8884F]">&larr;</button>
                  <span className="text-xs uppercase tracking-[0.18em] text-[#1A1A1A]">
                    {view.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                  </span>
                  <button type="button" aria-label="Next month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} className="px-3 py-1 text-[#1A1A1A]/60 hover:text-[#A8884F]">&rarr;</button>
                </div>
                <div className="flex gap-8">
                  <Month y={view.getFullYear()} m={view.getMonth()} ci={ci} co={co} today={today} onPick={pickDay} />
                  <div className="hidden lg:block">
                    <Month y={new Date(view.getFullYear(), view.getMonth() + 1, 1).getFullYear()} m={new Date(view.getFullYear(), view.getMonth() + 1, 1).getMonth()} ci={ci} co={co} today={today} onPick={pickDay} label />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#E7E1D6]">
                  <button type="button" onClick={() => { setCi(null); setCo(null); }} className="text-xs uppercase tracking-[0.16em] text-[#1A1A1A]/50 hover:text-[#1A1A1A]">Clear</button>
                  <button type="button" onClick={() => setOpen(null)} className="text-xs uppercase tracking-[0.16em] text-[#A8884F] hover:text-[#1A1A1A]">Done</button>
                </div>
              </Panel>
            )}
          </div>

          {/* Check out */}
          <div className="relative">
            <FieldButton label="Check out" value={fmt(co) || "Add date"} active={open === "dates"} border onClick={() => toggle("dates")} />
          </div>

          {/* Guests */}
          <div className="relative">
            <FieldButton label="Guests" value={guestsLabel} active={open === "guests"} border onClick={() => toggle("guests")} />
            {open === "guests" && (
              <Panel className="left-0 lg:left-auto lg:right-0 min-w-[260px]">
                <Stepper label="Adults" sub="Ages 13+" value={adults} min={1} onChange={setAdults} />
                <Stepper label="Children" sub="Ages 0–12" value={kids} min={0} onChange={setKids} />
              </Panel>
            )}
          </div>

          {/* Rooms */}
          <div className="relative">
            <FieldButton label="Rooms" value={roomsLabel} active={open === "rooms"} border onClick={() => toggle("rooms")} />
            {open === "rooms" && (
              <Panel className="right-0 min-w-[240px]">
                <Stepper label="Rooms" sub="Up to your party size" value={rooms} min={1} onChange={setRooms} />
              </Panel>
            )}
          </div>

          <button
            type="button"
            className="col-span-2 lg:col-span-1 bg-[#1A1A1A] text-[#FBF9F4] text-xs uppercase tracking-[0.18em] font-medium px-8 py-5 hover:bg-[#A8884F] transition-colors duration-300"
          >
            Check Availability
          </button>
        </div>
      </div>
    </div>
  );
}

function Panel({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`absolute top-full mt-2 z-30 bg-[#FBF9F4] border border-[#E7E1D6] shadow-[0_24px_70px_-20px_rgba(26,26,26,0.4)] p-5 ${className}`}>
      {children}
    </div>
  );
}

function FieldButton({ label, value, active, border = false, onClick }: { label: string; value: string; active: boolean; border?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex flex-col gap-1 px-6 py-4 text-left transition-colors ${border ? "border-l border-[#E7E1D6]" : ""} ${active ? "bg-[#F2ECE1]" : "hover:bg-[#F7F2E8]"}`}
    >
      <span className="text-[10px] uppercase tracking-[0.18em] text-[#A8884F]">{label}</span>
      <span className="text-sm text-[#1A1A1A]">{value}</span>
    </button>
  );
}

function Month({ y, m, ci, co, today, onPick, label = false }: { y: number; m: number; ci: Date | null; co: Date | null; today: Date; onPick: (d: Date) => void; label?: boolean }) {
  const cells = monthCells(y, m);
  const inRange = (d: Date) => ci && co && d > ci && d < co;
  return (
    <div>
      {label && (
        <p className="text-center text-xs uppercase tracking-[0.16em] text-[#1A1A1A] mb-3">
          {new Date(y, m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </p>
      )}
      <div className="grid grid-cols-7 gap-1 w-[252px]">
        {DOW.map((d) => (
          <span key={d} className="text-[10px] text-center text-[#1A1A1A]/40 py-1">{d}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const past = d < today;
          const selected = sameDay(d, ci) || sameDay(d, co);
          return (
            <button
              key={i}
              type="button"
              disabled={past}
              onClick={() => onPick(d)}
              className={`h-9 text-xs rounded-full transition-colors ${past ? "text-[#1A1A1A]/25 cursor-not-allowed" : "hover:bg-[#F2ECE1]"} ${selected ? "bg-[#1A1A1A] text-[#FBF9F4] hover:bg-[#1A1A1A]" : inRange(d) ? "bg-[#EFE7D8]" : ""}`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Stepper({ label, sub, value, min, onChange }: { label: string; sub: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm text-[#1A1A1A]">{label}</p>
        <p className="text-xs text-[#1A1A1A]/45">{sub}</p>
      </div>
      <div className="flex items-center gap-4">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="w-8 h-8 rounded-full border border-[#1A1A1A]/30 text-[#1A1A1A] disabled:opacity-30 hover:border-[#A8884F] hover:text-[#A8884F] transition-colors">&minus;</button>
        <span className="w-5 text-center text-sm">{value}</span>
        <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value + 1)} className="w-8 h-8 rounded-full border border-[#1A1A1A]/30 text-[#1A1A1A] hover:border-[#A8884F] hover:text-[#A8884F] transition-colors">+</button>
      </div>
    </div>
  );
}
