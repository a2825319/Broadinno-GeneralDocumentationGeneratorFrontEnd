"use client";

import Link from "next/link";
import { ArrowLeft, Bot, FileText, History, ShieldCheck } from "lucide-react";

import MembershipSessionGuard from "@/components/membership/MembershipSessionGuard";
import { useWorkspace } from "@/hooks/useWorkspace";

function GuideContent() {
  const { data } = useWorkspace();
  const topics = [
    { visible: data?.features.chat, title: "AI 問答與公司財報", description: "從工作台選擇「查詢公司財報」可以帶入提問範本。填入公司名稱與報表期間後送出，或選擇「開始 AI 問答」從空白對話開始。", href: "/chatbot?new=1", Icon: Bot },
    { visible: data?.features.reports, title: "建立報告", description: "建立新報告後，輸入主題與用途。與助理一起整理報告大綱，確認內容後便可產生 DOCX。", href: "/report-generator?new=1", Icon: FileText },
    { visible: true, title: "繼續最近工作", description: "工作台會按照更新時間列出你的 AI 對話與報告。點選項目名稱，即可重新開啟該筆工作。", href: "/#workspace-recent", Icon: History },
    { visible: data?.features.administrationPath, title: "會員權限管理", description: "從「系統管理」查看會員帳號、角色與授權項目。選單會隨登入帳號的權限變化。", href: data?.features.administrationPath ?? "/membership/dashboard", Icon: ShieldCheck },
  ];
  return (
    <main className="h-full overflow-y-auto bg-[#eef4fc] p-5 text-[#102c50] sm:p-9">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#0754b5] hover:underline">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> 回工作台
        </Link>
        <h1 className="mb-6 mt-3 text-3xl font-extrabold">使用指南</h1>
        <div className="grid gap-4">
          {topics.filter(({ visible }) => visible).map(({ title, description, href, Icon }) => (
            <section key={href} className="rounded-xl border border-[#d3e1f2] bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-lg font-bold"><Icon aria-hidden="true" className="h-5 w-5 text-[#0754b5]" /> {title}</h2>
              <p className="leading-relaxed text-[#405675]">{description}</p>
              <Link href={href} className="text-sm font-bold text-[#0754b5] hover:underline">前往{title}</Link>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function Guide() {
  return <MembershipSessionGuard><GuideContent /></MembershipSessionGuard>;
}
