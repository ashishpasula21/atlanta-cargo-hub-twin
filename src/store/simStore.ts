import { create } from "zustand";
import { initialAwbCases, type AwbCase, type RecoveryOption } from "../data/recovery";

export type RiskLevel = "high" | "at-risk" | "equipment";
export type AlertStatus = "active" | "resolved";

export interface KpiState {
  cargoLoaded: number;
  missedShipments: number;
  awbsAtRisk: number;
  onTimeDeparture: number;
  uldUtilization: number;
  dockUtilization: number;
  reliabilityFlagged: number;
}

export interface AlertItem {
  id: string;
  zoneId: string;
  level: RiskLevel;
  location: string;
  description: string;
  predictedImpact: string;
  status: AlertStatus;
  /** Shown as a red/amber marker on the full-screen simulation page */
  showOnMap?: boolean;
  resolvedAt?: number;
}

export interface KpiImpact {
  cargoLoaded: number;
  missedShipments: number;
  awbsAtRisk: number;
  onTimeDeparture: number;
  dockUtilization: number;
  reliabilityFlagged?: number;
}

export interface ScenarioDef {
  id: string;
  name: string;
  actions: string;
  reasoning: string;
  zoneId: string;
  resolvesAlertIds: string[];
  impact: KpiImpact;
}

export interface Pulse {
  id: string;
  zoneId: string;
  color: string;
  createdAt: number;
}

export interface LogEntry {
  id: string;
  time: number;
  label: string;
  detail: string;
}

export const kpiMeta: Record<
  keyof KpiState,
  { label: string; target: string; unit: string; goal: "up" | "down"; formula: string; drivers: string[] }
> = {
  cargoLoaded: {
    label: "Cargo Loaded as Scheduled",
    target: "≥ 95%",
    unit: "%",
    goal: "up",
    formula: "(AWBs flown as booked ÷ total AWBs scheduled) × 100",
    drivers: ["Build-up lane completion time", "ULD availability for wide-body flights", "Dock-to-ramp handoff time"],
  },
  missedShipments: {
    label: "Missed Shipments (Predicted)",
    target: "≤ 20",
    unit: "/day",
    goal: "down",
    formula: "ML forecast of AWBs whose current handling pace misses flight cutoff",
    drivers: ["Truck dock arrival time vs. cutoff buffer", "Build-up queue depth", "Historical on-time variance by lane"],
  },
  awbsAtRisk: {
    label: "AWBs at Risk of Loss (Predicted)",
    target: "≤ 10",
    unit: "/day",
    goal: "down",
    formula: "AWBs with an incomplete or ambiguous scan chain between acceptance and shipment",
    drivers: ["Missing movement scans", "Misrouted sort events", "Manual override frequency"],
  },
  onTimeDeparture: {
    label: "On-Time Truck Departures",
    target: "≥ 95%",
    unit: "%",
    goal: "up",
    formula: "(Trucks departing within scheduled window ÷ total truck departures) × 100",
    drivers: ["Dock assignment efficiency", "Load completion time", "Linehaul scheduling accuracy"],
  },
  uldUtilization: {
    label: "ULD Utilization",
    target: "≥ 85%",
    unit: "%",
    goal: "up",
    formula: "(ULD positions actively loaded ÷ total ULD positions available) × 100",
    drivers: ["Empty ULD repositioning speed", "Build-up lane assignment", "Wide-body vs narrow-body mix"],
  },
  dockUtilization: {
    label: "Dock Utilization",
    target: "≥ 85%",
    unit: "%",
    goal: "up",
    formula: "(Dock-hours occupied ÷ total dock-hours available) × 100",
    drivers: ["Truck turnaround time", "Dock assignment strategy", "Inbound/outbound scheduling balance"],
  },
  reliabilityFlagged: {
    label: "AWBs Below Reliability Health Score",
    target: "≤ 15",
    unit: "",
    goal: "down",
    formula: "Count of AWBs whose scan-chain confidence score falls below the reliability threshold (70)",
    drivers: ["Wrong or missing movement scans (Obs. 04)", "Event-based data gaps (Obs. 03)", "CV movement-validation coverage"],
  },
};

/** Section 6.3 — program-level target business outcomes the AI Factory
 * solutions are meant to move, independent of the live operational KPIs
 * above. Shown on the KPI page as strategic context. */
export interface TargetOutcome {
  label: string;
  target: string;
  solutionIds: number[];
}

export const targetOutcomes: TargetOutcome[] = [
  { label: "Flown as Booked", target: "+10–15%", solutionIds: [1, 2, 4, 7] },
  { label: "Pick Accuracy", target: "+5–10%", solutionIds: [1, 3, 8] },
  { label: "Cargo Load", target: "+15–20%", solutionIds: [3, 4] },
  { label: "# of Injuries", target: "–20–30%", solutionIds: [6] },
];

export const aiSolutions: Record<number, string> = {
  1: "CV Based Movement Validation",
  2: "Command Center Displays",
  3: "Recovery AI",
  4: "ULD Optimization",
  5: "Dock Optimization",
  6: "Safety Incident Detection",
  7: "Adaptive Twin for Optimal Flow",
  8: "Cognitive Cargo Tracking",
};

/** Section 2 — static facility facts, shown as reference context. */
export const facilityFacts = [
  { label: "Warehouse footprint", value: "692,000 sq ft" },
  { label: "Staffing", value: "600+ employees, 3 shifts × 365 days/yr" },
  { label: "Daily throughput", value: "500,000 kg/day — 75% transfer cargo" },
  { label: "Truck activity", value: "200 trucks/day through 50 dock doors" },
  { label: "Dock groups", value: "14 Acceptance / 20 Build Up & Break Down / 7 Trucking / 7 Breezeway" },
  { label: "Material handling", value: "75 forklifts, 60 cargo tugs" },
  { label: "Certification", value: "CEIV Pharma certified" },
];

const initialKpis: KpiState = {
  cargoLoaded: 92.6,
  missedShipments: 48,
  awbsAtRisk: 27,
  onTimeDeparture: 89.3,
  uldUtilization: 78.2,
  dockUtilization: 82.7,
  reliabilityFlagged: 19,
};

// The canonical 5-alert set from the Adaptive Twin spec (Section 7.3).
// One per primary process zone shows as a map marker on the Simulation
// page; the equipment alert is yard-level (no single zone) so it's
// surfaced only on the AI Alerts & Fixes page.
const initialAlerts: AlertItem[] = [
  {
    id: "HR-101",
    zoneId: "acceptance",
    level: "high",
    location: "Acceptance Docks 3-6",
    description: "Late truck arrivals & documentation delays",
    predictedImpact: "12 AWBs may miss cut-off",
    status: "active",
    showOnMap: true,
  },
  {
    id: "AR-201",
    zoneId: "buildup",
    level: "at-risk",
    location: "Build Up Area",
    description: "ULD shortage for wide-body flights",
    predictedImpact: "12 AWBs delayed",
    status: "active",
    showOnMap: true,
  },
  {
    id: "HR-102",
    zoneId: "breakdown",
    level: "high",
    location: "Breakdown Sort Lanes 2-3",
    description: "Misroute / wrong sort predicted",
    predictedImpact: "15 AWBs may be misrouted",
    status: "active",
    showOnMap: true,
  },
  {
    id: "AR-232",
    zoneId: "shipment",
    level: "at-risk",
    location: "Shipment Area — DL123",
    description: "Aircraft delay — downstream connection risk",
    predictedImpact: "18 AWBs may miss departure",
    status: "active",
    showOnMap: true,
  },
  {
    id: "EQ-301",
    zoneId: "dash",
    level: "equipment",
    location: "Yard — Belt Loader #2",
    description: "Equipment approaching service limit",
    predictedImpact: "High risk of breakdown",
    status: "active",
    showOnMap: false,
  },
];

export const scenarios: ScenarioDef[] = [
  {
    id: "trucking",
    name: "Add Capacity — Trucking",
    actions: "Add trucks, optimize linehaul routing, adjust dock assignments at Acceptance",
    reasoning: "Directly resolves HR-101: more inbound dock capacity clears the late-truck backlog before cutoff.",
    zoneId: "acceptance",
    resolvesAlertIds: ["HR-101"],
    impact: { cargoLoaded: 2.6, missedShipments: -12, awbsAtRisk: -6, onTimeDeparture: 6.4, dockUtilization: 4.1 },
  },
  {
    id: "reroute",
    name: "Re-route / Alternate Flight",
    actions: "Rebook affected AWBs on the next Delta departure or partner carrier",
    reasoning: "Directly resolves AR-232: removes the DL123-dependent AWBs from the at-risk connection.",
    zoneId: "shipment",
    resolvesAlertIds: ["AR-232"],
    impact: { cargoLoaded: 3.2, missedShipments: -22, awbsAtRisk: -10, onTimeDeparture: 1.7, dockUtilization: 2.8 },
  },
  {
    id: "expedite",
    name: "Expedite Build Up",
    actions: "Reallocate staff, open extra build-up lanes, fast-track screening",
    reasoning: "Proactive: shortens build-up queue time before it produces a new missed-cutoff alert.",
    zoneId: "buildup",
    resolvesAlertIds: [],
    impact: { cargoLoaded: 4.8, missedShipments: -18, awbsAtRisk: -8, onTimeDeparture: 2.1, dockUtilization: 5.3 },
  },
  {
    id: "uld",
    name: "ULD / Asset Repositioning",
    actions: "Reposition empty ULDs from other areas, release idle assets",
    reasoning: "Directly resolves AR-201: repositioned ULDs cover the wide-body shortage in Build Up.",
    zoneId: "buildup",
    resolvesAlertIds: ["AR-201"],
    impact: { cargoLoaded: 3.9, missedShipments: -16, awbsAtRisk: -7, onTimeDeparture: 3.2, dockUtilization: 4.7 },
  },
  {
    id: "prevent",
    name: "Prevent Loss / Mis-sort",
    actions: "Enable destination re-verify, AI vision check, auto exception alert",
    reasoning: "Directly resolves HR-102: destination re-verify catches the mis-sort before it ships wrong.",
    zoneId: "breakdown",
    resolvesAlertIds: ["HR-102"],
    impact: { cargoLoaded: 1.5, missedShipments: -4, awbsAtRisk: -14, onTimeDeparture: 1.1, dockUtilization: 2.0, reliabilityFlagged: -6 },
  },
];

export const scenarioForAlert = (alertId: string): ScenarioDef | undefined =>
  scenarios.find((sc) => sc.resolvesAlertIds.includes(alertId));

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

interface SimStore {
  kpis: KpiState;
  prevKpis: KpiState;
  alerts: AlertItem[];
  pulses: Pulse[];
  appliedLog: LogEntry[];
  recoveryCases: AwbCase[];
  running: boolean;
  tickCount: number;
  /** Coarse elapsed-seconds clock (ticks every ~2.2s) usable by DOM
   * widgets outside the Canvas, e.g. the dock status strip. */
  simClock: number;
  toggleRunning: () => void;
  tick: () => void;
  applyScenario: (scenarioId: string) => void;
  dispatchMaintenance: (alertId: string) => void;
  executeRecovery: (caseId: string, option: RecoveryOption) => void;
}

export const useSimStore = create<SimStore>((set, get) => ({
  kpis: initialKpis,
  prevKpis: initialKpis,
  alerts: initialAlerts,
  pulses: [],
  appliedLog: [],
  recoveryCases: initialAwbCases,
  running: true,
  tickCount: 0,
  simClock: 0,

  toggleRunning: () => set((s) => ({ running: !s.running })),

  tick: () => {
    const s = get();
    if (!s.running) return;

    const drift: KpiState = {
      cargoLoaded: clamp(s.kpis.cargoLoaded + (Math.random() - 0.55) * 0.6, 70, 99.5),
      missedShipments: clamp(Math.round(s.kpis.missedShipments + (Math.random() - 0.45) * 2), 5, 90),
      awbsAtRisk: clamp(Math.round(s.kpis.awbsAtRisk + (Math.random() - 0.45) * 1.4), 2, 60),
      onTimeDeparture: clamp(s.kpis.onTimeDeparture + (Math.random() - 0.55) * 0.5, 60, 99.5),
      uldUtilization: clamp(s.kpis.uldUtilization + (Math.random() - 0.5) * 0.7, 50, 98),
      dockUtilization: clamp(s.kpis.dockUtilization + (Math.random() - 0.5) * 0.7, 50, 98),
      reliabilityFlagged: clamp(Math.round(s.kpis.reliabilityFlagged + (Math.random() - 0.5) * 1.2), 3, 40),
    };

    const now = Date.now();
    const pulses = s.pulses.filter((p) => now - p.createdAt < 2200);

    set({ prevKpis: s.kpis, kpis: drift, pulses, tickCount: s.tickCount + 1, simClock: s.simClock + 2.2 });
  },

  applyScenario: (scenarioId) => {
    const s = get();
    const scenario = scenarios.find((sc) => sc.id === scenarioId);
    if (!scenario) return;

    const now = Date.now();
    const nextKpis: KpiState = {
      cargoLoaded: clamp(s.kpis.cargoLoaded + scenario.impact.cargoLoaded, 0, 100),
      missedShipments: clamp(s.kpis.missedShipments + scenario.impact.missedShipments, 0, 200),
      awbsAtRisk: clamp(s.kpis.awbsAtRisk + scenario.impact.awbsAtRisk, 0, 200),
      onTimeDeparture: clamp(s.kpis.onTimeDeparture + scenario.impact.onTimeDeparture, 0, 100),
      uldUtilization: s.kpis.uldUtilization,
      dockUtilization: clamp(s.kpis.dockUtilization + scenario.impact.dockUtilization, 0, 100),
      reliabilityFlagged: clamp(s.kpis.reliabilityFlagged + (scenario.impact.reliabilityFlagged ?? 0), 0, 100),
    };

    const alerts = s.alerts.map((a) =>
      scenario.resolvesAlertIds.includes(a.id) ? { ...a, status: "resolved" as AlertStatus, resolvedAt: now } : a,
    );

    const pulse: Pulse = { id: `${scenarioId}-${now}`, zoneId: scenario.zoneId, color: "#16a34a", createdAt: now };

    const log: LogEntry = { id: `${scenarioId}-${now}`, time: now, label: scenario.name, detail: scenario.actions };

    set({
      prevKpis: s.kpis,
      kpis: nextKpis,
      alerts,
      pulses: [...s.pulses, pulse],
      appliedLog: [log, ...s.appliedLog],
    });
  },

  dispatchMaintenance: (alertId) => {
    const s = get();
    const alert = s.alerts.find((a) => a.id === alertId);
    if (!alert) return;
    const now = Date.now();

    const alerts = s.alerts.map((a) =>
      a.id === alertId ? { ...a, status: "resolved" as AlertStatus, resolvedAt: now } : a,
    );

    set({
      prevKpis: s.kpis,
      kpis: { ...s.kpis, dockUtilization: clamp(s.kpis.dockUtilization + 1.2, 0, 100) },
      alerts,
      pulses: [...s.pulses, { id: `maint-${now}`, zoneId: alert.zoneId, color: "#2563eb", createdAt: now }],
      appliedLog: [
        { id: `maint-${now}`, time: now, label: "Dispatch Maintenance", detail: alert.location },
        ...s.appliedLog,
      ],
    });
  },

  executeRecovery: (caseId, option) => {
    const s = get();
    const now = Date.now();
    const c = s.recoveryCases.find((r) => r.id === caseId);
    if (!c) return;

    const recoveryCases = s.recoveryCases.map((r) =>
      r.id === caseId ? { ...r, status: "resolved" as const, resolvedOption: option.id } : r,
    );

    const nextKpis: KpiState = {
      ...s.kpis,
      awbsAtRisk: clamp(s.kpis.awbsAtRisk - 1, 0, 200),
      cargoLoaded: clamp(s.kpis.cargoLoaded + 0.3, 0, 100),
    };

    set({
      prevKpis: s.kpis,
      kpis: nextKpis,
      recoveryCases,
      pulses: [...s.pulses, { id: `rec-${now}`, zoneId: "shipment", color: "#2563eb", createdAt: now }],
      appliedLog: [
        { id: `rec-${now}`, time: now, label: `Recovery executed — ${c.awb}`, detail: `${option.label} (${c.flight} → ${c.destination})` },
        ...s.appliedLog,
      ],
    });
  },
}));
