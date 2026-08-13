import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import type { AlertItem } from "../store/simStore";

const levelColor: Record<string, string> = {
  high: "#dc2626",
  "at-risk": "#d97706",
  equipment: "#d97706",
};

export function RiskMarker({ alert, x, z }: { alert: AlertItem; x: number; z: number }) {
  const dotRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const [open, setOpen] = useState(false);
  const color = levelColor[alert.level];

  useFrame(({ clock }) => {
    const pulse = 1 + Math.sin(clock.elapsedTime * 3) * 0.25;
    if (ringRef.current) ringRef.current.scale.set(pulse, pulse, pulse);
    if (dotRef.current) {
      const mat = dotRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.75 + Math.sin(clock.elapsedTime * 3) * 0.2;
    }
  });

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={dotRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.06, 0]}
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
        <circleGeometry args={[0.7, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[1.1, 1.35, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>

      {open && (
        <Html position={[0, 0, 0]} center occlude={false} zIndexRange={[30, 0]}>
          <div className="risk-marker-label" style={{ borderColor: color }}>
            <span className="risk-marker-dot" style={{ background: color }} />
            {alert.description}
          </div>
        </Html>
      )}
    </group>
  );
}
