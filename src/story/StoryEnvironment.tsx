import { useFrame } from "@react-three/fiber";
import { type MutableRefObject, useRef } from "react";
import * as THREE from "three";
import {
  computeTerracottaImpact,
  type StationCenterIndex,
  stationAnchor,
  stationMetrics,
  stationScale,
  stationScrollWorldY,
} from "./journey";
import { BalanceScaleStation } from "./BalanceScaleStation";
import { BankSafeStation } from "./BankSafeStation";
import { IphoneClarityStation } from "./IphoneClarityStation";
import { StudentCartStation } from "./StudentCartStation";
import type { JourneyLayout } from "./useHomepageJourney";

type StationWrapperProps = {
  center: StationCenterIndex;
  layout: MutableRefObject<JourneyLayout>;
  children: React.ReactNode;
};

/**
 * Anchors each 3D station to its exact pixel-locked section position on the page.
 * Stations never pop in/out of existence or change their position — they wait inside
 * their section while their internal 3D mechanisms animate continuously.
 */
function StationGroup({ center, layout, children }: StationWrapperProps) {
  const group = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!group.current) return;
    const { chapter, mobile, width, scrollY, stops, height } = layout.current;
    const tablet = !mobile && width <= 900;

    const [ax, , az] = stationAnchor(center, mobile, tablet);
    const ay = stationScrollWorldY(center, chapter, mobile, tablet, scrollY, stops, height);

    group.current.visible = true;
    group.current.position.set(ax, ay, az);
    group.current.scale.setScalar(stationScale(center, mobile, tablet));
  });

  return <group ref={group}>{children}</group>;
}







/**
 * Chapter 5 (#your-direction): Authentic Matte Terracotta Clay Gullak (Piggy Bank)
 * Terracotta is reserved exclusively for this final gullak so it lands as a true visual payoff
 * when the glossy Fresh Mint rupee coin drops inside.
 */
function TerracottaGullakStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
  const pigBody = useRef<THREE.Group>(null);
  const snoutGroup = useRef<THREE.Group>(null);
  const frontEar = useRef<THREE.Mesh>(null);
  const backEar = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const sideDial = useRef<THREE.Group>(null);
  const slotRoller = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { chapter } = layout.current;
    const { chamberPulse } = stationMetrics(chapter, 5);
    const { weightRockRad, bounceY, rimBoost } = computeTerracottaImpact(chapter);

    if (pigBody.current) {
      const idleBob = Math.sin(t * 2.4) * 0.032;
      pigBody.current.position.y = idleBob + bounceY;
      pigBody.current.rotation.z = Math.sin(t * 1.6) * 0.022 + weightRockRad;
    }
    if (snoutGroup.current) {
      snoutGroup.current.position.x = -1.36 + Math.sin(t * 3.2) * 0.02 - rimBoost * 0.02;
    }
    if (frontEar.current && backEar.current) {
      const wiggle = Math.sin(t * 3.6) * 0.1 + (chamberPulse + rimBoost) * 0.14;
      frontEar.current.rotation.z = 0.42 + wiggle;
      backEar.current.rotation.z = 0.42 - wiggle * 0.8;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z =
        0.35 + Math.sin(t * 4.5) * 0.28 + (chamberPulse + rimBoost) * 0.42;
      tailRef.current.rotation.x = 0.2 + Math.cos(t * 3.5) * 0.2;
    }
    if (sideDial.current) {
      sideDial.current.rotation.z = t * (1.2 + (chamberPulse + rimBoost) * 3.0);
    }
    if (slotRoller.current) {
      slotRoller.current.rotation.x = t * 2.5 + (chamberPulse + rimBoost) * 9;
    }
  });

  return (
    <group ref={pigBody} rotation={[0.04, -0.2, 0]}>
      {/* Rear sculpted unglazed terracotta gullak torso half */}
      <mesh position={[0, -0.02, -0.44]} scale={[1.38, 1.0, 0.28]}>
        <sphereGeometry args={[1.05, 48, 36]} />
        <meshStandardMaterial color="#7c331e" metalness={0.02} roughness={0.87} />
      </mesh>

      {/* SOLID Front Sculpted Matte Terracotta Clay Torso */}
      <mesh position={[0, -0.02, 0.48]} scale={[1.38, 1.0, 0.32]}>
        <sphereGeometry args={[1.05, 48, 36]} />
        <meshStandardMaterial color="#8f3d26" metalness={0.02} roughness={0.85} />
      </mesh>

      {/* Animated Carved Limestone & Forged Cast-Iron Vault Dial Medallion on the Belly */}
      <group ref={sideDial} position={[0, -0.04, 0.83]}>
        <mesh>
          <torusGeometry args={[0.42, 0.044, 16, 48]} />
          <meshStandardMaterial color="#d1c8ba" metalness={0.04} roughness={0.82} />
        </mesh>
        {[0, 1].map((spoke) => (
          <mesh key={spoke} rotation={[0, 0, (spoke * Math.PI) / 2]}>
            <boxGeometry args={[0.76, 0.055, 0.04]} />
            <meshStandardMaterial color="#272522" metalness={0.45} roughness={0.52} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.06, 24]} />
          <meshStandardMaterial color="#76301c" metalness={0.04} roughness={0.84} />
        </mesh>
      </group>

      {/* Top Coin Slot Saddle in Matte Volcanic Basalt + Raw Pewter Intake Roller */}
      <group position={[0, 0.96, 0]}>
        <mesh position={[-0.98, 0, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.62]} />
          <meshStandardMaterial color="#23211e" metalness={0.12} roughness={0.78} />
        </mesh>
        <mesh position={[0.98, 0, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.62]} />
          <meshStandardMaterial color="#23211e" metalness={0.12} roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.02, 0.26]}>
          <boxGeometry args={[2.02, 0.14, 0.16]} />
          <meshStandardMaterial color="#2e2b27" metalness={0.12} roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.02, -0.24]}>
          <boxGeometry args={[2.02, 0.14, 0.14]} />
          <meshStandardMaterial color="#211f1c" metalness={0.12} roughness={0.78} />
        </mesh>
        <mesh ref={slotRoller} position={[0, 0.08, 0.28]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 1.76, 16]} />
          <meshStandardMaterial color="#b8b2a8" metalness={0.62} roughness={0.38} />
        </mesh>
      </group>

      {/* Sculpted Unglazed Terracotta Snout & Face */}
      <group ref={snoutGroup} position={[-1.36, 0.0, 0.04]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.42, 0.52, 0.48, 36]} />
          <meshStandardMaterial color="#96432b" metalness={0.02} roughness={0.85} />
        </mesh>
        <mesh position={[-0.24, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.38, 0.055, 16, 40]} />
          <meshStandardMaterial color="#6a2a18" metalness={0.02} roughness={0.86} />
        </mesh>
        <mesh position={[-0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.37, 0.37, 0.04, 32]} />
          <meshStandardMaterial color="#833722" metalness={0.02} roughness={0.86} />
        </mesh>
        <mesh position={[-0.26, 0.04, 0.12]} scale={[0.6, 1.2, 0.8]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color="#261b17" roughness={0.85} />
        </mesh>
        <mesh position={[-0.26, 0.04, -0.12]} scale={[0.6, 1.2, 0.8]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color="#261b17" roughness={0.85} />
        </mesh>
      </group>

      {/* Expressive glazed obsidian bead eyes */}
      <mesh position={[-1.06, 0.36, 0.68]}>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshPhysicalMaterial color="#1a1816" metalness={0.08} roughness={0.2} clearcoat={0.75} />
      </mesh>
      <mesh position={[-1.06, 0.36, -0.38]}>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshPhysicalMaterial color="#1a1816" metalness={0.08} roughness={0.2} clearcoat={0.75} />
      </mesh>

      {/* Two animated wiggling unglazed terracotta ears */}
      <mesh ref={frontEar} position={[-0.76, 0.88, 0.42]} rotation={[0.28, 0.18, 0.42]}>
        <coneGeometry args={[0.25, 0.52, 16]} />
        <meshStandardMaterial color="#7c331e" metalness={0.02} roughness={0.86} />
      </mesh>
      <mesh ref={backEar} position={[-0.76, 0.88, -0.32]} rotation={[-0.28, -0.18, 0.42]}>
        <coneGeometry args={[0.25, 0.52, 16]} />
        <meshStandardMaterial color="#6a2a18" metalness={0.02} roughness={0.86} />
      </mesh>

      {/* Four sturdy terracotta clay legs + matte volcanic basalt hooves */}
      {[
        [-0.72, -0.84, 0.34],
        [0.72, -0.84, 0.34],
        [-0.72, -0.84, -0.34],
        [0.72, -0.84, -0.34],
      ].map(([lx, ly, lz], idx) => (
        <group key={idx} position={[lx, ly, lz]}>
          <mesh>
            <cylinderGeometry args={[0.21, 0.16, 0.52, 24]} />
            <meshStandardMaterial color="#7c331e" metalness={0.02} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.165, 0.175, 0.12, 24]} />
            <meshStandardMaterial color="#22201d" metalness={0.12} roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Animated twirling curly terracotta tail on the right back */}
      <mesh ref={tailRef} position={[1.42, 0.22, -0.02]} rotation={[0.2, 0.3, 0.35]}>
        <torusGeometry args={[0.2, 0.055, 16, 36, Math.PI * 1.65]} />
        <meshStandardMaterial color="#7c331e" metalness={0.02} roughness={0.86} />
      </mesh>
    </group>
  );
}

export function StoryEnvironment({
  layout,
}: {
  layout: MutableRefObject<JourneyLayout>;
  reducedMotion?: boolean;
}) {
  return (
    <>
      <StationGroup center={1} layout={layout}>
        <StudentCartStation layout={layout} />
      </StationGroup>

      <StationGroup center={2} layout={layout}>
        <BalanceScaleStation layout={layout} />
      </StationGroup>

      <StationGroup center={3} layout={layout}>
        <BankSafeStation layout={layout} />
      </StationGroup>

      <StationGroup center={4} layout={layout}>
        <IphoneClarityStation layout={layout} />
      </StationGroup>

      <StationGroup center={5} layout={layout}>
        <TerracottaGullakStation layout={layout} />
      </StationGroup>
    </>
  );
}
