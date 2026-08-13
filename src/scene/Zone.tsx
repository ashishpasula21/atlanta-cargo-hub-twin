import { useMemo } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import type { ZoneConfig } from "./zones";
import type { Pulse } from "../store/simStore";
import { ZonePulse } from "./ZonePulse";

export function Zone({ zone, pulses }: { zone: ZoneConfig; pulses: Pulse[] }) {
  const edges = useMemo(
    () => new THREE.EdgesGeometry(new THREE.PlaneGeometry(zone.width, zone.depth)),
    [zone.width, zone.depth],
  );

  return (
    <group position={[zone.x, 0, zone.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[zone.width, zone.depth]} />
        <meshStandardMaterial color={zone.color} roughness={0.95} />
      </mesh>
      <lineSegments rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} geometry={edges}>
        <lineBasicMaterial color="#8b93a6" transparent opacity={0.6} />
      </lineSegments>

      {pulses.map((p) => (
        <ZonePulse key={p.id} pulse={p} width={zone.width} depth={zone.depth} />
      ))}

      <Html position={[0, 0, -zone.depth / 2 + 0.6]} center occlude={false} zIndexRange={[10, 0]}>
        <div className="zone-header">
          <div className="zone-label-title">{zone.label}</div>
          {zone.sublabel && zone.width >= 10 && <div className="zone-label-sub">{zone.sublabel}</div>}
        </div>
      </Html>
    </group>
  );
}
