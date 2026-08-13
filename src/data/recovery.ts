export interface RecoveryOption {
  id: "reschedule-atl" | "reschedule-hub" | "truck";
  label: string;
  detail: string;
  delayHrs: number;
  costImpact: string;
}

export interface AwbCase {
  id: string;
  awb: string;
  origin: string;
  destination: string;
  flight: string;
  reason: "Weather" | "Aircraft Swap" | "Mechanical";
  weightKg: number;
  status: "detected" | "resolved";
  resolvedOption?: RecoveryOption["id"];
}

export const recoveryOptionsFor = (c: AwbCase): RecoveryOption[] => [
  {
    id: "reschedule-atl",
    label: "Reschedule — Next ATL Flight",
    detail: `Rebook on next available Delta departure from Atlanta`,
    delayHrs: 3,
    costImpact: "Low",
  },
  {
    id: "reschedule-hub",
    label: "Reschedule — Alternate Hub",
    detail: `Truck to MEM / JFK hub, connect on next available flight`,
    delayHrs: 7,
    costImpact: "Medium",
  },
  {
    id: "truck",
    label: "Truck Delivery",
    detail: `Direct linehaul truck to ${c.destination}`,
    delayHrs: 14,
    costImpact: "High",
  },
];

export const initialAwbCases: AwbCase[] = [
  { id: "c1", awb: "0062-4471852", origin: "ATL", destination: "LAX", flight: "DL123", reason: "Aircraft Swap", weightKg: 420, status: "detected" },
  { id: "c2", awb: "0062-4471903", origin: "ATL", destination: "SEA", flight: "DL881", reason: "Weather", weightKg: 180, status: "detected" },
  { id: "c3", awb: "0062-4472011", origin: "ATL", destination: "JFK", flight: "DL045", reason: "Weather", weightKg: 640, status: "detected" },
  { id: "c4", awb: "0062-4472134", origin: "ATL", destination: "NRT", flight: "DL295", reason: "Mechanical", weightKg: 1120, status: "detected" },
  { id: "c5", awb: "0062-4472208", origin: "ATL", destination: "CDG", flight: "DL088", reason: "Weather", weightKg: 305, status: "detected" },
];
