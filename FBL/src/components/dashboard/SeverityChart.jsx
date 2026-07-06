/**
 * Severity Chart Component
 */

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function SeverityChart({ data }) {
  const maxValue = Math.max(1, ...data.map((d) => d.value));

  return (
    <article
      className="rounded-xl border p-5"
      style={{ backgroundColor: "#0f1e45", borderColor: "#1a3a7a" }}
    >
      <h2 className="text-xl font-bold text-white">
        Fault Severity Distribution
      </h2>
      <p className="mt-1 text-sm text-[#95a7c7]">
        By severity level across all components
      </p>
      <div className="mt-5 h-[300px] rounded-lg" style={{ backgroundColor: "#0b1738" }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 24, right: 18, left: 8, bottom: 28 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1a3a7a" />
            <XAxis
              dataKey="name"
              tick={{ fill: "#95a7c7", fontSize: 12 }}
              axisLine={{ stroke: "#1a3a7a" }}
              tickLine={{ stroke: "#1a3a7a" }}
            />
            <YAxis
              domain={[0, maxValue]}
              allowDecimals={false}
              tick={{ fill: "#95a7c7", fontSize: 12 }}
              axisLine={{ stroke: "#1a3a7a" }}
              tickLine={{ stroke: "#1a3a7a" }}
            />
            <Tooltip
              cursor={{ fill: "rgba(255, 255, 255, 0.04)" }}
              contentStyle={{
                backgroundColor: "#0f1e45",
                border: "1px solid #1a3a7a",
                borderRadius: "8px",
                color: "#ffffff",
              }}
              labelStyle={{ color: "#ffffff" }}
              itemStyle={{ color: "#ffffff" }}
            />
            <Bar
              dataKey="value"
              radius={[8, 8, 0, 0]}
              label={{
                position: "top",
                fill: "#d8e6ff",
                fontSize: 12,
              }}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center gap-2 text-[#c6d3ec]"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span>{item.name}</span>
          </div>
        ))}
      </div>
    </article>
  );
}
