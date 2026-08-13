import { useSimStore, kpiMeta, targetOutcomes, aiSolutions, facilityFacts, type KpiState } from "../store/simStore";

const fmt = (key: keyof KpiState, v: number) => {
  const meta = kpiMeta[key];
  if (meta.unit === "%") return `${v.toFixed(1)}%`;
  return `${Math.round(v)}${meta.unit}`;
};

export function KpiPage({ onLaunchSimulation }: { onLaunchSimulation: () => void }) {
  const kpis = useSimStore((s) => s.kpis);
  const prevKpis = useSimStore((s) => s.prevKpis);
  const alerts = useSimStore((s) => s.alerts);

  const activeAlerts = alerts.filter((a) => a.status === "active");

  return (
    <div className="kpi-page">
      <div className="kpi-page-intro">
        <div>
          <h1>Atlanta Cargo Hub — Live Performance</h1>
          <p>
            Real-time operational metrics for the Atlanta cargo hub, updated continuously from the digital twin.
            Each metric below shows how it's calculated and what's currently driving it.
          </p>
        </div>
        <button className="launch-sim-btn" onClick={onLaunchSimulation}>
          View Live Simulation →
        </button>
      </div>

      {activeAlerts.length > 0 && (
        <div className="kpi-page-banner">
          <strong>{activeAlerts.length} active risk{activeAlerts.length > 1 ? "s" : ""}</strong> currently affecting
          these metrics — see the Simulation view for locations, or AI Alerts &amp; Fixes for recommended actions.
        </div>
      )}

      <div className="kpi-grid">
        {(Object.keys(kpiMeta) as (keyof KpiState)[]).map((key) => {
          const meta = kpiMeta[key];
          const delta = kpis[key] - prevKpis[key];
          const improving = meta.goal === "up" ? delta > 0.01 : delta < -0.01;
          const worsening = meta.goal === "up" ? delta < -0.01 : delta > 0.01;
          const cls = improving ? "trend-good" : worsening ? "trend-bad" : "trend-flat";
          const glyph = improving ? "▲" : worsening ? "▼" : "▬";

          return (
            <div className="kpi-card" key={key}>
              <div className="kpi-card-top">
                <div className="kpi-card-value">
                  {fmt(key, kpis[key])}
                  <span className={`kpi-trend ${cls}`}>{glyph}</span>
                </div>
                <div className="kpi-card-target">Target {meta.target}</div>
              </div>
              <div className="kpi-card-label">{meta.label}</div>

              <div className="kpi-card-section">
                <div className="kpi-card-section-title">How it's calculated</div>
                <div className="kpi-card-formula">{meta.formula}</div>
              </div>

              <div className="kpi-card-section">
                <div className="kpi-card-section-title">Primary drivers</div>
                <ul className="kpi-card-drivers">
                  {meta.drivers.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      <div className="kpi-page-section">
        <h2>Program Target Outcomes</h2>
        <p className="section-sub">
          Strategic KPIs the Warehouse AI Factory program is meant to move, tracked separately from the day-to-day
          operational metrics above. Each is driven by a specific set of AI solutions.
        </p>
        <div className="outcome-grid">
          {targetOutcomes.map((o) => (
            <div className="outcome-card" key={o.label}>
              <div className="outcome-card-target">{o.target}</div>
              <div className="outcome-card-label">{o.label}</div>
              <div className="outcome-card-solutions">
                {o.solutionIds.map((id) => (
                  <span className="outcome-solution-pill" key={id}>
                    #{id} {aiSolutions[id]}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="kpi-page-section">
        <h2>Facility Reference</h2>
        <p className="section-sub">Static facts about the Atlanta hub, for context.</p>
        <div className="facility-grid">
          {facilityFacts.map((f) => (
            <div className="facility-fact" key={f.label}>
              <div className="facility-fact-label">{f.label}</div>
              <div className="facility-fact-value">{f.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
