import { useMemo } from "react";
import * as THREE from "three";
import { Instances, Instance, Html } from "@react-three/drei";
import { Asset, MODELS } from "../Asset";
import { getZoneActivityConfigs } from "./zoneActivityConfig";
import { DENSITY_PRESETS, DEFAULT_DENSITY_PRESET, type DensityPresetName } from "./densityPresets";
import { useSimStore, type AlertItem } from "../../store/simStore";
import type { PlacementSlot, Rect, ZoneActivityConfig } from "./types";

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Operational load per zone, derived from the zone's own active alerts —
 * the real signal already in the system, rather than a fabricated
 * capacity model. High-risk alert => near-saturated; at-risk => elevated;
 * otherwise a steady baseline (never fully idle, matching "busy demo"). */
function zoneOperationalLoad(zoneId: string, alerts: AlertItem[]): number {
  const active = alerts.filter((a) => a.zoneId === zoneId && a.status === "active");
  if (active.some((a) => a.level === "high")) return 0.92;
  if (active.some((a) => a.level === "at-risk")) return 0.75;
  return 0.55;
}

function activeFrac(presetFrac: number, load: number): number {
  return Math.min(1, presetFrac * (0.5 + 0.5 * smoothstep(0.15, 0.9, load)));
}

interface DebugZoneInfo {
  zoneId: string;
  cells: number;
  cargoActive: number;
  cargoTotal: number;
  staffActive: number;
  staffTotal: number;
  equipActive: number;
  equipTotal: number;
  load: number;
}

export function OperationalDensityLayer({ preset = DEFAULT_DENSITY_PRESET, debug = false }: { preset?: DensityPresetName; debug?: boolean }) {
  const alerts = useSimStore((s) => s.alerts);
  const configs = useMemo(() => getZoneActivityConfigs(), []);
  const p = DENSITY_PRESETS[preset];

  // Activation is recomputed only when alerts/preset change (not per
  // frame) — slot positions themselves never move, only which
  // pre-computed slots are currently "on."
  const { palletSlots, boxSlots, staffSlots, equipmentSlots, debugInfo } = useMemo(() => {
    const pallets: PlacementSlot[] = [];
    const boxes: PlacementSlot[] = [];
    const staff: PlacementSlot[] = [];
    const equipment: PlacementSlot[] = [];
    const info: DebugZoneInfo[] = [];

    for (const cfg of Object.values(configs)) {
      const load = zoneOperationalLoad(cfg.zoneId, alerts);
      const equipmentFault = alerts.some((a) => a.zoneId === cfg.zoneId && a.level === "equipment" && a.status === "active");
      let cargoTotal = 0,
        cargoActive = 0,
        staffTotal = 0,
        staffActive = 0,
        equipTotal = 0,
        equipActive = 0;

      for (const wc of cfg.workCells) {
        cargoTotal += wc.cargoSlots.length;
        staffTotal += wc.staffSlots.length;
        equipTotal += wc.equipmentSlots.length;

        const cargoN = Math.round(wc.cargoSlots.length * activeFrac(p.cargo, load));
        const staffN = Math.round(wc.staffSlots.length * activeFrac(p.staff, load));
        let equipN = Math.round(wc.equipmentSlots.length * p.equipment);
        if (equipmentFault && equipN > 0) equipN -= 1; // faulted unit taken out of service

        cargoActive += cargoN;
        staffActive += staffN;
        equipActive += Math.max(0, equipN);

        wc.cargoSlots.slice(0, cargoN).forEach((s) => (s.assetKind === "pallet" ? pallets : boxes).push(s));
        wc.staffSlots.slice(0, staffN).forEach((s) => staff.push(s));
        wc.equipmentSlots.slice(0, Math.max(0, equipN)).forEach((s) => equipment.push(s));
      }

      info.push({ zoneId: cfg.zoneId, cells: cfg.workCells.length, cargoActive, cargoTotal, staffActive, staffTotal, equipActive, equipTotal, load });
    }

    return { palletSlots: pallets, boxSlots: boxes, staffSlots: staff, equipmentSlots: equipment, debugInfo: info };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configs, alerts, preset]);

  return (
    <>
      <CargoInstances slots={palletSlots} kind="pallet" />
      <CargoInstances slots={boxSlots} kind="box" />
      <StaffInstances slots={staffSlots} />
      {equipmentSlots.map((s) => (
        <Asset key={s.id} model={MODELS.forkliftHeavy} targetSize={1.6} position={s.position} rotationY={s.rotationY} />
      ))}
      {debug && <DensityDebugOverlay configs={configs} info={debugInfo} />}
    </>
  );
}

/** Low-cost instanced proxies for the bulk cargo layer — real GLTF detail
 * is reserved for the assets the camera actually gets close to (forklifts,
 * conveyors, racking); at this density (100–200+ cargo items) instancing
 * is what keeps the frame budget intact. */
function CargoInstances({ slots, kind }: { slots: PlacementSlot[]; kind: "pallet" | "box" }) {
  const geoArgs: [number, number, number] = kind === "pallet" ? [1.05, 0.16, 1.05] : [0.5, 0.5, 0.5];
  const color = kind === "pallet" ? "#a97c4f" : "#d7c6a0";
  const y = kind === "pallet" ? 0.08 : 0.25;
  if (slots.length === 0) return null;
  return (
    <Instances limit={slots.length} range={slots.length} castShadow receiveShadow>
      <boxGeometry args={geoArgs} />
      <meshStandardMaterial color={color} roughness={0.85} />
      {slots.map((s) => (
        <Instance key={s.id} position={[s.position[0], y, s.position[2]]} rotation={[0, s.rotationY, 0]} />
      ))}
    </Instances>
  );
}

/** Low-cost capsule proxies for staff *at a fixed station* — the handful
 * of animated walking staff elsewhere in the scene still use the full
 * rigged worker GLTF; a station worker doesn't need a skeleton. */
function StaffInstances({ slots }: { slots: PlacementSlot[] }) {
  if (slots.length === 0) return null;
  return (
    <Instances limit={slots.length} range={slots.length} castShadow>
      <capsuleGeometry args={[0.2, 0.85, 4, 8]} />
      <meshStandardMaterial color="#2f5fb0" roughness={0.7} />
      {slots.map((s) => (
        <Instance key={s.id} position={[s.position[0], 0.72, s.position[2]]} rotation={[0, s.rotationY, 0]} />
      ))}
    </Instances>
  );
}

function RectOutline({ rect, y = 0.05, color }: { rect: Rect; y?: number; color: string }) {
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const cx = (rect.minX + rect.maxX) / 2;
  const cz = (rect.minZ + rect.maxZ) / 2;
  const geometry = useMemo(() => new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)), [w, d]);
  return (
    <lineSegments position={[cx, y, cz]} rotation={[-Math.PI / 2, 0, 0]} geometry={geometry}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
}

function DensityDebugOverlay({ configs, info }: { configs: Record<string, ZoneActivityConfig>; info: DebugZoneInfo[] }) {
  return (
    <>
      {Object.values(configs).map((cfg) => (
        <group key={cfg.zoneId}>
          <RectOutline rect={cfg.localBounds} color="#2563eb" y={0.09} />
          {cfg.aisleAreas.map((a, i) => (
            <RectOutline key={`aisle-${i}`} rect={a} color="#16a34a" y={0.08} />
          ))}
          {cfg.workCells.map((wc) => (
            <RectOutline
              key={wc.id}
              rect={{
                minX: wc.anchor[0] - wc.footprint[0] / 2,
                maxX: wc.anchor[0] + wc.footprint[0] / 2,
                minZ: wc.anchor[2] - wc.footprint[1] / 2,
                maxZ: wc.anchor[2] + wc.footprint[1] / 2,
              }}
              color="#dc2626"
              y={0.07}
            />
          ))}
        </group>
      ))}
      <Html position={[-40, 0, -30]} transform={false} occlude={false} zIndexRange={[50, 0]}>
        <div className="density-debug-panel">
          <div className="density-debug-title">Density Debug</div>
          {info.map((z) => (
            <div key={z.zoneId} className="density-debug-row">
              <strong>{z.zoneId}</strong>
              <span>Cells: {z.cells}</span>
              <span>Staff: {z.staffActive}/{z.staffTotal}</span>
              <span>Cargo: {z.cargoActive}/{z.cargoTotal}</span>
              <span>Equip: {z.equipActive}/{z.equipTotal}</span>
              <span>Load: {(z.load * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </Html>
    </>
  );
}
