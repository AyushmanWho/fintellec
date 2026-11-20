import { useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  DEEP_MINT,
  SculpturalPath,
  TEAL,
  useWorldSectionProgress,
  WorldCoin,
} from "../WorldObjects";
import { useFinancialWorld } from "../WorldState";

export function DecisionPathScene() {
  const coin = useRef<THREE.Group>(null);
  const { decisionPath } = useFinancialWorld();
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const progress = useWorldSectionProgress("decision-world");
  const origin = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.8, -1.15, 0),
        new THREE.Vector3(-2.8, -0.8, 0.1),
        new THREE.Vector3(-1.2, 0, 0),
        new THREE.Vector3(0.1, 0.25, 0),
      ]),
    [],
  );
  const pathA = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 0.25, 0),
        new THREE.Vector3(1.6, 0.7, 0.2),
        new THREE.Vector3(3.2, 1.45, 0),
        new THREE.Vector3(5.2, 1.6, -0.25),
      ]),
    [],
  );
  const pathB = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 0.25, 0),
        new THREE.Vector3(1.5, -0.2, 0.1),
        new THREE.Vector3(3.2, -1.35, 0),
        new THREE.Vector3(5.2, -1.55, 0.2),
      ]),
    [],
  );

  useFrame((_, delta) => {
    if (!coin.current) return;
    const p = progress.current;
    const point =
      p < 0.48
        ? origin.getPointAt(THREE.MathUtils.clamp(p / 0.48, 0, 1))
        : (decisionPath === "act" ? pathA : pathB).getPointAt(
            THREE.MathUtils.clamp((p - 0.48) / 0.52, 0, 1),
          );
    if (reducedMotion) {
      coin.current.position.copy(point);
    } else {
      coin.current.position.lerp(point, 1 - Math.exp(-delta * 8));
      coin.current.rotation.y += delta * 0.42;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <SculpturalPath points={origin.points} color={TEAL} radius={0.105} />
      <SculpturalPath points={pathA.points} color={DEEP_MINT} radius={0.105} />
      <SculpturalPath points={pathB.points} color={TEAL} radius={0.105} />
      <WorldCoin ref={coin} scale={0.52} />
      <ContactShadows
        position={[0, -2.2, 0]}
        opacity={0.22}
        scale={13}
        blur={3}
        far={5}
        color="#174f47"
      />
    </group>
  );
}
