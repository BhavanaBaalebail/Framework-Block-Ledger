/**
 * Fault Detection Tab Component
 * Displays anomaly categories and active fault log
 */

import { useState } from "react";
import { anomalyCategoryCards } from "../../data/anomalyData";
import { FaultModal } from "./FaultModal";

export function FaultDetectionTab({
  faults,
  statusPillTone,
  cardStatusTone,
}) {
  const [activeFaultModal, setActiveFaultModal] = useState(null);

  return (
    <div className="space-y-6 pt-2">
      <AnomalyCategoriesSection
        statusPillTone={statusPillTone}
        cardStatusTone={cardStatusTone}
      />

      <FaultLogSection
        filteredFaultRows={faults.filteredFaultRows}
        activeFaultFilter={faults.activeFaultFilter}
        setActiveFaultFilter={faults.setActiveFaultFilter}
        statusPillTone={statusPillTone}
        setActiveFaultModal={setActiveFaultModal}
      />

      <div
        className="rounded-lg px-4 py-2 text-center text-xs"
        style={{ backgroundColor: "#070c1e", color: "#95a7c7" }}
      >
        Anomaly detection engine v2.4 &nbsp; • &nbsp; 28 detection rules active &nbsp; • &nbsp;
        Scan interval: 30s &nbsp; • &nbsp; Last full scan: 14:23:07 UTC
      </div>

      {activeFaultModal && (
        <FaultModal
          fault={activeFaultModal}
          onClose={() => setActiveFaultModal(null)}
        />
      )}
    </div>
  );
}

function AnomalyCategoriesSection({
  statusPillTone,
  cardStatusTone,
}) {
  return (
    <section
      className="rounded-xl border p-6"
      style={{ backgroundColor: "#0f1e45", border: "1px solid #1a3a7a" }}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-white">
          Anomaly Categories by Component
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "3 Active", bg: "#ff4444" },
            { label: "4 Monitoring", bg: "#ff8c00" },
            { label: "21 Clear", bg: "#00c853" },
          ].map((pill) => (
            <span
              key={pill.label}
              className="rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: pill.bg }}
            >
              {pill.label}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {anomalyCategoryCards.slice(0, 4).map((card) => (
            <AnomalyCard
              key={card.component}
              card={card}
              statusPillTone={statusPillTone}
              cardStatusTone={cardStatusTone}
            />
          ))}
        </div>

        <div className="grid max-w-[1100px] grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {anomalyCategoryCards.slice(4).map((card) => (
            <AnomalyCard
              key={card.component}
              card={card}
              statusPillTone={statusPillTone}
              cardStatusTone={cardStatusTone}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function AnomalyCard({
  card,
  statusPillTone,
  cardStatusTone,
}) {
  const tone = cardStatusTone(card.overallStatus);
  return (
    <article
      className="overflow-hidden rounded-xl border"
      style={{
        backgroundColor: "#0f1e45",
        border: "1px solid #1a3a7a",
      }}
    >
      <div className="h-1 w-full" style={{ backgroundColor: tone.accent }} />
      <div className="p-4">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xl font-bold text-white">{card.component}</h3>
            <p className="mt-0.5 text-xs text-[#95a7c7]">
              {card.interfaceType}
            </p>
          </div>
          <span
            className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide"
            style={{ backgroundColor: tone.bg, color: tone.text }}
          >
            {card.overallStatus}
          </span>
        </div>
        <div
          className="overflow-hidden rounded-lg border"
          style={{ borderColor: "#1a3a7a" }}
        >
          {card.rows.map((row, idx) => {
            const pillTone = statusPillTone(row.status);
            return (
              <div
                key={`${card.component}-${row.faultName}`}
                className="flex items-start justify-between gap-3 px-3 py-2 transition-colors duration-200 hover:bg-[rgba(0,102,255,0.05)]"
                style={{
                  borderBottom:
                    idx === card.rows.length - 1
                      ? "none"
                      : "1px solid #1a3a7a",
                }}
              >
                <div className="flex items-start gap-2">
                  <span
                    className="mt-1 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: row.dot }}
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {row.faultName}
                    </div>
                    <div className="text-[11px] text-[#95a7c7]">
                      {row.subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide"
                  style={{
                    backgroundColor: pillTone.bg,
                    color: pillTone.text,
                    borderColor: pillTone.border,
                  }}
                >
                  {row.status}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

function FaultLogSection({
  filteredFaultRows,
  activeFaultFilter,
  setActiveFaultFilter,
  statusPillTone,
  setActiveFaultModal,
}) {
  return (
    <section
      className="rounded-xl border p-6"
      style={{ backgroundColor: "#0f1e45", border: "1px solid #1a3a7a" }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-white">Active Fault Log</h2>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "Critical", activeBg: "#ff4444" },
            { label: "Warning", activeBg: "#ff8c00" },
            { label: "Resolved", activeBg: "#00c853" },
            { label: "All", activeBg: "#0066ff" },
          ].map((filter) => {
            const isActive = activeFaultFilter === filter.label;
            return (
              <button
                key={filter.label}
                type="button"
                onClick={() => setActiveFaultFilter(filter.label)}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors"
                style={{
                  backgroundColor: isActive ? filter.activeBg : "transparent",
                  borderColor: isActive ? filter.activeBg : "#1a3a7a",
                  color: "#ffffff",
                }}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="overflow-x-auto rounded-lg border"
        style={{ borderColor: "#1a3a7a" }}
      >
        <table className="min-w-full table-fixed">
          <thead>
            <tr style={{ borderBottom: "1px solid #1a3a7a" }}>
              {[
                "Severity",
                "Component",
                "Fault Description",
                "Affected Path",
                "Detected",
                "Status",
                "Action",
              ].map((header) => (
                <th
                  key={header}
                  className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "#95a7c7" }}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredFaultRows.map((row, idx) => {
              const severityBg =
                row.severity === "Critical"
                  ? "#ff4444"
                  : row.severity === "Warning"
                    ? "#ff8c00"
                    : "#00c853";
              const statusColor =
                row.status === "Active"
                  ? "#ff4444"
                  : row.status === "Monitor"
                    ? "#ff8c00"
                    : "#00c853";
              const leftGlow =
                row.status === "Active"
                  ? "inset 2px 0 0 #ff4444, inset 8px 0 16px -12px rgba(255, 68, 68, 0.85)"
                  : row.status === "Monitor"
                    ? "inset 2px 0 0 #ff8c00, inset 8px 0 16px -12px rgba(255, 140, 0, 0.8)"
                    : "none";

              return (
                <tr
                  key={`${row.component}-${row.detected}`}
                  className="transition-colors duration-200 hover:bg-[rgba(0,102,255,0.08)]"
                  style={{
                    backgroundColor:
                      idx % 2 === 0 ? "rgba(0,102,255,0.04)" : "transparent",
                    borderBottom: "1px solid #1a3a7a",
                    boxShadow: leftGlow,
                  }}
                >
                  <td className="px-4 py-4 align-top">
                    <span
                      className="inline-flex rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
                      style={{ backgroundColor: severityBg }}
                    >
                      {row.severity}
                    </span>
                  </td>
                  <td className="px-4 py-4 align-top">
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.componentDot }}
                      />
                      {row.component}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-sm leading-6 text-[#d8e6ff]">
                    {row.faultDescription}
                  </td>
                  <td className="px-4 py-4 text-sm font-medium text-[#4d9fff]">
                    {row.affectedPath}
                  </td>
                  <td className="px-4 py-4 text-sm text-[#d8e6ff]">
                    {row.detected}
                  </td>
                  <td
                    className="px-4 py-4 text-sm font-semibold"
                    style={{ color: statusColor }}
                  >
                    {row.status}
                  </td>
                  <td className="px-4 py-4 text-sm font-semibold text-[#4d9fff]">
                    <button
                      type="button"
                      className="text-[#4d9fff] transition-opacity hover:opacity-85"
                      onClick={() => setActiveFaultModal(row)}
                    >
                      {row.action}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
