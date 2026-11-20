import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFinancialWorld } from "../WorldState";
import { DEEP_MINT, MINT, SculpturalPath } from "../WorldObjects";

const destinations = [
  new THREE.Vector3(-3.3, -1.25, 0),
  new THREE.Vector3(0, -1.25, 0.1),
  new THREE.Vector3(3.3, -1.25, 0),
];

function GoalDestination({ position, level }: { position: THREE.Vector3; level: number }) {
  return (
    <group position={position}>
      <mesh receiveShadow>
        <cylinderGeometry args={[1.05, 1.18, 0.2, 48]} />
        <meshPhysicalMaterial
          color="#d8f7ef"
          metalness={0.12}
          roughness={0.12}
          transmission={0.58}
          transparent
          opacity={0.72}
          thickness={0.8}
        />
      </mesh>
      <mesh position={[0, Math.max(0.12, level * 0.012), 0]}>
        <cylinderGeometry args={[0.78, 0.78, Math.max(0.12, level * 0.024), 48]} />
        <meshPhysicalMaterial color={MINT} metalness={0.86} roughness={0.24} clearcoat={0.38} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.91, 0.025, 10, 64]} />
        <meshPhysicalMaterial color="#8a9f99" metalness={0.75} roughness={0.26} />
      </mesh>
    </group>
  );
}

export function StudentAllocationScene() {
  const { allocations } = useFinancialWorld();
  const coins = useRef<THREE.InstancedMesh>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const current = useMemo(
    () => Array.from({ length: 24 }, () => new THREE.Vector3(0, -0.2, 0)),
    [],
  );

  useFrame(({ clock }, delta) => {
    if (!coins.current) return;
    const transform = new THREE.Object3D();
    const savingsCount = Math.round((allocations.savings / 100) * 24);
    const travelCount = Math.round((allocations.travel / 100) * 24);

    for (let index = 0; index < 24; index += 1) {
      const destinationIndex =
        index < savingsCount ? 0 : index < savingsCount + travelCount ? 1 : 2;
      const destination = destinations[destinationIndex];
      const localIndex =
        destinationIndex === 0
          ? index
          : destinationIndex === 1
            ? index - savingsCount
            : index - savingsCount - travelCount;
      const column = (localIndex % 4) - 1.5;
      const row = Math.floor(localIndex / 4);
      const target = new THREE.Vector3(
        destination.x + column * 0.34,
        -0.98 + row * 0.13,
        destination.z + ((localIndex % 2) - 0.5) * 0.3,
      );
      if (reducedMotion) current[index].copy(target);
      else current[index].lerp(target, 1 - Math.exp(-delta * 5.5));
      transform.position.copy(current[index]);
      transform.rotation.set(0, (reducedMotion ? 0 : clock.elapsedTime * 0.12) + index * 0.21, 0);
      transform.updateMatrix();
      coins.current.setMatrixAt(index, transform.matrix);
    }
    coins.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[28, 0, 0]}>
      <SculpturalPath
        points={[
          new THREE.Vector3(-9.2, 0.2, 0.18),
          new THREE.Vector3(-7.3, 0.1, 0.12),
          new THREE.Vector3(-5.3, -0.45, 0.08),
          new THREE.Vector3(-3.3, -1.05, 0),
        ]}
        color={DEEP_MINT}
        radius={0.07}
      />
      <SculpturalPath
        points={[
          new THREE.Vector3(-3.3, -1.05, 0),
          new THREE.Vector3(-1.6, 0, 0.2),
          new THREE.Vector3(0, -1.05, 0.1),
        ]}
        color={DEEP_MINT}
        radius={0.052}
      />
      <SculpturalPath
        points={[
          new THREE.Vector3(0, -1.05, 0.1),
          new THREE.Vector3(1.65, 0, 0.15),
          new THREE.Vector3(3.3, -1.05, 0),
        ]}
        color={DEEP_MINT}
        radius={0.052}
      />

      <GoalDestination position={destinations[0]} level={allocations.savings} />
      <GoalDestination position={destinations[1]} level={allocations.travel} />
      <GoalDestination position={destinations[2]} level={allocations.emergency} />

      <instancedMesh ref={coins} args={[undefined, undefined, 24]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.055, 28]} />
        <meshPhysicalMaterial color={MINT} metalness={0.9} roughness={0.23} clearcoat={0.45} />
      </instancedMesh>
    </group>
  );
}
