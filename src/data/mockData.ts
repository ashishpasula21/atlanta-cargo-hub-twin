export type RiskLevel = "high" | "at-risk" | "equipment";

export interface ZoneAlert {
  id: string;
  zoneId: string;
  level: RiskLevel;
  title: string;
  detail: string;
}

export interface AlertRow {
  alertId: string;
  location: string;
  description: string;
  predictedImpact: string;
  level: RiskLevel;
}

export interface ScenarioImpact {
  cargoLoaded: string;
  missedShipments: string;
  awbsAtRisk: string;
  onTimeDeparture: string;
  dockUtilization: string;
}

export interface Scenario {
  id: string;
  name: string;
  actions: string;
  impact: ScenarioImpact;
}

export const kpis = [
  { label: "Cargo Loaded as Scheduled", value: "92.6%", target: "≥ 95%", trend: "down" },
  { label: "Missed Shipments (Predicted)", value: "48 / day", target: "≤ 20", trend: "up" },
  { label: "AWBs at Risk of Loss (Predicted)", value: "27 / day", target: "≤ 10", trend: "up" },
  { label: "On-Time Truck Departures", value: "89.3%", target: "≥ 95%", trend: "down" },
  { label: "ULD Utilization", value: "78.2%", target: "≥ 85%", trend: "flat" },
  { label: "Dock Utilization", value: "82.7%", target: "≥ 85%", trend: "flat" },
] as const;

export const alertCounts = {
  highRisk: 48,
  atRisk: 27,
  equipment: 6,
};

export const zoneAlerts: ZoneAlert[] = [
  {
    id: "acceptance",
    zoneId: "acceptance",
    level: "high",
    title: "HIGH RISK — Late Truck Arrivals",
    detail: "12 AWBs may miss cut-off",
  },
  {
    id: "buildup",
    zoneId: "buildup",
    level: "at-risk",
    title: "AT RISK — ULD Shortage",
    detail: "8 ULDs may delay 12 AWBs",
  },
  {
    id: "breakdown",
    zoneId: "breakdown",
    level: "high",
    title: "HIGH RISK — Wrong Sort Predicted",
    detail: "15 AWBs may be misrouted",
  },
  {
    id: "shipment",
    zoneId: "shipment",
    level: "at-risk",
    title: "AT RISK — Flight DL123 Delay",
    detail: "18 AWBs may miss departure",
  },
];

export const alertRows: AlertRow[] = [
  {
    alertId: "HR-101",
    location: "Acceptance Docks 3-6",
    description: "Late truck arrivals & documentation delays",
    predictedImpact: "12 AWBs may miss cut-off",
    level: "high",
  },
  {
    alertId: "HR-132",
    location: "Breakdown Sort Lanes 2-3",
    description: "Misroute / wrong sort predicted",
    predictedImpact: "15 AWBs may be misrouted",
    level: "high",
  },
  {
    alertId: "AR-201",
    location: "Build Up Area",
    description: "ULD shortage for wide body flights",
    predictedImpact: "12 AWBs delayed",
    level: "at-risk",
  },
  {
    alertId: "AR-232",
    location: "Shipment Area - DL123",
    description: "Aircraft delay - connection risk",
    predictedImpact: "18 AWBs may miss departure",
    level: "at-risk",
  },
  {
    alertId: "EQ-301",
    location: "Yard - Belt Loader #2",
    description: "Equipment approaching service limit",
    predictedImpact: "High risk of breakdown",
    level: "equipment",
  },
];

export const scenarios: Scenario[] = [
  {
    id: "expedite",
    name: "Expedite Build Up",
    actions: "Reallocate staff, open extra build-up lanes, fast track screening",
    impact: {
      cargoLoaded: "+4.8%",
      missedShipments: "-18",
      awbsAtRisk: "-8",
      onTimeDeparture: "+2.1%",
      dockUtilization: "+5.3%",
    },
  },
  {
    id: "reroute",
    name: "Re-route / Alternate Flight",
    actions: "Rebook on alternate Delta flight, use partner carriers",
    impact: {
      cargoLoaded: "+3.2%",
      missedShipments: "-22",
      awbsAtRisk: "-10",
      onTimeDeparture: "+1.7%",
      dockUtilization: "+2.8%",
    },
  },
  {
    id: "trucking",
    name: "Add Capacity - Trucking",
    actions: "Add trucks, optimize linehaul, adjust dock assignments",
    impact: {
      cargoLoaded: "+2.6%",
      missedShipments: "-12",
      awbsAtRisk: "-6",
      onTimeDeparture: "+6.4%",
      dockUtilization: "+4.1%",
    },
  },
  {
    id: "uld",
    name: "ULD / Asset Repositioning",
    actions: "Reposition empty ULDs from other areas, release idle assets",
    impact: {
      cargoLoaded: "+3.9%",
      missedShipments: "-16",
      awbsAtRisk: "-7",
      onTimeDeparture: "+3.2%",
      dockUtilization: "+4.7%",
    },
  },
  {
    id: "prevent",
    name: "Prevent Loss / Mis-sort",
    actions: "Enable destination re-verify, AI vision check, auto exception alert",
    impact: {
      cargoLoaded: "+1.5%",
      missedShipments: "-4",
      awbsAtRisk: "-14",
      onTimeDeparture: "+1.1%",
      dockUtilization: "+2.0%",
    },
  },
];
