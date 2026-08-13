import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF, useAnimations } from "@react-three/drei";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";

export const MODELS = {
  aircraft: "/models/aircraft_narrowbody.glb",
  aircraftCargo: "/models/aircraft_cargo.glb",
  forklift: "/models/forklift_alt.glb",
  forkliftHeavy: "/models/forklift.glb",
  truck: "/models/semi_truck.glb",
  palletRacking: "/models/pallet_racking.glb",
  woodenPallets: "/models/wooden_pallets.glb",
  cardboardBox: "/models/cardboard_box.glb",
  worker: "/models/worker.glb",
  conveyor: "/models/conveyor.glb",
} as const;

Object.values(MODELS).forEach((path) => useGLTF.preload(path));

/** Returns the real normalized footprint (width/x, height/y, depth/z) an
 * Asset will occupy at a given targetSize, computed from the model's own
 * bounding box rather than guessed — use this to place child objects on
 * top of / against another Asset (e.g. a box resting on a conveyor's
 * actual belt height instead of a hardcoded y). */
export function useAssetSize(model: (typeof MODELS)[keyof typeof MODELS], targetSize: number) {
  const gltf = useGLTF(model);
  return useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetSize / maxDim;
    return { x: size.x * scale, y: size.y * scale, z: size.z * scale };
  }, [gltf, targetSize]);
}

interface AssetProps {
  model: (typeof MODELS)[keyof typeof MODELS];
  targetSize: number;
  position?: [number, number, number];
  rotationY?: number;
}

/** Loads a glTF, uniformly scales it to `targetSize` on its longest axis,
 * and re-centers it on X/Z with its base resting on y=0. Keeps every
 * downloaded asset visually consistent regardless of native model scale.
 * Uses SkeletonUtils.clone (not Object3D.clone) so skinned/rigged meshes
 * keep a correctly bound, independent skeleton per instance — a plain
 * clone leaves bone bindings pointing at the shared source skeleton,
 * which is what produces a frozen bind-pose ("T-pose") on rigged models. */
export function Asset({ model, targetSize, position = [0, 0, 0], rotationY = 0 }: AssetProps) {
  const gltf = useGLTF(model);
  const group = useRef<THREE.Group>(null);

  const prepared = useMemo(() => {
    const scene = cloneSkeleton(gltf.scene) as THREE.Group;
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetSize / maxDim;
    scene.scale.setScalar(scale);

    const box2 = new THREE.Box3().setFromObject(scene);
    scene.position.x -= (box2.min.x + box2.max.x) / 2;
    scene.position.z -= (box2.min.z + box2.max.z) / 2;
    scene.position.y -= box2.min.y;

    return scene;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, targetSize]);

  const { actions, names } = useAnimations(gltf.animations, prepared);

  useEffect(() => {
    if (names.length === 0) return;
    const action = actions[names[0]];
    action?.reset().fadeIn(0.2).play();
    return () => {
      action?.fadeOut(0.2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join(","), prepared]);

  return (
    <group ref={group} position={position} rotation={[0, rotationY, 0]}>
      <primitive object={prepared} />
    </group>
  );
}
