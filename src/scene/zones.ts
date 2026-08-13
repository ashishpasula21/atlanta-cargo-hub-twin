export interface ZoneConfig {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
}

// Coordinate system: X = across the building (left -> right),
// Z = front (docks, +Z) to back (ramp, -Z)
export const zones: ZoneConfig[] = [
  { id: "acceptance", label: "Acceptance", sublabel: "K9 / X-Ray Screen", x: -26, z: 0, width: 13, depth: 16, color: "#c3d0e8" },
  { id: "buildup", label: "Build Up", sublabel: "By Destination Zone", x: -12, z: 0, width: 13, depth: 16, color: "#c7dbe0" },
  { id: "breakdown", label: "Break Down", sublabel: "By Destination Zone", x: 2, z: 0, width: 13, depth: 16, color: "#c3d0e8" },
  { id: "shipment", label: "Trucking IB & OB", sublabel: "Shipment", x: 15, z: 0, width: 10, depth: 16, color: "#c7dbe0" },
  { id: "breezeway", label: "Breezeway", sublabel: "Human Remains / Pets", x: 27.5, z: -4, width: 9, depth: 8, color: "#d9cfe8" },
  { id: "cooler", label: "Cooler", sublabel: "2-8°C", x: 27.5, z: 5, width: 9, depth: 6, color: "#c2e3da" },
  { id: "dash", label: "DASH", sublabel: "Express Small Packages", x: 38, z: -4, width: 8, depth: 8, color: "#ecdcbf" },
  { id: "stores", label: "Stores", sublabel: "300K sq ft", x: 38, z: 5, width: 8, depth: 6, color: "#d6d8e3" },
];

export const rampLane = { x: 6, z: -14, width: 50, depth: 6, color: "#aab2c0" };

export const dockLine = { z: 9, x0: -32, x1: 20, count: 24 };
