"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

type IconType = ComponentType<{ className?: string }>;

/** Consistent page width and side padding. Wrap each page's content in this. */
export function PageShell({
  children,
  narrow = false,
  className,
}: {
  children: ReactNode;
  /** true for form-style pages (Settings) */
  narrow?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 pb-16 sm:px-6 lg:px-8",
        narrow ? "max-w-3xl" : "max-w-7xl",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Title block used at the top of every page: icon, title, description, action buttons. */
export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  backHref,
  backLabel,
  narrow = false,
}: {
  title: string;
  description?: ReactNode;
  icon?: IconType;
  /** buttons shown on the right */
  actions?: ReactNode;
  /** only for nested pages, e.g. Purchase History -> Purchases */
  backHref?: string;
  backLabel?: string;
  narrow?: boolean;
}) {
  const { t } = useI18n();
  const resolvedBackLabel = backLabel ?? t("common.back");

  return (
    <header
      className={cn(
        "mx-auto flex w-full flex-wrap items-start justify-between gap-4 px-4 pb-6 pt-8 sm:px-6 lg:px-8",
        narrow ? "max-w-3xl" : "max-w-7xl"
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        {Icon && (
          <div className="glass-brand flex size-12 shrink-0 items-center justify-center rounded-2xl">
            <Icon className="size-6" />
          </div>
        )}
        <div className="min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-white"
            >
              <ArrowLeft className="size-4" />
              {resolvedBackLabel}
            </Link>
          )}
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
          {description && <p className="mt-1 text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}