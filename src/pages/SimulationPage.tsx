import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Loader } from "@react-three/drei";
import { WarehouseScene } from "../scene/WarehouseScene";
import { useSimStore } from "../store/simStore";
import { DENSITY_PRESETS, DEFAULT_DENSITY_PRESET, type DensityPresetName } from "../scene/density/densityPresets";

// Section 3.2 dock groups, exactly as documented.
const DOCK_GROUPS = [
  { label: "1–14 · Acceptance", total: 14 },
  { label: "15–34 · Build Up / Break Down", total: 20 },
  { label: "35–41 · Trucking IB & OB", total: 7 },
  { label: "42–48 · Breezeway / Receiving", total: 7 },
];

function DockStatusBar() {
  const dockUtilization = useSimStore((s) => s.kpis.dockUtilization);
  const equipmentActive = useSimStore((s) => s.alerts.some((a) => a.level === "equipment" && a.status === "active"));

  return (
    <div className="dock-status-bar">
      {DOCK_GROUPS.map((g, i) => {
        const busy = Math.round((g.total * dockUtilization) / 100);
        const blocked = equipmentActive && i === 3 ? 1 : 0;
        const available = Math.max(0, g.total - busy - blocked);
        return (
          <div className="dock-group" key={g.label}>
            <div className="dock-group-label">{g.label}</div>
            <div className="dock-group-blocks">
              {Array.from({ length: g.total }).map((_, idx) => {
                const state = idx < blocked ? "blocked" : idx < blocked + busy ? "busy" : "available";
                return <span key={idx} className={`dock-block dock-block-${state}`} />;
              })}
            </div>
            <div className="dock-group-counts">
              <span className="dc-available">{available} avail</span>
              <span className="dc-busy">{busy} busy</span>
              {blocked > 0 && <span className="dc-blocked">{blocked} blocked</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function useQueryParams() {
  return useMemo(() => {
    if (typeof window === "undefined") return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);
}

export function SimulationPage() {
  const query = useQueryParams();
  const debugDensity = query.get("debugDensity") === "1";
  const requestedPreset = query.get("density") as DensityPresetName | null;
  const densityPreset: DensityPresetName = requestedPreset && requestedPreset in DENSITY_PRESETS ? requestedPreset : DEFAULT_DENSITY_PRESET;

  return (
    <div className="sim-page">
      <Canvas shadows camera={{ position: [8, 80, 90], fov: 34 }}>
        <WarehouseScene densityPreset={densityPreset} debugDensity={debugDensity} />
      </Canvas>
      <Loader
        containerStyles={{ background: "rgba(231,234,240,0.96)" }}
        innerStyles={{ background: "#dde1e7", width: "240px" }}
        barStyles={{ background: "#2563eb" }}
        dataStyles={{ color: "#1c1f27", fontSize: "13px", fontWeight: 600 }}
        dataInterpolation={(p) => `Loading digital twin — ${p.toFixed(0)}%`}
      />
      <div className="sim-legend">
        <div className="sim-legend-item"><span className="dot dot-red" /> High risk</div>
        <div className="sim-legend-item"><span className="dot dot-amber" /> At risk</div>
        <div className="sim-legend-item"><span className="dot dot-blue" /> In transit / carrying cargo</div>
        <div className="sim-legend-hint">Click any truck, forklift, worker, or risk marker for details</div>
      </div>
      <DockStatusBar />
    </div>
  );
}
