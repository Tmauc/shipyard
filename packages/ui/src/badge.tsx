import { cn } from "./utils.js";
import { type HTMLAttributes } from "react";

type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-zinc-800 text-zinc-300 border-zinc-700",
  success: "bg-emerald-950/60 text-emerald-400 border-emerald-800/40",
  warning: "bg-amber-950/60 text-amber-400 border-amber-800/40",
  danger: "bg-red-950/60 text-red-400 border-red-800/40",
  info: "bg-blue-950/60 text-blue-400 border-blue-800/40",
  outline: "bg-transparent text-zinc-400 border-zinc-700",
};

export function Badge({
  variant = "default",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border uppercase tracking-wider",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
