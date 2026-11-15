import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { forwardRef, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export const MINT = "#8fe3ce";
export const DEEP_MINT = "#39bfa9";
export const TEAL = "#116f68";

export function SculpturalPath({
  points,
  color = TEAL,
  radius = 0.09,
  opacity = 1,
}: {
  points: THREE.Vector3[];
  color?: string;
  radius?: number;
  opacity?: number;
}) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points), [points]);
  const mobile = window.innerWidth < 700;
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curve, mobile ? 48 : 96, radius, mobile ? 8 : 12, false]} />
      <meshPhysicalMaterial
        color={color}
        metalness={0.82}
        roughness={0.24}
        clearcoat={0.4}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
}

function CoinReeds() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const transform = new THREE.Object3D();
    for (let index = 0; index < 48; index += 1) {
      const angle = (index / 48) * Math.PI * 2;
      transform.position.set(Math.cos(angle), 0, Math.sin(angle));
      transform.rotation.set(0, -angle, 0);
      transform.updateMatrix();
      mesh.current.setMatrixAt(index, transform.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 48]}>
      <boxGeometry args={[0.03, 0.2, 0.055]} />
      <meshPhysicalMaterial color="#249a87" metalness={0.96} roughness={0.3} />
    </instancedMesh>
  );
}

export const WorldCoin = forwardRef<THREE.Group, { scale?: number; ambient?: boolean }>(
  function WorldCoin({ scale = 1, ambient = true }, forwardedRef) {
    const local = useRef<THREE.Group>(null);
    const mark = useTexture("/fintellec-mark.png");
    const reducedMotion = useMemo(
      () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      [],
    );
    const detail = window.innerWidth < 700 ? 48 : 72;

    useFrame(({ clock }) => {
      if (!local.current || !ambient || reducedMotion) return;
      local.current.rotation.z = Math.sin(clock.elapsedTime * 0.48) * 0.04;
    });

    return (
      <group ref={forwardedRef} scale={scale}>
        <group ref={local} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[1, 1, 0.2, detail]} />
            <meshPhysicalMaterial
              attach="material-0"
              color={DEEP_MINT}
              metalness={0.94}
              roughness={0.25}
              clearcoat={0.42}
            />
            <meshPhysicalMaterial
              attach="material-1"
              color={MINT}
              metalness={0.9}
              roughness={0.22}
              clearcoat={0.5}
              bumpMap={mark}
              bumpScale={0.11}
            />
            <meshPhysicalMaterial
              attach="material-2"
              color="#59c8b1"
              metalness={0.92}
              roughness={0.25}
              bumpMap={mark}
              bumpScale={0.08}
            />
          </mesh>
          <CoinReeds />
          {[-0.103, 0.103].map((edge) => (
            <mesh key={edge} position={[0, edge, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.95, 0.042, 10, detail]} />
              <meshPhysicalMaterial color="#a9eddd" metalness={1} roughness={0.18} />
            </mesh>
          ))}
        </group>
      </group>
    );
  },
);

export function useWorldSectionProgress(id: string) {
  const progress = useRef(0);
  useFrame(() => {
    const section = document.getElementById(id);
    if (!section) return;
    const rect = section.getBoundingClientRect();
    progress.current = THREE.MathUtils.clamp(
      (window.innerHeight * 0.72 - rect.top) / (rect.height + window.innerHeight * 0.35),
      0,
      1,
    );
  });
  return progress;
}
