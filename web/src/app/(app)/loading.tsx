export default function AppLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">در حال بارگذاری…</span>
      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="h-5 w-28 animate-pulse rounded-full bg-surface-3" />
        <div className="mt-4 h-8 w-64 max-w-full animate-pulse rounded-xl bg-surface-3" />
        <div className="mt-3 h-4 w-full max-w-lg animate-pulse rounded-lg bg-surface-2" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="size-10 animate-pulse rounded-2xl bg-surface-3" />
            <div className="mt-4 h-4 w-32 animate-pulse rounded-lg bg-surface-3" />
            <div className="mt-2 h-3 w-full animate-pulse rounded-lg bg-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
}
