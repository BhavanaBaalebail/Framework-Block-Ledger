/**
 * Main App Component
 * Refactored application entry point with modular architecture
 * Manages global state, routing, and component composition
 */

import { useState } from "react";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { MetricCard } from "./components/dashboard/MetricCard";
import { SeverityChart } from "./components/dashboard/SeverityChart";
import { ComponentHealthStatus } from "./components/dashboard/ComponentHealth";
import { TopologyCanvas } from "./components/connectivity/TopologyCanvas";
import { FaultDetectionTab } from "./components/faults/FaultDetection";
import { theme } from "./utils/theme";
import {
  statusPillTone,
  cardStatusTone,
  getMapName,
  getMapSubtitle,
  buildComponentHealthMap,
} from "./utils/helpers";
import { useDashboard } from "./hooks/useDashboard";
import { useTopology } from "./hooks/useTopology";
import { useFaults } from "./hooks/useFaults";
const tabs = ["Dashboard", "Connectivity", "Fault Detection"];

function Dashboard({
  metrics,
  health,
  severity,
  stats,
  connected,
  loading,
  lastUpdated,
  hostname,
  error,
}) {

  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString()
    : loading
      ? "Loading…"
      : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-4xl font-bold text-blue-900">Dashboard Overview</h1>
          {hostname && (
            <p className="mt-1 text-sm font-medium text-[#8ea3c8]">
              {hostname} · auto-refresh every 5s
            </p>
          )}
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold text-white"
            style={{
              backgroundColor: connected ? "#00c853" : "#ff4444",
              boxShadow: connected
                ? "0 0 14px rgba(0,200,83,0.35)"
                : "0 0 14px rgba(255,68,68,0.35)",
            }}
          >
            {connected ? "Linux Telemetry Connected" : "Disconnected"}
          </span>
          <p className="text-sm font-medium text-[#8ea3c8]">
            Last updated: {updatedLabel}
            {error ? ` · ${error}` : ""}
          </p>
          <a
            href="http://localhost:8000/"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-[#4d9fff] hover:underline"
          >
            Open Hardware Monitor ↗
          </a>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SeverityChart data={severity} />
        <ComponentHealthStatus healthRows={health} stats={stats} />
      </section>
    </div>
  );
}

function Connectivity({ topology, health }) {
  const componentHealth = buildComponentHealthMap(health);

  const mapNameText = getMapName({
    showingManagement: topology.showingManagement,
    showingIOCTRL: topology.showingIOCTRL,
    showingNIC: topology.showingNIC,
    showingPSU: topology.showingPSU,
    showingDISK: topology.showingDISK,
    showingRAM: topology.showingRAM,
    showingGPU: topology.showingGPU,
  });

  const mapSubtitleText = getMapSubtitle({
    showingManagement: topology.showingManagement,
    showingIOCTRL: topology.showingIOCTRL,
    showingNIC: topology.showingNIC,
    showingPSU: topology.showingPSU,
    showingDISK: topology.showingDISK,
    showingRAM: topology.showingRAM,
    showingGPU: topology.showingGPU,
  });

  return (
    <div>
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-[0.04em]" style={{ color: theme.navy }}>
            {mapNameText} — Physical Connectivity Map
          </h1>
          <p className="text-sm font-medium text-[#8ea3c8]">{mapSubtitleText}</p>
        </div>

        <div className="flex gap-2">
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold text-white"
            style={{
              background: "linear-gradient(90deg, #00c853, #00e676)",
              boxShadow: "0 0 16px rgba(0,230,118,0.35)",
            }}
          >
            Online
          </span>
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold text-white"
            style={{ backgroundColor: theme.electricBlue, boxShadow: "0 0 14px rgba(77,159,255,0.45)" }}
          >
            {topology.links.length} Connections
          </span>
        </div>
      </div>

      <TopologyCanvas
        mapName={mapNameText}
        mapSubtitle={mapSubtitleText}
        centerNode={topology.centerNode}
        links={topology.links}
        showingCPU={topology.showingCPU}
        showingRAM={topology.showingRAM}
        componentHealth={componentHealth}
      />
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("Dashboard");
  const dashboard = useDashboard();
  const topology = useTopology();
  const faults = useFaults();

  return (
    <div
      className="h-screen w-screen overflow-hidden font-sans antialiased"
      style={{ backgroundColor: theme.shellMid }}
    >
      <style>{`
        * {
          scrollbar-width: thin;
          scrollbar-color: ${theme.electricBlue} ${theme.snow};
        }
        *::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        *::-webkit-scrollbar-track {
          background: ${theme.snow};
        }
        *::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, ${theme.shellDeep}, ${theme.electricBlue});
          border-radius: 999px;
          border: 2px solid ${theme.snow};
        }
        @keyframes pulseDot {
          0% {
            transform: scale(1);
            opacity: 1;
            box-shadow: 0 0 0 0 rgba(77, 159, 255, 0.35);
          }
          50% {
            transform: scale(1.15);
            opacity: 0.92;
            box-shadow: 0 0 0 4px rgba(77, 159, 255, 0.22);
          }
          100% {
            transform: scale(1);
            opacity: 1;
            box-shadow: 0 0 0 0 rgba(77, 159, 255, 0.35);
          }
        }
        .status-dot {
          animation: pulseDot 2s ease-in-out infinite;
        }
        .component-row {
          border-left: 3px solid transparent;
          transition: all 200ms ease;
        }
        .component-row:hover {
          background: ${theme.rowHover};
          border-left-color: var(--row-color);
        }
        .component-row-active {
          border-left-color: ${theme.rowActiveBorder} !important;
          background: ${theme.rowActiveBg} !important;
          box-shadow: inset 0 0 24px rgba(77, 159, 255, 0.1);
        }
        @keyframes modalFadeIn {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <Header activeTab={activeTab} setActiveTab={setActiveTab} tabs={tabs} />

      <div className="flex h-[calc(100vh-60px)]">
        {activeTab === "Connectivity" && (
          <Sidebar
            activeComponent={topology.activeComponent}
            setActiveComponent={topology.setActiveComponent}
          />
        )}

        <main
          className={`flex-1 overflow-auto ${
            activeTab === "Fault Detection" ? "px-5 pb-5 pt-2" : "p-8"
          }`}
          style={{ background: theme.mainGradient }}
        >
          {activeTab === "Dashboard" && <Dashboard {...dashboard} />}
          {activeTab === "Connectivity" && (
            <Connectivity topology={topology} health={dashboard.health} />
          )}
          {activeTab === "Fault Detection" && (
            <FaultDetectionTab
              faults={faults}
              statusPillTone={statusPillTone}
              cardStatusTone={cardStatusTone}
            />
          )}
          
        </main>
      </div>
    </div>
  );
}

export default App;
