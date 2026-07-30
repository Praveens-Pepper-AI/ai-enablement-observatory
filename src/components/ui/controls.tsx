"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/ui";

/** Shared form controls: buttons, popovers, segmented controls, selects. */

export function Button({
  children,
  onClick,
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  disabled,
  ariaLabel,
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "h-7 px-2 text-[12px]" : "h-8 px-3 text-[12.5px]",
        variant === "primary" &&
          "border-transparent bg-accent text-white hover:bg-accent-hover",
        variant === "secondary" &&
          "border-line bg-surface text-ink hover:border-line-strong hover:bg-sunken",
        variant === "ghost" && "border-transparent bg-transparent text-muted hover:text-ink",
        variant === "danger" &&
          "border-critical/40 bg-critical-soft text-ink hover:border-critical/70",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Popover({
  trigger,
  children,
  align = "start",
  className,
}: {
  trigger: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "z-40 w-72 rounded-lg border border-line bg-raised p-1 pop-shadow animate-pop",
            className,
          )}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<SegmentOption<T>>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex items-center rounded-md border border-line bg-surface p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-6 rounded px-2 text-[12px] font-medium transition-colors",
              selected
                ? "bg-accent-soft text-ink"
                : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Select({
  label,
  value,
  options,
  onChange,
  className,
  hideLabel = false,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  className?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <label
        htmlFor={id}
        className={cn(
          "text-[12px] text-muted",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-7 rounded-md border border-line bg-surface px-1.5 text-[12px] text-ink transition-colors hover:border-line-strong"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  count,
  swatch,
  description,
}: {
  checked: boolean;
  onChange: () => void;
  label: ReactNode;
  count?: number;
  swatch?: string;
  description?: string;
}) {
  return (
    <label
      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] transition-colors hover:bg-sunken"
      title={description}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-3.5 shrink-0 accent-[var(--accent)]"
      />
      {swatch ? (
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ background: swatch }}
        />
      ) : null}
      <span className="min-w-0 flex-1 truncate text-ink">{label}</span>
      {count !== undefined ? (
        <span className="numeric shrink-0 text-[11px] text-faint">{count}</span>
      ) : null}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-4 w-7 shrink-0 rounded-full border transition-colors",
          checked ? "border-accent bg-accent" : "border-line-strong bg-sunken",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-0.5 size-2.5 rounded-full bg-white transition-[left] duration-150",
            checked ? "left-3.5" : "left-0.5",
          )}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer text-[12px] text-ink" title={description}>
        {label}
      </label>
    </div>
  );
}
