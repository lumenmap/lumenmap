// SectionNav.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getMessage, type MessageKey } from "@/lib/i18n/messages";

const sections: ReadonlyArray<{ href: string; key: MessageKey }> = [
  { href: "/overview", key: "nav.overview" },
  { href: "/treemap", key: "nav.treemap" },
  { href: "/flow", key: "nav.flow" },
  { href: "/flow/corridors", key: "nav.corridors" },
];

export function SectionNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-4 flex gap-4 border-b border-white/10 pb-2">
      {sections.map((s) => (
        <Link
          key={s.href}
          href={s.href}
          className={`text-sm font-medium ${pathname === s.href ? "text-white" : "text-zinc-400 hover:text-white"}`}
        >
          {getMessage(s.key)}
        </Link>
      ))}
    </nav>
  );
}
