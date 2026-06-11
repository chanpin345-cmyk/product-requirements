export default function AuthLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50 px-4 py-12">
      <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 animate-pulse rounded-xl bg-blue-100" />
        <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-64 animate-pulse rounded bg-slate-100" />
        <div className="mt-6 h-64 w-full animate-pulse rounded-2xl border border-slate-200 bg-white shadow-sm" />
      </div>
    </div>
  );
}
