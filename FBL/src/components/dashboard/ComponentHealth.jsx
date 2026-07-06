/**
 * Component Health Status Component
 */

export function ComponentHealthStatus({ healthRows, stats }) {
  const total = stats?.total ?? healthRows.length;
  const healthyCount = stats?.healthyCount ?? 0;
  const warningCount = stats?.warningCount ?? 0;
  const criticalCount = stats?.criticalCount ?? 0;
  const unknownCount = stats?.unknownCount ?? 0;
  const healthyPct = stats?.healthyPct ?? 0;
  const warningPct = stats?.warningPct ?? 0;
  const criticalPct = stats?.criticalPct ?? 0;

  return (
    <article
      className="rounded-xl border p-5"
      style={{ backgroundColor: "#0f1e45", borderColor: "#1a3a7a" }}
    >
      <h2 className="text-xl font-bold text-white">Component Health</h2>
      <p className="mt-1 text-sm text-[#95a7c7]">
        {total} total hardware components · live from Linux telemetry
      </p>

      <div className="mt-5 flex h-7 overflow-hidden rounded-full text-xs font-bold text-white">
        {healthyPct > 0 && (
          <div
            className="flex items-center justify-center"
            style={{ width: `${healthyPct}%`, backgroundColor: "#00c853" }}
          >
            {healthyPct >= 12 ? `${healthyPct.toFixed(0)}%` : ""}
          </div>
        )}
        {warningPct > 0 && (
          <div
            className="flex items-center justify-center"
            style={{ width: `${warningPct}%`, backgroundColor: "#FF9800" }}
          >
            {warningPct >= 12 ? `${warningPct.toFixed(0)}%` : ""}
          </div>
        )}
        {criticalPct > 0 && (
          <div
            className="flex items-center justify-center"
            style={{ width: `${criticalPct}%`, backgroundColor: "#B71C1C" }}
          >
            {criticalPct >= 12 ? `${criticalPct.toFixed(0)}%` : ""}
          </div>
        )}
      </div>

      <div className="mt-3 text-sm text-[#c6d3ec]">
        🟢 Healthy ({healthyCount}) &nbsp;&nbsp; 🟠 Warning ({warningCount}) &nbsp;&nbsp; 🔴 Critical ({criticalCount}) &nbsp;&nbsp;
        {unknownCount > 0 ? ` ⚪ Unknown (${unknownCount})` : ""}
      </div>

      <div
        className="mt-4 overflow-hidden rounded-lg border"
        style={{ borderColor: "#1a3a7a" }}
      >
        {healthRows.map((row, idx) => (
          <div
            key={row.name}
            className="flex items-center justify-between px-3 py-2 text-sm"
            style={{
              backgroundColor:
                idx % 2 === 0 ? "rgba(0, 102, 255, 0.04)" : "transparent",
              borderBottom:
                idx === healthRows.length - 1 ? "none" : "1px solid #1a3a7a",
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: row.dot }}
              />
              <span className="font-medium text-white">{row.name}</span>
            </div>
            <span style={{ color: row.statusColor }}>{row.status}</span>
          </div>
        ))}
      </div>
    </article>
  );
}
