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
} from "./utils/helpers";
import { useDashboard } from "./hooks/useDashboard";
import { useTopology } from "./hooks/useTopology";
import { useFaults } from "./hooks/useFaults";
import { dashboardMetrics } from "./data/dashboardData";

const tabs = ["Dashboard", "Connectivity", "Fault Detection"];

function Dashboard() {
  const { metrics, health, severity } = useDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <h1 className="text-4xl font-bold text-blue-900">Dashboard Overview</h1>
        <p className="text-sm font-medium text-[#8ea3c8]">
          Last updated: 14:23:07 UTC &nbsp; | &nbsp; 30-Day Window
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SeverityChart data={severity} />
        <ComponentHealthStatus healthRows={health} />
      </section>
    </div>
  );
}

function Connectivity() {
  const topology = useTopology();

  return (
    <div>
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div>
          <h1
            className="text-3xl font-bold tracking-[0.04em]"
            style={{ color: theme.navy }}
          >
            {getMapName({
              showingManagement: topology.showingManagement,
              showingIOCTRL: topology.showingIOCTRL,
              showingNIC: topology.showingNIC,
              showingPSU: topology.showingPSU,
              showingDISK: topology.showingDISK,
              showingRAM: topology.showingRAM,
              showingGPU: topology.showingGPU,
            })} — Physical Connectivity Map
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: "#6d8196" }}>
            Real-time architecture visualization
          </p>
        </div>
        <div className="flex flex-shrink-0 gap-2 self-start sm:mt-1">
          <span
            className="rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-lg"
            style={{
              background: `linear-gradient(90deg, #4d9fff 0%, #2563b8 100%)`,
              boxShadow: `0 0 20px rgba(77, 159, 255, 0.4), 0 4px 12px rgba(0, 0, 128, 0.2)`,
            }}
          >
            Online
          </span>
          <span
            className="rounded-full border-2 px-3 py-1.5 text-xs font-semibold shadow-md"
            style={{
              color: theme.navy,
              background: "linear-gradient(180deg, #ffffff 0%, #e8f4fc 100%)",
              borderColor: "rgba(11, 31, 94, 0.2)",
              boxShadow: "0 2px 8px rgba(0, 0, 128, 0.08)",
            }}
          >
            7 Connections
          </span>
        </div>
      </div>

      <TopologyCanvas
        mapName={getMapName({
          showingManagement: topology.showingManagement,
          showingIOCTRL: topology.showingIOCTRL,
          showingNIC: topology.showingNIC,
          showingPSU: topology.showingPSU,
          showingDISK: topology.showingDISK,
          showingRAM: topology.showingRAM,
          showingGPU: topology.showingGPU,
        })}
        mapSubtitle={getMapSubtitle({
          showingManagement: topology.showingManagement,
          showingIOCTRL: topology.showingIOCTRL,
          showingNIC: topology.showingNIC,
          showingPSU: topology.showingPSU,
          showingDISK: topology.showingDISK,
          showingRAM: topology.showingRAM,
          showingGPU: topology.showingGPU,
        })}
        centerNode={topology.centerNode}
        links={topology.links}
        showingCPU={topology.showingCPU}
        showingRAM={topology.showingRAM}
      />
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("Connectivity");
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
          {activeTab === "Dashboard" && <Dashboard />}
          {activeTab === "Connectivity" && <Connectivity />}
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
