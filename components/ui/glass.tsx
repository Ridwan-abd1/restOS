import { cn } from "@/lib/utils";
import type { HTMLAttributes, ReactNode } from "react";

interface GlassProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "subtle" | "strong";
  glow?: "emerald" | "amber" | "red" | "blue" | "none";
  border?: boolean;
  interactive?: boolean;
  children?: ReactNode;
}

export function Glass({
  variant = "default",
  glow = "none",
  border = false,
  interactive = false,
  className,
  children,
  ...props
}: GlassProps) {
  const variantClass = {
    default: "bg-background/60 backdrop-blur-md border border-border/50",
    subtle: "bg-background/40 backdrop-blur-sm border border-border/30",
    strong: "bg-background/80 backdrop-blur-xl border border-border/60 shadow-lg",
  }[variant];

  const glowClass = {
    emerald: "border-emerald-500/30 shadow-[0_0_15px_-3px_rgba(16,185,129,0.15)]",
    amber: "border-amber-500/30 shadow-[0_0_15px_-3px_rgba(245,158,11,0.15)]",
    red: "border-red-500/30 shadow-[0_0_15px_-3px_rgba(239,68,68,0.15)]",
    blue: "border-blue-500/30 shadow-[0_0_15px_-3px_rgba(59,130,246,0.15)]",
    none: "",
  }[glow];

  return (
    <div
      className={cn(
        "rounded-xl",
        variantClass,
        glowClass,
        border && "border-2",
        interactive && "transition-all duration-200 hover:bg-background/70 hover:border-border/80",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface GlassCardProps extends GlassProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
}

export function GlassCard({
  title,
  subtitle,
  action,
  className,
  children,
  ...props
}: GlassCardProps) {
  return (
    <Glass className={cn("p-6", className)} {...props}>
      {(title || action) && (
        <div className="flex items-start justify-between mb-4">
          <div>
            {title && <h3 className="text-lg font-semibold text-foreground">{title}</h3>}
            {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </Glass>
  );
}

export function GlassPanel({
  className,
  children,
  ...props
}: Omit<GlassProps, "variant">) {
  return (
    <Glass variant="strong" className={cn("p-4", className)} {...props}>
      {children}
    </Glass>
  );
}