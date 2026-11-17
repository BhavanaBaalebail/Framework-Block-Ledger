/**
 * Main App Component
 * Enterprise hardware monitoring shell with PCB-inspired layout
 */

import { useState } from "react";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { MetricCard } from "./components/dashboard/MetricCard";
import { SeverityChart } from "./components/dashboard/SeverityChart";
import { ComponentHealthStatus } from "./components/dashboard/ComponentHealth";
import { DashboardRecoverableFaults } from "./components/dashboard/DashboardRecoverableFaults";
import { PredictiveMaintenancePanel } from "./components/dashboard/PredictiveMaintenancePanel";
import { FaultDetectionTab } from "./components/faults/FaultDetection";
import { FaultModal } from "./components/faults/FaultModal";
import { ReportsPage } from "./components/reports/ReportsPage";
import { UtilitiesPage } from "./utilities/pages/UtilitiesPage";
import { TopologyCanvas } from "./components/connectivity/TopologyCanvas";
import { ChatWidget } from "./components/chatbot/ChatWidget";
import { PcbBackground } from "./components/ui/PcbBackground";
import { BusConnector, StatusBadge } from "./components/ui/HardwareModule";
import { HardwareIcon } from "./components/ui/HardwareIcon";
import { theme } from "./utils/theme";
import {
  statusPillTone,
  cardStatusTone,
  getMapName,
  getMapSubtitle,
  buildComponentHealthMap,
} from "./utils/helpers";
import { useTelemetry } from "./hooks/useTelemetry";
import { useTopology } from "./hooks/useTopology";
import { useFaults } from "./hooks/useFaults";

const tabs = ["Dashboard", "Connectivity", "Fault Detection", "Utilities", "Reports"];
const USER_TABS = ["Dashboard", "Connectivity", "Reports"];
const ROLE_STORAGE_KEY = "fbl-role";

function LoginScreen({ onLogin }) {
  const [showLeaderLogin, setShowLeaderLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLeaderLogin = (event) => {
    event.preventDefault();
    if (password !== "adminacess") {
      setError("Invalid Team Leader password.");
      return;
    }
    onLogin("team-leader");
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden p-6"
      style={{ backgroundColor: theme.void, fontFamily: theme.fonts?.sans || "IBM Plex Sans, sans-serif" }}
    >
      <PcbBackground />
      <section
        className="relative z-10 w-full max-w-md rounded-xl border p-8 shadow-2xl"
        style={{ background: theme.headerGradient, borderColor: "rgba(34, 211, 238, 0.22)" }}
      >
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <HardwareIcon name="motherboard" size={34} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[0.08em] text-[#f1f5f9]">
            FBL Login
          </h1>
          <p className="mt-2 text-sm text-[#94a3b8]">AI Hardware Monitoring Platform</p>
        </div>

        {!showLeaderLogin ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onLogin("user")}
              className="hw-nav-tab hw-nav-tab-active w-full justify-center py-3"
            >
              Continue as User
            </button>
            <button
              type="button"
              onClick={() => setShowLeaderLogin(true)}
              className="hw-nav-tab w-full justify-center py-3"
            >
              Team Leader
            </button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleLeaderLogin}>
            <label className="block text-sm text-[#cbd5e1]" htmlFor="team-leader-password">
              Team Leader Password
              <input
                id="team-leader-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                autoFocus
                className="mt-2 w-full rounded-lg border bg-[#071426] px-3 py-2.5 text-[#f1f5f9] outline-none transition focus:border-cyan-400"
              />
            </label>
            {error && <p className="text-sm text-red-300">{error}</p>}
            <button
              type="submit"
              className="hw-nav-tab hw-nav-tab-active w-full justify-center py-3"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLeaderLogin(false);
                setPassword("");
                setError("");
              }}
              className="w-full py-2 text-sm text-[#94a3b8] hover:text-[#f1f5f9]"
            >
              Back
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

function Dashboard({
  metrics,
  health,
  stats,
  connected,
  loading,
  lastUpdated,
  hostname,
  error,
  linkHealthSummary,
  faults,
  onViewFault,
  showRecovery,
}) {
  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString()
    : loading
      ? "Loading…"
      : "—";

  return (
    <div className="relative space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div
            className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl sm:flex"
            style={{
              background: "rgba(34, 211, 238, 0.08)",
              border: "1px solid rgba(34, 211, 238, 0.15)",
            }}
          >
            <HardwareIcon name="server" size={24} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#f1f5f9]">
              Infrastructure Overview
            </h1>
            {hostname && (
              <p className="mt-1 font-mono-metrics text-xs text-[#64748b]">
                {hostname}
                {linkHealthSummary?.overallHealth
                  ? ` · ${linkHealthSummary.overallHealth}`
                  : ""}
                {linkHealthSummary?.score != null
                  ? ` · score ${linkHealthSummary.score}`
                  : ""}
                {" · "}poll 5s
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <StatusBadge
            status={connected ? "healthy" : "critical"}
            label={connected ? "Telemetry Connected" : "Disconnected"}
          />
          <p className="font-mono-metrics text-xs text-[#64748b]">
            Last sync: {updatedLabel}
            {error ? ` · ${error}` : ""}
          </p>
        </div>
      </header>

      <BusConnector />

      {showRecovery && (
        <DashboardRecoverableFaults
          faults={faults}
          connected={connected}
          onViewFault={onViewFault}
        />
      )}

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </section>

      <BusConnector />

      <PredictiveMaintenancePanel enabled={connected} />

      <BusConnector />

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SeverityChart stats={stats} />
        <ComponentHealthStatus healthRows={health} stats={stats} />
      </section>
    </div>
  );
}

function Connectivity({ topology, health, connected }) {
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
    <div className="relative">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{
              background: "rgba(34, 211, 238, 0.08)",
              border: "1px solid rgba(34, 211, 238, 0.15)",
            }}
          >
            <HardwareIcon name="connectivity" size={20} />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-[#f1f5f9]">
              {mapNameText}
              <span className="ml-2 text-sm font-normal text-[#64748b]">
                Physical Connectivity Map
              </span>
            </h1>
            <p className="mt-1 text-xs text-[#64748b]">{mapSubtitleText}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge
            status={connected ? "healthy" : "critical"}
            label={connected ? "Telemetry Online" : "Offline"}
          />
          <span
            className="status-badge status-badge-info font-mono-metrics"
          >
            {topology.links.length} links
          </span>
          {topology.centerNode?.detail && (
            <span
              className="rounded-full border px-3 py-1 text-[10px] font-medium text-[#94a3b8]"
              style={{ borderColor: "rgba(34,211,238,0.12)" }}
            >
              {topology.centerNode.detail}
            </span>
          )}
        </div>
      </header>

      <TopologyCanvas
        mapName={mapNameText}
        mapSubtitle={mapSubtitleText}
        centerNode={topology.centerNode}
        links={topology.links}
        showingCPU={topology.showingCPU}
        componentHealth={componentHealth}
      />
    </div>
  );
}

function AuthenticatedApp({ role, onLogout }) {
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [dashboardFaultModal, setDashboardFaultModal] = useState(null);
  const telemetry = useTelemetry();
  const topology = useTopology(telemetry.topologyContext);
  const faults = useFaults(telemetry.faults, { connected: telemetry.connected });
  const visibleTabs = role === "team-leader" ? tabs : USER_TABS;
  const navigateToTab = (tab) => {
    if (visibleTabs.includes(tab)) setActiveTab(tab);
  };

  const handleRecoveryComplete = (outcome) => {
    telemetry.refreshNow();
    if (outcome?.navigateToFaultDetection) {
      setDashboardFaultModal(null);
      navigateToTab("Fault Detection");
    }
  };

  const dashboardFaultRow = dashboardFaultModal;

  const dashboard = {
    metrics: telemetry.metrics,
    health: telemetry.health,
    stats: telemetry.stats,
    connected: telemetry.connected,
    loading: telemetry.loading,
    lastUpdated: telemetry.lastUpdated,
    hostname: telemetry.hostname,
    error: telemetry.error,
    linkHealthSummary: telemetry.linkHealthSummary,
    faults: faults.faults,
    onViewFault: (fault) => setDashboardFaultModal(fault),
    showRecovery: role === "team-leader",
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden antialiased"
      style={{ backgroundColor: theme.void, fontFamily: theme.fonts?.sans || "IBM Plex Sans, sans-serif" }}
    >
      <PcbBackground />

      <div className="relative z-10 flex h-full flex-col">
        <Header
          activeTab={activeTab}
          setActiveTab={navigateToTab}
          tabs={visibleTabs}
          role={role}
          onLogout={onLogout}
        />

        <div className="flex min-h-0 flex-1">
          {activeTab === "Connectivity" && (
            <Sidebar
              activeComponent={topology.activeComponent}
              setActiveComponent={topology.setActiveComponent}
            />
          )}

          <main
            className={`relative flex-1 ${
              activeTab === "Reports" || activeTab === "Utilities"
                ? "flex min-h-0 flex-col overflow-hidden p-0"
                : activeTab === "Fault Detection"
                  ? "overflow-auto px-5 pb-5 pt-3"
                  : "overflow-auto p-6 lg:p-8"
            }`}
          >
            {activeTab === "Dashboard" && <Dashboard {...dashboard} />}
            {activeTab === "Connectivity" && (
              <Connectivity
                topology={topology}
                health={dashboard.health}
                connected={telemetry.connected}
              />
            )}
            {activeTab === "Fault Detection" && (
              <FaultDetectionTab
                faults={faults}
                anomalyCategories={telemetry.anomalyCategories}
                anomalyStats={telemetry.anomalyStats}
                connected={telemetry.connected}
                lastUpdated={telemetry.lastUpdated}
                linkHealthSummary={telemetry.linkHealthSummary}
                liveMetrics={telemetry.rawMetrics}
                liveLinkHealth={telemetry.rawLinkHealth}
                liveInventory={telemetry.rawInventory}
                statusPillTone={statusPillTone}
                cardStatusTone={cardStatusTone}
                onRecoveryComplete={handleRecoveryComplete}
              />
            )}
            {activeTab === "Utilities" && (
              <UtilitiesPage onOpenReports={() => navigateToTab("Reports")} />
            )}
            {activeTab === "Reports" && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4 lg:p-5">
                <ReportsPage connected={telemetry.connected} loading={telemetry.loading} />
              </div>
            )}
          </main>
        </div>
      </div>

      {role === "team-leader" && <ChatWidget />}

      {dashboardFaultRow && activeTab === "Dashboard" && (
        <FaultModal
          fault={dashboardFaultRow}
          connected={telemetry.connected}
          liveMetrics={telemetry.rawMetrics}
          liveLinkHealth={telemetry.rawLinkHealth}
          liveInventory={telemetry.rawInventory}
          onRecoveryComplete={handleRecoveryComplete}
          onClose={() => setDashboardFaultModal(null)}
        />
      )}
    </div>
  );
}

function App() {
  const [role, setRole] = useState(() => {
    const storedRole = window.localStorage.getItem(ROLE_STORAGE_KEY);
    return storedRole === "user" || storedRole === "team-leader" ? storedRole : null;
  });

  const handleLogin = (nextRole) => {
    window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    setRole(nextRole);
  };

  const handleLogout = () => {
    window.localStorage.removeItem(ROLE_STORAGE_KEY);
    setRole(null);
  };

  if (!role) return <LoginScreen onLogin={handleLogin} />;
  return <AuthenticatedApp role={role} onLogout={handleLogout} />;
}

export default App;
