import { cn } from "@/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block rounded-md bg-[#e1ebf6] motion-safe:animate-pulse", className)}
    />
  );
}

export function PageLoadingSkeleton() {
  return (
    <main className="h-full overflow-auto bg-[#f8fcff] dark:bg-background">
      <p role="status" className="sr-only">正在載入頁面</p>
      <div aria-hidden="true" className="mx-auto max-w-6xl px-5 py-6 md:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-3">
            <Skeleton className="h-7 w-40 dark:bg-slate-700 sm:w-56" />
            <Skeleton className="h-3 w-56 dark:bg-slate-700 sm:w-72" />
          </div>
          <Skeleton className="h-9 w-24 rounded-lg dark:bg-slate-700" />
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-card sm:p-6">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg dark:bg-slate-700" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3 w-2/5 max-w-[12rem] dark:bg-slate-700" />
                <Skeleton className="h-3 w-3/4 max-w-[20rem] dark:bg-slate-700" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
