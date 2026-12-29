import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Toaster } from "@/components/ui/sonner";
import { WorkspaceProvider } from "@/hooks/useWorkspace";
import "./globals.css";

const platformTitle = "通用報告平台";
const description = "在同一個工作台進行 AI 問答、建立跨領域報告並繼續最近的工作。";

export const metadata: Metadata = {
  title: platformTitle,
  description,
  openGraph: { title: platformTitle, description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>
        <NuqsAdapter>
          <WorkspaceProvider>
            <div className="grid h-[100dvh] grid-rows-[auto_minmax(0,1fr)_auto] bg-background">
              <header className="relative z-30 border-b border-[#dce7f4] bg-white shadow-[0_2px_10px_rgba(16,46,83,0.05)]">
                <Navbar />
              </header>
              <div className="relative min-h-0"><div className="absolute inset-0">{children}</div></div>
              <SiteFooter />
            </div>
          </WorkspaceProvider>
          <Toaster />
        </NuqsAdapter>
      </body>
    </html>
  );
}
