/** Small, consistent UI kit used by all three sides of the app. */
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import type { Diet } from "@/db/schema";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ---------- Buttons ---------- */

const VARIANTS = {
  primary: "bg-brand text-white hover:bg-brand-hover active:bg-brand-hover shadow-sm",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-muted",
  ghost: "text-ink-2 hover:bg-muted hover:text-ink",
  success: "bg-success text-white hover:brightness-95 shadow-sm",
  info: "bg-info text-white hover:brightness-95 shadow-sm",
  danger: "bg-surface text-danger border border-danger/40 hover:bg-danger-soft",
  dark: "bg-ink text-cream hover:bg-ink/90",
} as const;
const SIZES = {
  sm: "min-h-9 px-3 text-sm gap-1.5 rounded-lg",
  md: "min-h-11 px-4 text-[15px] gap-2 rounded-xl",
  lg: "min-h-13 px-6 text-base gap-2 rounded-2xl",
} as const;

type BtnOpts = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; block?: boolean };

export function buttonClass({ variant = "primary", size = "md", block }: BtnOpts = {}) {
  return cn(
    "inline-flex items-center justify-center font-semibold transition-[background-color,filter,transform] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none select-none",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
  );
}

export function Button({ variant, size, block, className, type = "button", ...rest }: ComponentProps<"button"> & BtnOpts) {
  return <button type={type} className={cn(buttonClass({ variant, size, block }), className)} {...rest} />;
}

export function ButtonLink({ variant, size, block, className, ...rest }: ComponentProps<typeof Link> & BtnOpts) {
  return <Link className={cn(buttonClass({ variant, size, block }), className)} {...rest} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  );
}

/* ---------- Surfaces ---------- */

export function Card({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]", className)} {...rest} />;
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "brand" | "success" | "info" | "warn" | "danger" | "gold";
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-muted text-ink-2",
    brand: "bg-brand-soft text-brand-ink",
    success: "bg-success-soft text-success",
    info: "bg-info-soft text-info",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    gold: "bg-gold-soft text-gold",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}

/** FSSAI-style mark: green dot = veg, brown triangle = non-veg, amber dot = egg. Shape + label, not colour alone. */
export function DietMark({ diet, className }: { diet: Diet; className?: string }) {
  const label = diet === "veg" ? "Vegetarian" : diet === "egg" ? "Contains egg" : "Non-vegetarian";
  const color = diet === "veg" ? "var(--color-veg)" : diet === "egg" ? "var(--color-egg)" : "var(--color-nonveg)";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-white", className)}
      style={{ borderColor: color }}
    >
      {diet === "nonveg" ? (
        <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden>
          <path d="M5 1 L9.2 8.6 H0.8 Z" fill={color} />
        </svg>
      ) : (
        <span className="size-2 rounded-full" style={{ background: color }} />
      )}
    </span>
  );
}

/* ---------- Forms ---------- */

export const inputClass =
  "w-full min-h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-base text-ink placeholder:text-ink-3 transition-colors focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/20 disabled:bg-muted";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="text-sm text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Toggle({
  name,
  defaultChecked,
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  name?: string;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  label: string;
  description?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cn("flex items-start justify-between gap-4 py-2", disabled ? "opacity-50" : "cursor-pointer")}>
      <span>
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-3">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          checked={checked}
          disabled={disabled}
          onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
          className="peer sr-only"
          role="switch"
        />
        <span className="h-7 w-12 rounded-full bg-line-strong transition-colors peer-checked:bg-success peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
        <span className="pointer-events-none absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/* ---------- Page pieces ---------- */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ink-3">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "success" | "danger"; children: ReactNode }) {
  const tones = {
    info: "bg-info-soft text-info border-info/20",
    warn: "bg-warn-soft text-warn border-warn/20",
    success: "bg-success-soft text-success border-success/20",
    danger: "bg-danger-soft text-danger border-danger/20",
  };
  return <div role="status" className={cn("rounded-xl border px-4 py-3 text-sm font-medium", tones[tone])}>{children}</div>;
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-xl font-bold", light ? "text-cream" : "text-ink", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="9" fill="var(--color-brand)" />
        <path d="M8 13h16l-2 10.5a2 2 0 0 1-2 1.5h-8a2 2 0 0 1-2-1.5z" fill="#fff8f1" />
        <path d="M11.5 13c0-3 2-5.5 4.5-5.5s4.5 2.5 4.5 5.5" fill="none" stroke="#fff8f1" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 17.5h8M13 21h6" stroke="var(--color-brand)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      Tokri
    </span>
  );
}
