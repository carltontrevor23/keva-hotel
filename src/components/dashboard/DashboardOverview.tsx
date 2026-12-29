import type { ReactNode } from "react";

type MetricCardProps = {
  label: string;
  helper: string;
};

export function MetricCard({ label, helper }: MetricCardProps) {
  return (
    <article className="min-w-0 border border-[#E7E1D6] bg-white/70 p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5B554B]">
        {label}
      </p>
      <p
        aria-label={`${label}: data unavailable`}
        className="mt-5 text-3xl leading-none text-[#1A1A1A]"
        style={{ fontFamily: "var(--font-aurelia-serif)" }}
      >
        —
      </p>
      <p className="mt-3 text-xs leading-5 text-[#4E4A43]">{helper}</p>
    </article>
  );
}

type SectionProps = {
  title: string;
  children: ReactNode;
  action?: ReactNode;
};

export function OverviewSection({ title, children, action }: SectionProps) {
  return (
    <section className="border border-[#E7E1D6] bg-white/70">
      <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#E7E1D6] px-5">
        <h2
          className="text-xl text-[#1A1A1A]"
          style={{ fontFamily: "var(--font-aurelia-serif)" }}
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="flex min-h-48 items-center justify-center px-5 py-10 text-center">
      <div className="max-w-sm">
        <span
          aria-hidden="true"
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#D6CDBD] text-[#6E572E]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
            <path
              d="M4.5 7.5h15v10h-15zM7.5 4.5h9M8.5 10.5h7M8.5 13.5h4"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.4"
            />
          </svg>
        </span>
        <p className="mt-4 text-sm font-medium text-[#1A1A1A]">{title}</p>
        <p className="mt-2 text-xs leading-5 text-[#4E4A43]">{description}</p>
      </div>
    </div>
  );
}

export function StatusPlaceholder({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#E7E1D6] py-3 last:border-b-0">
      <span className="text-sm text-[#4E4A43]">{label}</span>
      <span
        aria-label={`${label}: data unavailable`}
        className="text-sm font-medium text-[#1A1A1A]"
      >
        —
      </span>
    </div>
  );
}
