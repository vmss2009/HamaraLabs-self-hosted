"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAppAbility } from "./AbilityContext";
import { NAV_SUBJECT, NOTIFICATIONS_ITEM, SECTIONS, navKeysForPath } from "@/components/ui/navItems";

// Blocks a protected page whose side-menu key is turned off, so hiding a menu link also
// stops the page opening from a typed or bookmarked address. The API routes do their own checks.
export function PageGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const ability = useAppAbility();
  const keys = navKeysForPath(pathname);
  if (!keys.length || keys.some((k) => ability.can("view", NAV_SUBJECT, k))) return <>{children}</>;

  const firstAllowed = [...SECTIONS.flatMap((s) => s.items), NOTIFICATIONS_ITEM].find((i) =>
    ability.can("view", NAV_SUBJECT, i.key),
  );
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="max-w-md rounded-xl bg-white p-8 text-center shadow-sm">
        <h1 className="mb-2 text-xl font-semibold text-gray-900">You don&apos;t have access to this page</h1>
        <p className="mb-6 text-gray-600">Ask an admin if you need it.</p>
        {firstAllowed && (
          <Link href={firstAllowed.href} className="inline-block rounded-md bg-cyan-500 px-4 py-2 text-white hover:bg-cyan-600">
            Go to {firstAllowed.label}
          </Link>
        )}
      </div>
    </div>
  );
}
