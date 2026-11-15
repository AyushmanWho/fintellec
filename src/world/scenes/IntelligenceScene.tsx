import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFinancialWorld } from "../WorldState";
import { DEEP_MINT, MINT, SculpturalPath, TEAL } from "../WorldObjects";

function TimelineMarkers() {
  const markers = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!markers.current) return;
    const transform = new THREE.Object3D();
    for (let month = 0; month < 13; month += 1) {
      transform.position.set(-4.8 + (month / 12) * 9.6, -1.85, 0);
      transform.updateMatrix();
      markers.current.setMatrixAt(month, transform.matrix);
    }
    markers.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={markers} args={[undefined, undefined, 13]}>
      <cylinderGeometry args={[0.055, 0.055, 0.24, 16]} />
      <meshPhysicalMaterial color="#aeb9b5" metalness={0.85} roughness={0.28} />
    </instancedMesh>
  );
}

export function IntelligenceScene() {
  const { baselineProjection, studentProjection, selectedMonth, projectionRange, safetyBuffer } =
    useFinancialWorld();
  const indicator = useRef<THREE.Group>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const { baselinePoints, simulatedPoints, safetyY } = useMemo(() => {
    const values = [...baselineProjection, ...studentProjection];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const mapPoints = (series: number[], depth: number) =>
      series
        .slice(0, projectionRange + 1)
        .map(
          (value, index) =>
            new THREE.Vector3(
              -4.8 + (index / projectionRange) * 9.6,
              -0.85 + ((value - min) / Math.max(1, max - min)) * 2.8,
              depth,
            ),
        );
    return {
      baselinePoints: mapPoints(baselineProjection, -0.12),
      simulatedPoints: mapPoints(studentProjection, 0.18),
      safetyY: -0.85 + ((safetyBuffer - min) / Math.max(1, max - min)) * 2.8,
    };
  }, [baselineProjection, projectionRange, safetyBuffer, studentProjection]);

  useFrame((_, delta) => {
    if (!indicator.current) return;
    const x = -4.8 + (Math.min(selectedMonth, projectionRange) / projectionRange) * 9.6;
    indicator.current.position.x = reducedMotion
      ? x
      : THREE.MathUtils.damp(indicator.current.position.x, x, 7, delta);
  });

  return (
    <group position={[14, 0, 0]}>
      <SculpturalPath
        points={[
          new THREE.Vector3(-8.8, -1.55, 0.2),
          new THREE.Vector3(-7.1, -1.3, 0.16),
          new THREE.Vector3(-5.8, -0.9, 0.1),
          simulatedPoints[0],
        ]}
        color={TEAL}
        radius={0.085}
      />
      <SculpturalPath points={baselinePoints} color="#8e9b97" radius={0.055} opacity={0.72} />
      <SculpturalPath points={simulatedPoints} color={DEEP_MINT} radius={0.095} />
      <SculpturalPath
        points={[
          new THREE.Vector3(-4.8, safetyY, -0.22),
          new THREE.Vector3(0, safetyY, -0.22),
          new THREE.Vector3(4.8, safetyY, -0.22),
        ]}
        color="#b56b54"
        radius={0.018}
        opacity={0.72}
      />
      <SculpturalPath
        points={[
          new THREE.Vector3(-4.9, -1.85, 0),
          new THREE.Vector3(0, -1.85, 0),
          new THREE.Vector3(4.9, -1.85, 0),
        ]}
        color="#9ba6a2"
        radius={0.025}
      />
      <TimelineMarkers />

      <group ref={indicator} position={[-4.8, 0, 0.2]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 3.1, 12]} />
          <meshBasicMaterial color={TEAL} transparent opacity={0.48} />
        </mesh>
        <mesh position={[0, 1.32, 0]}>
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshPhysicalMaterial
            color={MINT}
            metalness={0.82}
            roughness={0.2}
            emissive={TEAL}
            emissiveIntensity={0.08}
          />
        </mesh>
      </group>
    </group>
  );
}
