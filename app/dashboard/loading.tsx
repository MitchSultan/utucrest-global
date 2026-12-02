export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-mist" />
        <div className="h-8 w-72 rounded bg-mist" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="admin-card h-32 p-5">
            <div className="h-9 w-9 rounded-xl bg-mist" />
            <div className="mt-4 h-4 w-24 rounded bg-mist" />
            <div className="mt-2 h-7 w-16 rounded bg-mist" />
          </div>
        ))}
      </div>
      <div className="admin-card h-80 p-6">
        <div className="h-5 w-48 rounded bg-mist" />
        <div className="mt-4 h-56 rounded-xl bg-mist/60" />
      </div>
    </div>
  );
}
