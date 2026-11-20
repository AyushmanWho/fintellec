import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFinancialWorld } from "../WorldState";
import { DEEP_MINT, MINT, SculpturalPath, TEAL, WorldCoin } from "../WorldObjects";

function runwayPoints(months: number) {
  const end = -4.8 + (Math.min(12, months) / 12) * 9.6;
  const count = Math.max(2, Math.ceil(months) + 1);
  return Array.from({ length: count }, (_, index) => {
    const x = THREE.MathUtils.lerp(-4.8, end, index / (count - 1));
    return new THREE.Vector3(x, Math.sin((x + 4.8) * 0.72) * 0.28 - 0.25, 0.12);
  });
}

function RunwayMarkers({ runway }: { runway: number }) {
  const markers = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!markers.current) return;
    const transform = new THREE.Object3D();
    const active = new THREE.Color(MINT);
    const inactive = new THREE.Color("#aab4b0");
    for (let month = 0; month < 13; month += 1) {
      const x = -4.8 + (month / 12) * 9.6;
      transform.position.set(x, -1.42, 0);
      transform.updateMatrix();
      markers.current.setMatrixAt(month, transform.matrix);
      markers.current.setColorAt(month, month <= runway ? active : inactive);
    }
    markers.current.instanceMatrix.needsUpdate = true;
    if (markers.current.instanceColor) markers.current.instanceColor.needsUpdate = true;
  }, [runway]);

  return (
    <instancedMesh ref={markers} args={[undefined, undefined, 13]}>
      <cylinderGeometry args={[0.1, 0.1, 0.12, 24]} />
      <meshPhysicalMaterial vertexColors metalness={0.82} roughness={0.24} />
    </instancedMesh>
  );
}

export function BusinessRunwayScene() {
  const { business, businessProjection, contractDuration } = useFinancialWorld();
  const activeRunway = useMemo(() => runwayPoints(business.runway), [business.runway]);
  const fullRunway = useMemo(() => runwayPoints(12), []);
  const commitmentX = -4.8 + (Math.min(12, contractDuration) / 12) * 9.6;
  const runwayColor = business.risk === "high" ? "#b65a45" : DEEP_MINT;
  const cashFlowPoints = useMemo(() => {
    const min = Math.min(...businessProjection, 0);
    const max = Math.max(...businessProjection, 1);
    return businessProjection.map(
      (value, month) =>
        new THREE.Vector3(
          -4.8 + (month / 12) * 9.6,
          0.25 + ((value - min) / Math.max(1, max - min)) * 1.65,
          -0.35,
        ),
    );
  }, [businessProjection]);
  const dangerStart =
    business.reserveBreachMonth === null ? null : -4.8 + (business.reserveBreachMonth / 12) * 9.6;

  return (
    <group position={[42, 0, 0]}>
      <SculpturalPath
        points={[
          new THREE.Vector3(-10.7, -1.05, 0),
          new THREE.Vector3(-8.5, -0.8, 0.05),
          new THREE.Vector3(-6.4, -0.25, 0.1),
          fullRunway[0],
        ]}
        color={DEEP_MINT}
        radius={0.058}
      />
      <SculpturalPath points={fullRunway} color="#99a5a1" radius={0.075} opacity={0.55} />
      <SculpturalPath points={activeRunway} color={runwayColor} radius={0.15} />
      <SculpturalPath points={cashFlowPoints} color="#b8c4c0" radius={0.035} opacity={0.82} />
      {dangerStart !== null && (
        <mesh position={[(dangerStart + 4.8) / 2, -0.7, -0.45]}>
          <planeGeometry args={[4.8 - dangerStart, 1.35]} />
          <meshBasicMaterial color="#b65a45" transparent opacity={0.14} side={THREE.DoubleSide} />
        </mesh>
      )}
      <SculpturalPath
        points={[
          new THREE.Vector3(-4.9, -1.42, 0),
          new THREE.Vector3(0, -1.42, 0),
          new THREE.Vector3(4.9, -1.42, 0),
        ]}
        color={TEAL}
        radius={0.025}
      />
      <RunwayMarkers runway={business.runway} />

      <group position={[commitmentX, -0.05, 0.1]}>
        <mesh position={[0, -0.62, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 1.45, 12]} />
          <meshBasicMaterial color={TEAL} transparent opacity={0.48} />
        </mesh>
        <WorldCoin scale={0.32} />
      </group>

      <mesh position={[4.9, -0.25, 0]} castShadow>
        <sphereGeometry args={[0.22, 28, 28]} />
        <meshPhysicalMaterial
          color={runwayColor}
          metalness={0.88}
          roughness={0.2}
          clearcoat={0.5}
        />
      </mesh>
    </group>
  );
}
