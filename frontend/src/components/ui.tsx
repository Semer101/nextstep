import type { ButtonHTMLAttributes, ReactNode } from "react";

/* ---------- Buttons ---------- */

type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-eggshell hover:bg-graphite disabled:opacity-50",
  secondary:
    "bg-eggshell text-ink border border-stone hover:border-ash disabled:opacity-50",
  tertiary:
    "bg-transparent text-graphite hover:text-ink hover:bg-taupe disabled:opacity-50",
  danger:
    "bg-transparent text-graphite border border-stone hover:text-ink hover:border-ash disabled:opacity-50",
};

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({
  className = "",
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-smoke transition-colors hover:bg-taupe hover:text-ink disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

/* ---------- Surfaces ---------- */

export function Card({
  children,
  className = "",
  flat = false,
}: {
  children: ReactNode;
  className?: string;
  flat?: boolean;
}) {
  return <div className={`${flat ? "ns-card-flat" : "ns-card"} p-6 ${className}`}>{children}</div>;
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-base font-medium text-ink">{children}</h3>
      {action}
    </div>
  );
}

/* ---------- Page header ---------- */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ash">
            {eyebrow}
          </p>
        )}
        <h1 className="ns-display text-3xl sm:text-[2.5rem]">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-smoke">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/* ---------- Badges & metadata ---------- */

export function Meta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`font-mono text-[11px] tracking-wide text-ash ${className}`}>{children}</span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-stone bg-eggshell px-2.5 py-0.5 text-[11px] font-medium text-graphite">
      {children}
    </span>
  );
}

/* ---------- Form fields ---------- */

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="ns-label">{label}</label>
      {children}
    </div>
  );
}

/* ---------- Empty state ---------- */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="ns-card-flat flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="text-sm font-medium text-graphite">{title}</p>
      {description && <p className="max-w-sm text-sm text-smoke">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/* ---------- Progress ---------- */

export function ProgressBar({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`h-1 w-full overflow-hidden rounded-full bg-stone ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- Alert ---------- */

export function Alert({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    neutral: "border-stone bg-taupe text-graphite",
    error: "border-stone bg-eggshell text-graphite",
    success: "border-stone bg-taupe text-graphite",
    info: "border-stone bg-taupe text-graphite",
  } as const;
  return (
    <div className={`rounded-card border px-4 py-3 text-sm ${styles[tone]}`}>{children}</div>
  );
}
