"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/utils/cn";

const footerLink =
  "inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-sm underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300";

export function SiteFooter() {
  const pathname = usePathname();

  return (
    <footer className="bg-[#102e53] pb-[env(safe-area-inset-bottom)] text-white">
      <nav
        aria-label="頁尾導覽"
        className="flex min-h-[48px] items-center justify-center gap-3 px-3 text-xs font-medium sm:min-h-[52px] sm:gap-5 sm:text-sm"
      >
        <Link
          href="/pricing"
          aria-current={pathname === "/pricing" ? "page" : undefined}
          className={cn(footerLink, "aria-[current=page]:underline")}
        >
          方案與費用
        </Link>
        <span aria-hidden className="h-3.5 w-px bg-white/30" />
        <a
          href="https://www.aitc.com.tw/tw/contact/index.aspx"
          target="_blank"
          rel="noopener noreferrer"
          title="另開視窗"
          className={footerLink}
        >
          聯絡我們
          <ArrowUpRight aria-hidden className="h-3.5 w-3.5 text-blue-200" />
        </a>
      </nav>
    </footer>
  );
}
