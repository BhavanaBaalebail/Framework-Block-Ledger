/**
 * Component Health Status Component
 */

export function ComponentHealthStatus({ healthRows }) {
  return (
    <article
      className="rounded-xl border p-5"
      style={{ backgroundColor: "#0f1e45", borderColor: "#1a3a7a" }}
    >
      <h2 className="text-xl font-bold text-white">Component Health</h2>
      <p className="mt-1 text-sm text-[#95a7c7]">8 total hardware components</p>

      <div className="mt-5 flex h-7 overflow-hidden rounded-full text-xs font-bold text-white">
        <div
          className="flex items-center justify-center"
          style={{ width: "62.5%", backgroundColor: "#00c853" }}
        >
          62.5%
        </div>
        <div
          className="flex items-center justify-center"
          style={{ width: "13%", backgroundColor: "#ff8c00" }}
        >
          13%
        </div>
        <div
          className="flex items-center justify-center"
          style={{ width: "24.5%", backgroundColor: "#ff4444" }}
        >
          25%
        </div>
      </div>

      <div className="mt-3 text-sm text-[#c6d3ec]">
        🟢 Healthy (5) &nbsp;&nbsp; 🟠 Warning (1) &nbsp;&nbsp; 🔴 Critical (2)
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
