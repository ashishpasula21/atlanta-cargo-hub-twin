import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Pulse } from "../store/simStore";

export function ZonePulse({ pulse, width, depth }: { pulse: Pulse; width: number; depth: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const maxDim = Math.max(width, depth);

  useFrame(() => {
    if (!ref.current) return;
    const age = (Date.now() - pulse.createdAt) / 2200; // 0 -> 1
    const t = Math.min(age, 1);
    const scale = 0.3 + t * 1.4;
    ref.current.scale.set(scale, scale, scale);
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.55 * (1 - t);
  });

  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
      <ringGeometry args={[maxDim * 0.32, maxDim * 0.36, 48]} />
      <meshBasicMaterial color={pulse.color} transparent opacity={0.55} side={THREE.DoubleSide} />
    </mesh>
  );
}
