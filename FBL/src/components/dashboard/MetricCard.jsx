/**
 * Dashboard Metrics Card Component
 */

export function MetricCard({ value, valueColor, label, subtitle, accent }) {
  return (
    <article
      className="rounded-xl border p-5"
      style={{
        backgroundColor: "#0f1e45",
        borderColor: "#1a3a7a",
        borderLeft: `4px solid ${accent}`,
      }}
    >
      <div className="text-4xl font-bold" style={{ color: valueColor }}>
        {value}
      </div>
      <div className="mt-2 text-lg font-semibold text-white">{label}</div>
      <div className="mt-1 text-sm text-[#95a7c7]">{subtitle}</div>
    </article>
  );
}
