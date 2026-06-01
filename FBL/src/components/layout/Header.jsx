/**
 * Header Component
 * Global navigation header with tab switching
 */

import { theme } from "../../utils/theme";

export function Header({ activeTab, setActiveTab, tabs }) {
  return (
    <header
      className="relative flex h-[60px] items-center justify-between border-b px-6 shadow-[0_4px_24px_rgba(0,0,0,0.35)]"
      style={{
        background: theme.headerGradient,
        borderBottomColor: "rgba(0, 0, 0, 0.25)",
      }}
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
      `}</style>

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${theme.electricBlue} 35%, ${theme.cyanGlow} 50%, ${theme.electricBlue} 65%, transparent 100%)`,
          boxShadow: `0 0 16px 2px rgba(77, 159, 255, 0.45), 0 0 32px rgba(127, 184, 255, 0.28)`,
          opacity: 0.95,
        }}
      />

      <div className="flex items-center gap-2.5">
        <span
          className="h-2.5 w-2.5 rounded-[3px]"
          style={{
            //backgroundColor: theme.electricBlue,
            //boxShadow: `0 0 12px 2px rgba(77, 159, 255, 0.85), 0 0 24px rgba(127, 184, 255, 0.4)`,
          }}
        />
        <div className="text-xl font-bold tracking-[0.06em] text-white">Framework Block Ledger</div>
      </div>

      <nav className="flex items-center gap-7">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`relative pb-1 text-sm font-semibold transition-colors duration-200 ${
              tab === activeTab ? "text-white" : "text-white/75 hover:text-[#7fb8ff]"
            }`}
          >
            {tab}
            {tab === activeTab ? (
              <span
                className="absolute -bottom-[6px] left-1/2 h-[3px] w-[82%] -translate-x-1/2 rounded-full"
                style={{
                  background: `linear-gradient(90deg, transparent, ${theme.cyanGlow}, ${theme.electricBlue}, ${theme.cyanGlow}, transparent)`,
                  boxShadow: `0 0 12px 2px rgba(127, 184, 255, 0.75), 0 0 20px rgba(77, 159, 255, 0.45)`,
                }}
              />
            ) : null}
          </button>
        ))}
      </nav>

      <button
        type="button"
        className="flex items-center gap-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
      >
        <span
          className="h-8 w-8 rounded-full border-2 shadow-md"
          style={{
            borderColor: "rgba(92, 225, 255, 0.65)",
            background: "linear-gradient(145deg, #102f7a 0%, #4d9fff 45%, #5b6cff 100%)",
            boxShadow: "0 0 16px rgba(77, 159, 255, 0.35), inset 0 1px 0 rgba(255,255,255,0.25)",
          }}
        />
        <span className="text-white/95">Admin ▾</span>
      </button>
    </header>
  );
}
