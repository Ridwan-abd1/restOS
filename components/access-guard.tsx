"use client";

import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useStaff } from "@/lib/staff/use-staff";
import {
  ROLE_LABEL,
  isPublicPath,
  routePermission,
  can,
  roleHome,
} from "@/lib/staff/permissions";
import { useMounted } from "@/lib/use-mounted";
import { useI18n } from "@/lib/i18n/use-i18n";

/**
 * Wraps the entire app. Decides whether the current route may render
 * for the current user. All hooks run before any conditional return,
 * and the mounted check keeps SSR/hydration in sync so React never
 * sees a mismatch.
 */
export function AccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { modeOn, current } = useStaff();
  const mounted = useMounted();

  // 1) Public routes (customers, drivers, tracking): render immediately.
  if (isPublicPath(pathname)) {
    return <>{children}</>;
  }

  // 2) Not mounted yet (SSR + first hydration): neutral loader.
  //    Matches on server and client → no hydration mismatch,
  //    and never flashes protected content.
  if (!mounted) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-4 border-zinc-700 border-t-emerald-400" />
      </div>
    );
  }

  // 3) Staff mode OFF: single-owner mode, everything open (by design).
  if (!modeOn) {
    return <>{children}</>;
  }

  // 4) Staff mode ON, nobody signed in: block.
  if (!current) {
    return <BlockedScreen reason="signed-out" />;
  }

  // 5) Staff mode ON + signed in: enforce permission.
  const required = routePermission(pathname);
  if (required && !can(current.role, required)) {
    return (
      <BlockedScreen
        reason="no-permission"
        roleLabel={ROLE_LABEL[current.role]}
        home={roleHome(current.role)}
      />
    );
  }

  return <>{children}</>;
}

function BlockedScreen({
  reason,
  roleLabel,
  home,
}: {
  reason: "signed-out" | "no-permission";
  roleLabel?: string;
  home?: string;
}) {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const backHref = home ?? "/dashboard";

  const title =
    reason === "signed-out"
      ? ar ? "تسجيل الدخول مطلوب" : "Sign-in required"
      : ar ? "الوصول مرفوض" : "Access denied";

  const body =
    reason === "signed-out"
      ? ar
        ? "حسابات الموظفين مفعّلة على هذا الجهاز. سجّل الدخول للمتابعة."
        : "Staff accounts are on for this device. Sign in to continue."
      : ar
        ? `دورك (${roleLabel ?? "?"}) ليس لديه صلاحية لفتح هذه الصفحة. إذا كنت تعتقد أن هذا خطأ، اطلب من المالك التحقق من الأدوار.`
        : `Your role (${roleLabel ?? "?"}) can't open this page. If you think that's wrong, ask the owner to check roles.`;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="glass-brand flex size-16 items-center justify-center rounded-2xl">
        <ShieldAlert className="size-8 text-white" />
      </div>
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="max-w-md text-sm leading-relaxed text-zinc-400">{body}</p>
      <a
        href={backHref}
        className="glass-brand mt-2 rounded-lg px-6 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
      >
        {ar ? "العودة" : "Go back"}
      </a>
    </div>
  );
}

export default AccessGuard;