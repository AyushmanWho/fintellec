import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment } from "@react-three/drei";
import { memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import reliefContours from "./fintellec-relief.json";

const reliefGeometry = new THREE.ExtrudeGeometry(
  reliefContours.map(({ outline, holes }) => {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    holes.forEach((hole) =>
      shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y)))),
    );
    return shape;
  }),
  { depth: 0.024, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 },
);

type Vector3Tuple = [number, number, number];

type CoinProps = {
  position: Vector3Tuple;
  rotation?: Vector3Tuple;
  scale?: number;
  index: number;
  compact?: boolean;
  detach?: Vector3Tuple;
  active: boolean;
  skipAssembly: boolean;
};

const COIN_DETAIL = typeof window !== "undefined" && window.innerWidth < 700 ? 64 : 96;

const sharedCoinBodyGeometry = new THREE.CylinderGeometry(1, 1, 0.19, COIN_DETAIL, 1, false);
const sharedCoinRidgeGeometry = new THREE.BoxGeometry(0.027, 0.185, 0.052);
const sharedCoinOuterRimGeometry = new THREE.TorusGeometry(0.947, 0.045, 12, COIN_DETAIL);
const sharedCoinInnerRingGeometry = new THREE.TorusGeometry(0.74, 0.016, 8, COIN_DETAIL);

const sharedCoinBodyMaterials = [
  new THREE.MeshPhysicalMaterial({
    color: "#32ab97",
    metalness: 0.78,
    roughness: 0.36,
    clearcoat: 0.24,
    clearcoatRoughness: 0.38,
  }),
  new THREE.MeshPhysicalMaterial({
    color: "#4ebfa8",
    metalness: 0.74,
    roughness: 0.38,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
  }),
  new THREE.MeshPhysicalMaterial({
    color: "#43b49d",
    metalness: 0.76,
    roughness: 0.38,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
  }),
];

const sharedCoinRidgeMaterial = new THREE.MeshPhysicalMaterial({
  color: "#299683",
  metalness: 0.84,
  roughness: 0.34,
  clearcoat: 0.28,
});

const sharedCoinReliefMaterial = new THREE.MeshPhysicalMaterial({
  color: "#3c9e8a",
  metalness: 0.78,
  roughness: 0.38,
  clearcoat: 0.22,
});

const sharedCoinTopRimMaterial = new THREE.MeshPhysicalMaterial({
  color: "#7dd4c0",
  metalness: 0.88,
  roughness: 0.26,
  clearcoat: 0.35,
});

const sharedCoinBottomRimMaterial = new THREE.MeshPhysicalMaterial({
  color: "#38a994",
  metalness: 0.88,
  roughness: 0.26,
  clearcoat: 0.35,
});

const sharedCoinInnerRingMaterial = new THREE.MeshPhysicalMaterial({
  color: "#8de0cc",
  metalness: 0.86,
  roughness: 0.28,
});

const sharedRidgeMatrices = Array.from({ length: 56 }, (_, index) => {
  const transform = new THREE.Object3D();
  const angle = (index / 56) * Math.PI * 2;
  transform.position.set(Math.cos(angle) * 1.002, 0, Math.sin(angle) * 1.002);
  transform.rotation.set(0, -angle, 0);
  transform.updateMatrix();
  return transform.matrix.clone();
});

function ReededEdge() {
  const ridges = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!ridges.current) return;
    for (let index = 0; index < sharedRidgeMatrices.length; index += 1) {
      ridges.current.setMatrixAt(index, sharedRidgeMatrices[index]);
    }
    ridges.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh
      ref={ridges}
      args={[sharedCoinRidgeGeometry, sharedCoinRidgeMaterial, 56]}
      dispose={null}
      castShadow
    />
  );
}

function Coin({
  position,
  rotation = [Math.PI / 2, 0, 0],
  scale = 1,
  index,
  compact = false,
  detach,
  active,
  skipAssembly,
}: CoinProps) {
  const group = useRef<THREE.Group>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const startPosition = useMemo<Vector3Tuple>(
    () => [position[0] * 0.72, -4.7 - index * 0.1, position[2] - 3.6],
    [index, position],
  );
  const startsComplete = reducedMotion || skipAssembly;
  const currentPosition = useMemo(
    () => new THREE.Vector3(...(startsComplete ? position : startPosition)),
    [position, startPosition, startsComplete],
  );
  const currentScale = useRef(startsComplete ? scale : scale * 0.28);
  const activationTime = useRef<number | null>(startsComplete ? 0 : null);

  useFrame((state, delta) => {
    if (!group.current) return;

    const elapsed = state.clock.elapsedTime;
    if (active && activationTime.current === null) activationTime.current = elapsed;
    const assemblyElapsed = activationTime.current === null ? 0 : elapsed - activationTime.current;
    const assembly = startsComplete
      ? 1
      : THREE.MathUtils.smoothstep(assemblyElapsed, 0.08 + index * 0.045, 0.76 + index * 0.045);
    const pageProgress =
      compact || reducedMotion
        ? 0
        : THREE.MathUtils.clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 1.25);
    const detachProgress = detach ? THREE.MathUtils.smoothstep(pageProgress, 0.42, 1.02) : 0;
    const ambient = reducedMotion ? 0 : 1;
    const t = elapsed + index * 0.47;

    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(startPosition[0], position[0], assembly),
      THREE.MathUtils.lerp(startPosition[1], position[1], assembly),
      THREE.MathUtils.lerp(startPosition[2], position[2], assembly),
    );

    if (detach) {
      target.x += detach[0] * detachProgress;
      target.y += detach[1] * detachProgress;
      target.z += detach[2] * detachProgress;
    }

    target.y += Math.sin(t * 0.58) * 0.045 * ambient * (1 - detachProgress);
    currentPosition.lerp(target, 1 - Math.exp(-delta * 8));
    group.current.position.copy(currentPosition);

    currentScale.current = THREE.MathUtils.damp(currentScale.current, scale, 7, delta);
    group.current.scale.setScalar(currentScale.current);

    group.current.rotation.x = THREE.MathUtils.damp(
      group.current.rotation.x,
      rotation[0] + detachProgress * (index % 2 ? 0.7 : -0.55),
      5,
      delta,
    );
    group.current.rotation.y =
      rotation[1] + Math.sin(t * 0.24) * 0.035 * ambient + detachProgress * 0.85;
    group.current.rotation.z =
      rotation[2] +
      Math.sin(t * 0.31) * 0.035 * ambient +
      detachProgress * (index % 2 ? 0.4 : -0.4);
  });

  return (
    <group
      ref={group}
      position={startsComplete ? position : startPosition}
      rotation={rotation}
      scale={startsComplete ? scale : scale * 0.28}
    >
      <CoinArtwork />
    </group>
  );
}

// The approved manufactured coin, shared by the arch and the persistent protagonist.
// Orientation and movement belong to its parent; the artwork never remounts on scroll.
export const CoinArtwork = memo(function CoinArtwork() {
  return (
    <group>
      <mesh
        geometry={sharedCoinBodyGeometry}
        material={sharedCoinBodyMaterials}
        dispose={null}
        castShadow
        receiveShadow
      />

      <ReededEdge />
      {[-1, 1].map((face) => (
        <mesh
          key={`relief-${face}`}
          geometry={reliefGeometry}
          material={sharedCoinReliefMaterial}
          dispose={null}
          position={[0, face * 0.1, 0]}
          rotation={[(-face * Math.PI) / 2, 0, 0]}
        />
      ))}

      {[-0.098, 0.098].map((edge) => (
        <mesh
          key={edge}
          geometry={sharedCoinOuterRimGeometry}
          material={edge > 0 ? sharedCoinTopRimMaterial : sharedCoinBottomRimMaterial}
          dispose={null}
          position={[0, edge, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      ))}

      <mesh
        geometry={sharedCoinInnerRingGeometry}
        material={sharedCoinInnerRingMaterial}
        dispose={null}
        position={[0, 0.101, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />
    </group>
  );
});

export const arcCoins: Omit<CoinProps, "index" | "compact" | "active" | "skipAssembly">[] = [
  { position: [-6.5, -1.45, -1.4], rotation: [1.25, 0.4, -0.2], scale: 1.05 },
  { position: [-5.35, -1.05, -0.9], rotation: [1.36, 0.1, -0.32], scale: 1.06 },
  {
    position: [-4.15, -0.56, -0.3],
    rotation: [1.42, -0.12, -0.43],
    scale: 1.1,
  },
  { position: [-2.95, 0.18, 0.3], rotation: [1.5, 0.18, -0.5], scale: 1.14 },
  { position: [-1.55, 0.78, 0.85], rotation: [1.52, -0.12, -0.28], scale: 1.18 },
  {
    position: [0, 1.07, 1.25],
    rotation: [1.58, 0.1, -0.06],
    scale: 1.2,
    detach: [0, -3.2, 2.1],
  },
  { position: [1.52, 0.8, 0.7], rotation: [1.48, 0.28, 0.22], scale: 1.16 },
  { position: [2.88, 0.2, 0.2], rotation: [1.42, -0.2, 0.43], scale: 1.13 },
  {
    position: [4.08, -0.5, -0.25],
    rotation: [1.37, 0.1, 0.55],
    scale: 1.09,
  },
  { position: [5.2, -1.02, -0.8], rotation: [1.3, 0.28, 0.43], scale: 1.04 },
  { position: [6.3, -1.38, -1.3], rotation: [1.24, -0.18, 0.32], scale: 1 },
];

function CoinArc({
  compact,
  active,
  skipAssembly,
}: {
  compact: boolean;
  active: boolean;
  skipAssembly: boolean;
}) {
  const rig = useRef<THREE.Group>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useFrame((state) => {
    if (!rig.current || reducedMotion) return;
    rig.current.rotation.y =
      Math.sin(state.clock.elapsedTime * 0.15) * 0.022 + state.pointer.x * 0.024;
    rig.current.rotation.x = state.pointer.y * -0.012;
    rig.current.position.x =
      Math.sin(state.clock.elapsedTime * 0.1) * 0.035 + state.pointer.x * 0.065;
  });

  return (
    <group ref={rig} position={[0, -0.3, 0]}>
      {arcCoins.map((coin, index) => (
        <Coin
          key={index}
          {...coin}
          index={index}
          compact={compact}
          active={active}
          skipAssembly={skipAssembly}
        />
      ))}
    </group>
  );
}

function MintLightSweep() {
  const light = useRef<THREE.PointLight>(null);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame(({ clock }) => {
    if (!light.current || reducedMotion) return;
    const cycle = (clock.elapsedTime % 5.5) / 5.5;
    light.current.position.x = THREE.MathUtils.lerp(-8, 8, cycle);
    light.current.intensity = cycle > 0.08 && cycle < 0.92 ? 32 : 0;
  });
  return <pointLight ref={light} position={[-8, 2, 5]} color="#baffed" intensity={0} />;
}

export function CoinScene({
  compact = false,
  skipAssembly = false,
  assembleOnView = false,
}: {
  compact?: boolean;
  skipAssembly?: boolean;
  assembleOnView?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(!assembleOnView);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (assembleOnView && entry.isIntersecting) setActive(true);
      },
      { rootMargin: "160px 0px", threshold: 0.01 },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [assembleOnView]);

  return (
    <div
      ref={container}
      className={compact ? "coin-canvas coin-canvas--compact" : "coin-canvas"}
      aria-label="Animated arch of embossed Fintellec coins"
    >
      <Canvas
        dpr={[1, 1.65]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        camera={{ position: [0, 0.1, 12.5], fov: compact ? 38 : 34 }}
        frameloop={visible ? "always" : "never"}
        shadows
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.56} color="#defff7" />
          <directionalLight
            position={[-6.5, 8, 8]}
            intensity={4.6}
            color="#f5fffc"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.00015}
          />
          <spotLight
            position={[6, 7, 6]}
            intensity={125}
            angle={0.38}
            penumbra={0.82}
            color="#ffffff"
            castShadow
          />
          <pointLight position={[-5, -1.5, 4]} intensity={25} color="#39bfa9" />
          <pointLight position={[5, -2, 3]} intensity={20} color="#116f68" />
          <MintLightSweep />

          <CoinArc compact={compact} active={active} skipAssembly={skipAssembly} />

          <ContactShadows
            position={[0, -2.24, -1.5]}
            opacity={0.3}
            scale={16}
            blur={3.2}
            far={5}
            color="#174f47"
          />
          <Environment files="/environments/studio_small_03_1k.hdr" environmentIntensity={0.72} />
        </Suspense>
      </Canvas>
    </div>
  );
}
