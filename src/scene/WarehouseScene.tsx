import { Suspense, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Html, OrbitControls, ContactShadows } from "@react-three/drei";
import { zones, rampLane } from "./zones";
import { Zone } from "./Zone";
import { Asset, MODELS, useAssetSize } from "./Asset";
import { RiskMarker } from "./RiskMarker";
import { useSimStore } from "../store/simStore";
import { OperationalDensityLayer } from "./density/OperationalDensityLayer";
import { DEFAULT_DENSITY_PRESET, type DensityPresetName } from "./density/densityPresets";

type Vec2 = [number, number];

const lerp = THREE.MathUtils.lerp;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// ---- Shared choreography constants -----------------------------------
// Forklifts and trucks are pure functions of elapsed time so the whole
// yard stays perfectly in sync with no random wandering: every move
// corresponds to a specific pickup or drop-off.
const DOCK_CYCLE = 18;
const DOCK_Z = 13;
const INTERIOR_Z = -5;
const TRUCK_SIZE = 3.4;

const INBOUND_DOCKS = [-31, -29, -27, -25, -23, -21]; // Acceptance
const OUTBOUND_DOCKS = [11, 13, 15, 17, 19]; // Shipment

/** Every transit leg moves along one axis at a time (x, then z, or vice
 * versa depending which is closer) — never diagonally — and the facing
 * angle snaps to one of the four cardinal directions to match. `t` is
 * 0..1 over the whole leg. */
function manhattanMove(from: Vec2, to: Vec2, t: number): { pos: Vec2; rotY: number } {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const adx = Math.abs(dx);
  const adz = Math.abs(dz);
  const total = adx + adz;
  const tt = clamp01(t);
  if (total < 1e-6) return { pos: from, rotY: 0 };

  const xFrac = adx / total;
  if (tt < xFrac) {
    const f = xFrac > 0 ? tt / xFrac : 1;
    return { pos: [lerp(from[0], to[0], f), from[1]], rotY: dx >= 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  const f = xFrac < 1 ? (tt - xFrac) / (1 - xFrac) : 1;
  return { pos: [to[0], lerp(from[1], to[1], f)], rotY: dz >= 0 ? 0 : Math.PI };
}

/** An invisible click target plus a label that only appears once clicked
 * (click again to dismiss). Lives inside the moving group so it tracks
 * the asset automatically. */
function InteractiveLabel({ label, height = 2.4, hitSize = [2.2, 2.4, 2.2] as [number, number, number] }: { label: string | null; height?: number; hitSize?: [number, number, number] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <mesh
        position={[0, hitSize[1] / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <boxGeometry args={hitSize} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {open && label && (
        <Html position={[0, height, 0]} center occlude={false} zIndexRange={[15, 0]}>
          <div className="work-label">{label}</div>
        </Html>
      )}
    </>
  );
}

/** A forklift that services three docks in round-robin, physically carrying
 * cargo between the truck and the interior staging point on every visit. */
function ServiceForklift({ role, docks }: { role: "inbound" | "outbound"; docks: number[] }) {
  const ref = useRef<THREE.Group>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);
  const segment = DOCK_CYCLE / 3;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    const dockIdx = Math.floor(mod(t, DOCK_CYCLE) / segment);
    const local = mod(t, DOCK_CYCLE) - dockIdx * segment;
    const prevIdx = mod(dockIdx - 1, 3);
    const dockX = docks[dockIdx];
    const prevX = docks[prevIdx];

    const first: Vec2 = role === "inbound" ? [dockX, DOCK_Z] : [dockX, INTERIOR_Z];
    const second: Vec2 = role === "inbound" ? [dockX, INTERIOR_Z] : [dockX, DOCK_Z];
    const start: Vec2 = role === "inbound" ? [prevX, INTERIOR_Z] : [prevX, DOCK_Z];

    let pos: Vec2;
    let rotY = ref.current.rotation.y;
    let isCarrying = false;
    let lbl: string | null = null;

    if (local < 2) {
      const m = manhattanMove(start, first, local / 2);
      pos = m.pos;
      rotY = m.rotY;
      lbl = role === "inbound" ? "Heading to truck" : "Heading to staging area";
    } else if (local < 3) {
      pos = first;
      lbl = role === "inbound" ? "Picking up cargo from truck" : "Picking up staged cargo";
    } else if (local < 5) {
      const m = manhattanMove(first, second, (local - 3) / 2);
      pos = m.pos;
      rotY = m.rotY;
      isCarrying = true;
      lbl = role === "inbound" ? "Unloading into Acceptance" : "Loading truck for departure";
    } else {
      pos = second;
      lbl = role === "inbound" ? "Placing cargo in staging" : "Securing load";
    }

    ref.current.position.set(pos[0], 0, pos[1]);
    ref.current.rotation.y = rotY;
    setCarrying(isCarrying);
    setLabel(lbl);
  });

  return (
    <group ref={ref}>
      <Asset model={role === "inbound" ? MODELS.forklift : MODELS.forkliftHeavy} targetSize={1.8} />
      {carrying && <Asset model={MODELS.woodenPallets} targetSize={1} position={[0, 1.1, 0]} />}
      <InteractiveLabel label={label} />
    </group>
  );
}

/** Truck at one dock: sits loaded/empty, turns over on a timer that lines
 * up with the servicing forklift's round-robin (for the first three docks
 * of each role) or runs the same honest cycle independently — every
 * truck's state is a direct function of load/unload progress, never
 * random. Moves along Z only (straight in/out of the dock). */
function DockTruck({ x, dockIndex, role }: { x: number; dockIndex: number; role: "inbound" | "outbound" }) {
  const ref = useRef<THREE.Group>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(role === "inbound");
  const segment = DOCK_CYCLE / 3;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const tau = mod(clock.elapsedTime - dockIndex * segment, DOCK_CYCLE);

    let z = DOCK_Z;
    let visible = true;
    let loadedNow = role === "inbound";
    let lbl: string | null = null;

    if (tau < 3) {
      loadedNow = role === "inbound";
    } else if (tau < 6) {
      loadedNow = role !== "inbound";
    } else if (tau < 10) {
      const f = (tau - 6) / 4;
      z = lerp(DOCK_Z, DOCK_Z + 22, f);
      loadedNow = role !== "inbound";
      lbl = role === "inbound" ? "Departing — empty" : "Departing — full";
    } else if (tau < 15) {
      visible = false;
    } else {
      const f = (tau - 15) / 3;
      z = lerp(DOCK_Z + 22, DOCK_Z, f);
      loadedNow = role === "inbound";
      lbl = role === "inbound" ? "Arriving with cargo" : "Arriving to load";
    }

    ref.current.position.set(x, 0, z);
    ref.current.visible = visible;
    setLabel(visible ? lbl : null);
    setLoaded(loadedNow);
  });

  return (
    <group ref={ref}>
      <Asset model={MODELS.truck} targetSize={TRUCK_SIZE} rotationY={Math.PI} />
      {loaded && <Asset model={MODELS.woodenPallets} targetSize={0.85} position={[0, 1.5, 0]} />}
      <InteractiveLabel label={label} height={3} />
    </group>
  );
}

/** A short-haul forklift shuttling cargo between a staging pile and a
 * work lane — same carry-cargo honesty as the dock forklifts, just a
 * shorter, axis-aligned run. */
function ShuttleForklift({ from, to, cycle, taskLabel, dropLabel }: { from: Vec2; to: Vec2; cycle: number; taskLabel: string; dropLabel: string }) {
  const ref = useRef<THREE.Group>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);
  const leg = cycle / 4;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = mod(clock.elapsedTime, cycle);
    let pos: Vec2;
    let rotY = ref.current.rotation.y;
    let isCarrying = false;
    let lbl: string;

    if (t < leg) {
      pos = from;
      lbl = taskLabel;
    } else if (t < leg * 2) {
      const m = manhattanMove(from, to, (t - leg) / leg);
      pos = m.pos;
      rotY = m.rotY;
      isCarrying = true;
      lbl = dropLabel;
    } else if (t < leg * 3) {
      pos = to;
      lbl = dropLabel;
    } else {
      const m = manhattanMove(to, from, (t - leg * 3) / leg);
      pos = m.pos;
      rotY = m.rotY;
      lbl = "Returning for next load";
    }

    ref.current.position.set(pos[0], 0, pos[1]);
    ref.current.rotation.y = rotY;
    setCarrying(isCarrying);
    setLabel(lbl);
  });

  return (
    <group ref={ref}>
      <Asset model={MODELS.forkliftHeavy} targetSize={1.7} />
      {carrying && <Asset model={MODELS.woodenPallets} targetSize={0.9} position={[0, 1.05, 0]} />}
      <InteractiveLabel label={label} />
    </group>
  );
}

/** A worker on a real task loop between two named stops, walking there
 * and back in straight axis-aligned legs. */
function TaskWorker({ a, b, cycle, labelA, labelB, walkLabel = "Walking" }: { a: Vec2; b: Vec2; cycle: number; labelA: string; labelB: string; walkLabel?: string }) {
  const ref = useRef<THREE.Group>(null);
  const [label, setLabel] = useState<string | null>(null);
  const quarter = cycle / 4;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = mod(clock.elapsedTime, cycle);
    let pos: Vec2;
    let rotY = ref.current.rotation.y;
    let lbl: string;
    if (t < quarter) {
      pos = a;
      lbl = labelA;
    } else if (t < quarter * 2) {
      const m = manhattanMove(a, b, (t - quarter) / quarter);
      pos = m.pos;
      rotY = m.rotY;
      lbl = walkLabel;
    } else if (t < quarter * 3) {
      pos = b;
      lbl = labelB;
    } else {
      const m = manhattanMove(b, a, (t - quarter * 3) / quarter);
      pos = m.pos;
      rotY = m.rotY;
      lbl = walkLabel;
    }
    ref.current.position.set(pos[0], 0, pos[1]);
    ref.current.rotation.y = rotY;
    setLabel(lbl);
  });

  return (
    <group ref={ref}>
      <Asset model={MODELS.worker} targetSize={1.8} />
      <InteractiveLabel label={label} height={2.2} hitSize={[1.6, 2.2, 1.6]} />
    </group>
  );
}

/** Boxes riding a screening conveyor, moving along the belt's length
 * (local Z) rather than across it, resting exactly on the belt's own
 * measured top surface rather than a guessed height. */
function ConveyorFlow({ x, z, rotationY }: { x: number; z: number; rotationY: number }) {
  const belt = useAssetSize(MODELS.conveyor, 6);
  const boxes = [0, 0.45];
  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      <Asset model={MODELS.conveyor} targetSize={6} />
      {boxes.map((phase, i) => (
        <ConveyorBox key={i} phase={phase} beltTop={belt.y} span={belt.z / 2 - 0.4} />
      ))}
    </group>
  );
}

function ConveyorBox({ phase, beltTop, span }: { phase: number; beltTop: number; span: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = mod(clock.elapsedTime / 4 + phase, 1);
    ref.current.position.set(0, beltTop, lerp(-span, span, t));
  });
  return (
    <group ref={ref}>
      <Asset model={MODELS.cardboardBox} targetSize={0.5} />
    </group>
  );
}

// Staggered depth so adjacent zone markers don't run into each other's labels
const riskMarkerPos: Record<string, Vec2> = {
  acceptance: [-26, 1.5],
  buildup: [-12, 6],
  breakdown: [2, 1.5],
  shipment: [15, 6],
};

export function WarehouseScene({
  densityPreset = DEFAULT_DENSITY_PRESET,
  debugDensity = false,
}: {
  densityPreset?: DensityPresetName;
  debugDensity?: boolean;
}) {
  const alerts = useSimStore((s) => s.alerts);
  const pulses = useSimStore((s) => s.pulses);

  const pulsesByZone = useMemo(() => {
    const map: Record<string, typeof pulses> = {};
    for (const p of pulses) {
      if (!map[p.zoneId]) map[p.zoneId] = [];
      map[p.zoneId].push(p);
    }
    return map;
  }, [pulses]);

  const mapAlerts = alerts.filter((a) => a.status === "active" && a.showOnMap);

  return (
    <>
      <color attach="background" args={["#e7eaf0"]} />

      <ambientLight intensity={1.0} />
      <hemisphereLight args={["#ffffff", "#c7ccd6", 0.7]} />
      <directionalLight
        position={[30, 45, 20]}
        intensity={1.3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
      />
      <directionalLight position={[-20, 15, -30]} intensity={0.3} color="#c9d6ff" />

      <Suspense fallback={null}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, -0.02, -4]} receiveShadow>
          <planeGeometry args={[120, 75]} />
          <meshStandardMaterial color="#e9ebef" roughness={1} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[rampLane.x, 0.005, rampLane.z]} receiveShadow>
          <planeGeometry args={[rampLane.width, rampLane.depth]} />
          <meshStandardMaterial color={rampLane.color} roughness={0.9} />
        </mesh>
        <Asset model={MODELS.aircraft} targetSize={16} position={[-10, 0, -16]} rotationY={Math.PI / 2} />
        <Asset model={MODELS.aircraftCargo} targetSize={14} position={[22, 0, -16]} rotationY={-Math.PI / 2} />

        {zones.map((z) => (
          <Zone key={z.id} zone={z} pulses={pulsesByZone[z.id] ?? []} />
        ))}

        {/* ---------------- Acceptance ---------------- */}
        <ServiceForklift role="inbound" docks={INBOUND_DOCKS.slice(0, 3)} />
        <ShuttleForklift from={[-29, -3]} to={[-23, -3]} cycle={9} taskLabel="Screening cargo" dropLabel="Moving to staging" />
        <ConveyorFlow x={-26} z={-6} rotationY={Math.PI / 2} />
        <TaskWorker a={[-26, -6.5]} b={[-26, 3]} cycle={14} labelA="Scanning AWB manifest" labelB="Cross-checking manifest" walkLabel="Walking within Acceptance" />

        {/* ---------------- Build Up ---------------- */}
        <ShuttleForklift from={[-17, -6]} to={[-9, -6]} cycle={14} taskLabel="Staging at Build Up" dropLabel="Placing in destination lane" />
        <ShuttleForklift from={[-15, -3]} to={[-15, 4]} cycle={11} taskLabel="Collecting ULD" dropLabel="Positioning ULD" />
        <ConveyorFlow x={-12} z={1} rotationY={Math.PI / 2} />
        <Asset model={MODELS.palletRacking} targetSize={4} position={[-17, 0, -7]} rotationY={0} />
        <Asset model={MODELS.palletRacking} targetSize={4} position={[-7, 0, -7]} rotationY={0} />
        <TaskWorker a={[-20, 5]} b={[-12, 5]} cycle={12} labelA="Labeling ULD" labelB="Checking build-up manifest" />

        {/* ---------------- Break Down ---------------- */}
        <ShuttleForklift from={[-2, -6]} to={[6, -6]} cycle={13} taskLabel="Pulling from Breakdown input" dropLabel="Delivering to sort lane" />
        <ShuttleForklift from={[0, 4]} to={[0, -3]} cycle={10} taskLabel="Re-checking mis-sort" dropLabel="Returning to correct lane" />
        <ConveyorFlow x={2} z={-6} rotationY={Math.PI / 2} />
        <TaskWorker a={[2, -6.5]} b={[2, 6.5]} cycle={13} labelA="Verifying sort accuracy" labelB="Auditing destination tags" walkLabel="Walking through Breakdown" />

        {/* ---------------- Trucking IB & OB / Shipment ---------------- */}
        <ServiceForklift role="outbound" docks={OUTBOUND_DOCKS.slice(0, 3)} />
        <ShuttleForklift from={[12, 4]} to={[18, 4]} cycle={9} taskLabel="Staging outbound ULDs" dropLabel="Positioning near dock" />
        <ConveyorFlow x={15} z={1} rotationY={Math.PI / 2} />
        <Asset model={MODELS.palletRacking} targetSize={4} position={[19, 0, -6]} rotationY={Math.PI / 2} />
        <TaskWorker a={[9, 5]} b={[9, -5]} cycle={10} labelA="Documenting outbound load" labelB="Inspecting truck seal" />

        {/* ---------------- Breezeway ---------------- */}
        <TaskWorker a={[25, -6]} b={[30, -6]} cycle={11} labelA="Handling specialty cargo" labelB="Logging chain-of-custody" walkLabel="Moving within Breezeway" />

        {/* ---------------- Cooler ---------------- */}
        <Asset model={MODELS.palletRacking} targetSize={4} position={[26, 0, 6.5]} rotationY={Math.PI / 2} />

        {/* ---------------- DASH ---------------- */}
        <TaskWorker a={[36, -6]} b={[40, -3]} cycle={9} labelA="Sorting DASH parcels" labelB="Preparing courier run" walkLabel="Moving within DASH" />

        {/* ---------------- Stores ---------------- */}
        <Asset model={MODELS.palletRacking} targetSize={7} position={[35, 0, 4]} rotationY={0} />
        <Asset model={MODELS.palletRacking} targetSize={7} position={[41, 0, 6]} rotationY={0} />
        <Asset model={MODELS.palletRacking} targetSize={4} position={[35, 0, 7.5]} rotationY={Math.PI / 2} />

        {/* ---------------- Operational density: work-cell cargo, static staff & equipment ---------------- */}
        <OperationalDensityLayer preset={densityPreset} debug={debugDensity} />

        {INBOUND_DOCKS.map((x, i) => (
          <DockTruck key={`in${i}`} x={x} dockIndex={i} role="inbound" />
        ))}
        {OUTBOUND_DOCKS.map((x, i) => (
          <DockTruck key={`out${i}`} x={x} dockIndex={i} role="outbound" />
        ))}

        {mapAlerts.map((a) => {
          const p = riskMarkerPos[a.zoneId];
          if (!p) return null;
          return <RiskMarker key={a.id} alert={a} x={p[0]} z={p[1]} />;
        })}

        <ContactShadows position={[6, 0, 0]} opacity={0.35} scale={130} blur={2} far={20} frames={1} />
      </Suspense>

      <OrbitControls
        makeDefault
        target={[6, 0, -2]}
        minDistance={35}
        maxDistance={160}
        maxPolarAngle={Math.PI / 2.15}
        enableDamping
      />
    </>
  );
}
