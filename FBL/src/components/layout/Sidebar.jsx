/**
 * Sidebar Component
 * Displays component list for the Connectivity tab
 */

import { sidebarComponents } from "../../data/sidebarData";
import { theme } from "../../utils/theme";

export function Sidebar({ activeComponent, setActiveComponent }) {
  return (
    <aside
      className="relative flex w-[240px] flex-col border-r px-3 py-4"
      style={{
        background: theme.sidebarGradient,
        borderRightColor: theme.shellBorder,
        boxShadow: "inset -1px 0 0 rgba(0, 0, 0, 0.2), 4px 0 24px rgba(0, 0, 0, 0.12)",
      }}
    >
      <div
        className="mb-3 px-2 text-[11px] font-bold uppercase tracking-[0.16em]"
        style={{ color: theme.icyBlue }}
      >
        COMPONENTS
      </div>

      <div className="space-y-1">
        {sidebarComponents.map((component) => {
          const isActive = component.id === activeComponent;
          const categoryDot =
            component.status === "amber"
              ? "#f0b429"
              : isActive
                ? "#4d9fff"
                : "#6d8196";

          const statusColor =
            component.status === "amber" ? "#f0b429" : "#00e676";

          return (
            <button
              key={component.id}
              type="button"
              onClick={() => setActiveComponent(component.id)}
              className={`component-row flex w-full items-center justify-between rounded-r-md px-2 py-2 text-sm ${
                isActive ? "component-row-active" : ""
              }`}
              style={{
                "--row-color": "#4d9fff",
              }}
            >
              <span className="flex items-center gap-2">
                <span
                  className={
                    isActive
                      ? "font-semibold text-white"
                      : "font-medium text-white/90"
                  }
                >
                  {component.label}
                </span>
              </span>

              <span
                className="status-dot inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: statusColor, color: statusColor }}
              />
            </button>
          );
        })}
      </div>

      <div
        className="mt-auto rounded-lg px-3 py-2.5"
        style={{
          background: "linear-gradient(180deg, #0b1f5e 0%, #081428 100%)",
          border: "1px solid rgba(92, 225, 255, 0.28)",
          boxShadow:
            "0 0 20px rgba(77, 159, 255, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255,255,255,0.06)",
        }}
      >
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
          System Health
        </div>

        <div className="mt-1.5 flex flex-col gap-0.5 text-[11px] font-semibold">
          <span style={{ color: "#00e676" }}>7 Online</span>
          <span style={{ color: "#f0b429" }}>1 Warning</span>
        </div>
      </div>
    </aside>
  );
}
