import { useEffect, useState } from "react";
import { KpiPage } from "./pages/KpiPage";
import { SimulationPage } from "./pages/SimulationPage";
import { AlertsPage } from "./pages/AlertsPage";
import { useSimStore } from "./store/simStore";

type PageId = "kpi" | "simulation" | "alerts";

const PAGES: { id: PageId; label: string }[] = [
  { id: "kpi", label: "Live KPIs" },
  { id: "simulation", label: "Simulation" },
  { id: "alerts", label: "AI Alerts & Fixes" },
];

function App() {
  const [page, setPage] = useState<PageId>("kpi");
  const tick = useSimStore((s) => s.tick);
  const running = useSimStore((s) => s.running);
  const toggleRunning = useSimStore((s) => s.toggleRunning);
  const activeAlertCount = useSimStore((s) => s.alerts.filter((a) => a.status === "active").length);

  useEffect(() => {
    const id = setInterval(() => tick(), 2200);
    return () => clearInterval(id);
  }, [tick]);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand">
          <span className="brand-main">Atlanta Cargo Hub</span>
          <span className="brand-sub">Adaptive Twin</span>
        </div>

        <nav className="page-nav">
          {PAGES.map((p) => (
            <button key={p.id} className={`page-nav-btn ${page === p.id ? "active" : ""}`} onClick={() => setPage(p.id)}>
              {p.label}
              {p.id === "alerts" && activeAlertCount > 0 && <span className="nav-badge">{activeAlertCount}</span>}
            </button>
          ))}
        </nav>

        <button className={`sim-toggle ${running ? "running" : "paused"}`} onClick={toggleRunning}>
          <span className="sim-dot" /> {running ? "Simulation Live" : "Paused"}
        </button>
      </header>

      <main className="app-main">
        {page === "kpi" && <KpiPage onLaunchSimulation={() => setPage("simulation")} />}
        {page === "simulation" && <SimulationPage />}
        {page === "alerts" && <AlertsPage />}
      </main>
    </div>
  );
}

export default App;
