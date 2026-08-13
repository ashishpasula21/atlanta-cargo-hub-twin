import { useState } from "react";
import { useSimStore, scenarios, kpiMeta } from "../store/simStore";
import { recoveryOptionsFor, type RecoveryOption } from "../data/recovery";

function AlertsSection() {
  const alerts = useSimStore((s) => s.alerts);
  const applyScenario = useSimStore((s) => s.applyScenario);
  const dispatchMaintenance = useSimStore((s) => s.dispatchMaintenance);

  return (
    <section className="page-section">
      <h2>Active Alerts</h2>
      <p className="section-sub">What the digital twin has detected right now, and why it matters.</p>
      <div className="alert-cards">
        {alerts.map((a) => {
          const fix = scenarios.find((sc) => sc.resolvesAlertIds.includes(a.id));
          return (
            <div key={a.id} className={`alert-card-full alert-card-${a.level} ${a.status === "resolved" ? "resolved" : ""}`}>
              <div className="alert-card-full-head">
                <span className={`alert-pill alert-pill-${a.level}`}>
                  {a.level === "high" ? "High Risk" : a.level === "equipment" ? "Equipment" : "At Risk"}
                </span>
                <span className="alert-card-id">{a.id}</span>
              </div>
              <div className="alert-card-full-title">{a.location}</div>
              <div className="alert-card-full-desc">{a.description}</div>
              <div className="alert-card-full-impact">Predicted impact: {a.predictedImpact}</div>
              {a.status === "resolved" ? (
                <div className="alert-resolved-tag">✓ Resolved</div>
              ) : fix ? (
                <button className="fix-btn" onClick={() => applyScenario(fix.id)}>
                  Apply Fix — {fix.name}
                </button>
              ) : a.level === "equipment" ? (
                <button className="fix-btn" onClick={() => dispatchMaintenance(a.id)}>
                  Dispatch Maintenance
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ScenarioSection() {
  const applyScenario = useSimStore((s) => s.applyScenario);
  const alerts = useSimStore((s) => s.alerts);

  return (
    <section className="page-section">
      <h2>AI Recommended Actions</h2>
      <p className="section-sub">
        Reactive fixes for active alerts, plus proactive suggestions to keep KPIs ahead of target. Each row shows the
        projected effect before you apply it.
      </p>
      <div className="scenario-list">
        {scenarios.map((s) => {
          const resolvedAlert = s.resolvesAlertIds
            .map((id) => alerts.find((a) => a.id === id))
            .find((a) => a?.status === "resolved");
          return (
            <div className="scenario-card" key={s.id}>
              <div className="scenario-card-head">
                <div className="scenario-card-name">{s.name}</div>
                {resolvedAlert && <span className="alert-resolved-tag">✓ Applied</span>}
              </div>
              <div className="scenario-card-actions">{s.actions}</div>
              <div className="scenario-card-reasoning">
                <strong>Why:</strong> {s.reasoning}
              </div>
              <div className="scenario-impact-grid">
                <div><span className="impact-label">{kpiMeta.cargoLoaded.label}</span><span className="impact-val pos">+{s.impact.cargoLoaded.toFixed(1)}%</span></div>
                <div><span className="impact-label">{kpiMeta.missedShipments.label}</span><span className="impact-val pos">{s.impact.missedShipments}</span></div>
                <div><span className="impact-label">{kpiMeta.awbsAtRisk.label}</span><span className="impact-val pos">{s.impact.awbsAtRisk}</span></div>
                <div><span className="impact-label">{kpiMeta.onTimeDeparture.label}</span><span className="impact-val pos">+{s.impact.onTimeDeparture.toFixed(1)}%</span></div>
                <div><span className="impact-label">{kpiMeta.dockUtilization.label}</span><span className="impact-val pos">+{s.impact.dockUtilization.toFixed(1)}%</span></div>
                {s.impact.reliabilityFlagged !== undefined && (
                  <div><span className="impact-label">{kpiMeta.reliabilityFlagged.label}</span><span className="impact-val pos">{s.impact.reliabilityFlagged}</span></div>
                )}
              </div>
              <button className="fix-btn" onClick={() => applyScenario(s.id)}>Apply</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function RecoverySection() {
  const cases = useSimStore((s) => s.recoveryCases);
  const executeRecovery = useSimStore((s) => s.executeRecovery);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(cases[0]?.id ?? null);
  const [selectedOptionId, setSelectedOptionId] = useState<RecoveryOption["id"] | null>(null);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) ?? null;
  const options = selectedCase ? recoveryOptionsFor(selectedCase) : [];
  const selectedOption = options.find((o) => o.id === selectedOptionId) ?? null;
  const detected = cases.filter((c) => c.status === "detected");

  return (
    <section className="page-section">
      <h2>Disruption Recovery AI</h2>
      <p className="section-sub">Detection → recovery options → execution, for AWBs affected by weather or aircraft disruptions.</p>
      <div className="recovery-grid">
        <div className="recovery-col-card">
          <div className="recovery-col-title">1 · Detection</div>
          {detected.map((c) => (
            <button
              key={c.id}
              className={`recovery-case ${selectedCaseId === c.id ? "selected" : ""}`}
              onClick={() => { setSelectedCaseId(c.id); setSelectedOptionId(null); }}
            >
              <div className="recovery-case-top">
                <span className="recovery-awb">{c.awb}</span>
                <span className={`recovery-reason reason-${c.reason.replace(/\s/g, "")}`}>{c.reason}</span>
              </div>
              <div className="recovery-case-route">{c.flight} · {c.origin} → {c.destination}</div>
            </button>
          ))}
          {detected.length === 0 && <div className="empty-state">No active disruptions.</div>}
        </div>

        <div className="recovery-col-card">
          <div className="recovery-col-title">2 · Recovery Options</div>
          {selectedCase ? (
            options.map((o) => (
              <button
                key={o.id}
                className={`recovery-option ${selectedOptionId === o.id ? "selected" : ""}`}
                onClick={() => setSelectedOptionId(o.id)}
              >
                <div className="recovery-option-title">{o.label}</div>
                <div className="recovery-option-detail">{o.detail}</div>
                <div className="recovery-option-stats"><span>Delay: <strong>{o.delayHrs}h</strong></span><span>Cost: <strong>{o.costImpact}</strong></span></div>
              </button>
            ))
          ) : (
            <div className="empty-state">Select an AWB.</div>
          )}
        </div>

        <div className="recovery-col-card">
          <div className="recovery-col-title">3 · Execution</div>
          {selectedCase && selectedOption ? (
            <div className="execution-panel">
              <div className="execution-summary">
                <div><span className="execution-key">AWB</span>{selectedCase.awb}</div>
                <div><span className="execution-key">Action</span>{selectedOption.label}</div>
                <div><span className="execution-key">Delay</span>{selectedOption.delayHrs}h</div>
              </div>
              <button
                className="fix-btn execute-btn"
                onClick={() => {
                  executeRecovery(selectedCase.id, selectedOption);
                  setSelectedOptionId(null);
                  const next = cases.find((c) => c.status === "detected" && c.id !== selectedCase.id);
                  setSelectedCaseId(next ? next.id : null);
                }}
              >
                Execute Recovery
              </button>
            </div>
          ) : (
            <div className="empty-state">Choose a recovery option.</div>
          )}
        </div>
      </div>
    </section>
  );
}

function LogSection() {
  const log = useSimStore((s) => s.appliedLog);
  if (log.length === 0) return null;
  return (
    <section className="page-section">
      <h2>Activity Log</h2>
      <div className="log-list">
        {log.map((entry) => (
          <div className="log-entry" key={entry.id}>
            <div className="log-time">{new Date(entry.time).toLocaleTimeString()}</div>
            <div className="log-body">
              <div className="log-label">{entry.label}</div>
              <div className="log-detail">{entry.detail}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AlertsPage() {
  return (
    <div className="alerts-page">
      <AlertsSection />
      <ScenarioSection />
      <RecoverySection />
      <LogSection />
    </div>
  );
}
