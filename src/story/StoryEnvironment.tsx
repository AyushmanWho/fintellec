import { useFrame } from "@react-three/fiber";
import { type MutableRefObject, useMemo, useRef } from "react";
import * as THREE from "three";
import { environmentVisibility } from "./journey";
import type { JourneyLayout } from "./useHomepageJourney";

function ChapterGroup({
  center,
  layout,
  reducedMotion,
  children,
}: {
  center: number;
  layout: MutableRefObject<JourneyLayout>;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    const { chapter, mobile, width } = layout.current;
    const tablet = !mobile && width <= 900;
    const visibility = reducedMotion
      ? Math.round(chapter) === center
        ? 1
        : 0
      : environmentVisibility(chapter, center);
    group.current.visible = visibility > 0;
    group.current.scale.setScalar(visibility * (mobile ? 0.46 : tablet ? 0.55 : 0.82));
    group.current.position.set(
      mobile ? 0 : (center === 2 ? -1 : 1) * (tablet ? 2 : 3.5),
      mobile ? 2.4 : 0,
      -0.6,
    );
  });
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  );
}

function DecisionSurface({ points }: { points: [number, number, number][] }) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    const samples = curve.getPoints(40);
    const left: THREE.Vector2[] = [];
    const right: THREE.Vector2[] = [];
    samples.forEach((point, index) => {
      const tangent = curve.getTangent(index / 40);
      const dx = -tangent.y * 0.075;
      const dy = tangent.x * 0.075;
      left.push(new THREE.Vector2(point.x + dx, point.y + dy));
      right.push(new THREE.Vector2(point.x - dx, point.y - dy));
    });
    const shape = new THREE.Shape([...left, ...right.reverse()]);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 2,
      steps: 1,
    });
  }, [points]);
  return (
    <mesh geometry={geometry}>
      <meshPhysicalMaterial color="#39bfa9" metalness={0.9} roughness={0.27} />
    </mesh>
  );
}

const origin: [number, number, number][] = [
  [-2.1, 0.75, 0],
  [-1, 0.28, 0],
  [0, 0, 0],
];
const upper: [number, number, number][] = [
  [0, 0, 0],
  [1, 0.55, 0],
  [2.15, 0.85, 0],
];
const lower: [number, number, number][] = [
  [0, 0, 0],
  [1, -0.55, 0],
  [2.15, -0.85, 0],
];

export function StoryEnvironment({
  layout,
  reducedMotion,
}: {
  layout: MutableRefObject<JourneyLayout>;
  reducedMotion: boolean;
}) {
  return (
    <>
      <ChapterGroup center={1} layout={layout} reducedMotion={reducedMotion}>
        {/* Grounded student still life: closed aluminium laptop, bound notebook, ticket. */}
        <group position={[-0.65, -1.05, 0]} rotation={[0.26, -0.28, -0.08]}>
          <mesh castShadow>
            <boxGeometry args={[2.5, 0.14, 1.65]} />
            <meshPhysicalMaterial color="#b6c3be" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <boxGeometry args={[2.4, 0.045, 1.56]} />
            <meshPhysicalMaterial color="#dae2de" metalness={0.76} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.112, 0.77]}>
            <boxGeometry args={[0.28, 0.015, 0.025]} />
            <meshPhysicalMaterial color="#7b9188" metalness={0.9} roughness={0.24} />
          </mesh>
        </group>
        <group position={[1.05, -0.5, -0.6]} rotation={[0.2, 0.1, 0.12]}>
          <mesh>
            <boxGeometry args={[1.1, 0.18, 1.6]} />
            <meshStandardMaterial color="#116f68" roughness={0.5} />
          </mesh>
          <mesh position={[0.035, 0.03, 0]}>
            <boxGeometry args={[1.01, 0.11, 1.51]} />
            <meshStandardMaterial color="#f1f1e9" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.13, 0]}>
            <boxGeometry args={[1.1, 0.025, 1.6]} />
            <meshStandardMaterial color="#84c6b3" roughness={0.48} />
          </mesh>
        </group>
        <group position={[0.2, -1.45, 1.2]} rotation={[0.55, 0, -0.18]}>
          <mesh>
            <boxGeometry args={[1.55, 0.62, 0.045]} />
            <meshStandardMaterial color="#eceee7" roughness={0.6} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6].map((line) => (
            <mesh key={line} position={[0.35 + line * 0.035, 0, 0.03]}>
              <boxGeometry args={[0.012, 0.38, 0.008]} />
              <meshBasicMaterial color="#557b6d" />
            </mesh>
          ))}
        </group>
      </ChapterGroup>

      <ChapterGroup center={2} layout={layout} reducedMotion={reducedMotion}>
        <DecisionSurface points={origin} />
        <DecisionSurface points={upper} />
        <DecisionSurface points={lower} />
      </ChapterGroup>

      <ChapterGroup center={3} layout={layout} reducedMotion={reducedMotion}>
        {[-1.7, 0, 1.7].map((x, index) => (
          <group key={x} position={[x, index === 1 ? -0.7 : -1.1, 0]}>
            <mesh>
              <cylinderGeometry args={[0.62, 0.72, 0.14, 40]} />
              <meshPhysicalMaterial color="#8fe3ce" metalness={0.9} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.4, -0.12]}>
              {index === 1 ? (
                <torusGeometry args={[0.46, 0.065, 12, 48]} />
              ) : (
                <boxGeometry args={[index === 0 ? 0.52 : 0.72, index === 0 ? 0.8 : 0.35, 0.12]} />
              )}
              <meshPhysicalMaterial
                color="#c1e5d9"
                metalness={0.24}
                roughness={0.2}
                transparent
                opacity={0.72}
              />
            </mesh>
          </group>
        ))}
      </ChapterGroup>
    </>
  );
}
