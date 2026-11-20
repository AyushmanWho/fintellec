import { useFrame } from "@react-three/fiber";
import { type MutableRefObject, useRef } from "react";
import * as THREE from "three";
import {
  getStoryInteractiveState,
  type StationCenterIndex,
  stationAnchor,
  stationMetrics,
  stationScrollWorldY,
} from "./journey";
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

    const baseScale =
      center === 5
        ? mobile
          ? 0.54
          : tablet
            ? 0.68
            : 0.78
        : mobile
          ? 0.56
          : tablet
            ? 0.68
            : 0.92;
    group.current.scale.setScalar(baseScale);
  });

  return <group ref={group}>{children}</group>;
}

const POOL_BAR_PALETTE = [
  { color: "#f8fafc", emissive: "#94a3b8" }, // Brushed Platinum
  { color: "#cbd5e1", emissive: "#64748b" }, // Satin Silver
  { color: "#60a5fa", emissive: "#2563eb" }, // Cool Cobalt
  { color: "#94a3b8", emissive: "#475569" }, // Machined Titanium
] as const;

/**
 * Chapter 1 (#student-life): 3D Monthly Pool Equalizer & Dispenser Reactor
 * Angled at a 3/4 sculptural perspective so its side fins, top intake rollers,
 * counter-rotating turbine rings, and 4 tonal 3D allocation pistons are visibly 3D
 * and continuously animated both before and during the coin's pass-through.
 */
function PoolDispenserStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
  const outerRing = useRef<THREE.Group>(null);
  const innerRing = useRef<THREE.Mesh>(null);
  const topRoller = useRef<THREE.Mesh>(null);
  const bottomRoller = useRef<THREE.Mesh>(null);
  const leftPlunger = useRef<THREE.Mesh>(null);
  const rightPlunger = useRef<THREE.Mesh>(null);
  const barGroups = useRef<(THREE.Group | null)[]>([]);
  const barMeshes = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 1);
    const { activeDraws } = getStoryInteractiveState();
    const boost = 1 + (entryGate + chamberPulse * 1.8 + exitGate) * 2.2;

    if (outerRing.current) {
      outerRing.current.rotation.z = t * 0.75 * boost;
      outerRing.current.position.z = 0.62 + Math.sin(t * 2.4) * 0.025 + chamberPulse * 0.05;
    }
    if (innerRing.current) {
      innerRing.current.rotation.z = -t * 1.15 * boost;
      innerRing.current.rotation.x = Math.sin(t * 1.8) * 0.16;
      innerRing.current.rotation.y = Math.cos(t * 1.8) * 0.16;
    }
    if (topRoller.current) {
      topRoller.current.rotation.x = t * 3.2 + entryGate * 6;
    }
    if (bottomRoller.current) {
      bottomRoller.current.rotation.x = -t * 3.2 - exitGate * 6;
    }
    if (leftPlunger.current) {
      leftPlunger.current.position.y = Math.sin(t * 2.8) * 0.38;
    }
    if (rightPlunger.current) {
      rightPlunger.current.position.y = -Math.sin(t * 2.8) * 0.38;
    }

    barMeshes.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const isOn = activeDraws[idx] ?? true;
      const wave = Math.sin(t * 3.1 + idx * 1.15) * 0.08;
      const targetScaleX = isOn ? 0.86 + wave + chamberPulse * 0.12 : 0.24 + wave * 0.3;
      mesh.scale.x = THREE.MathUtils.lerp(mesh.scale.x, targetScaleX, 0.22);
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      if (mat) {
        mat.emissiveIntensity = isOn ? 0.38 + chamberPulse * 0.45 : 0.1;
      }
      const rowGroup = barGroups.current[idx];
      if (rowGroup) {
        rowGroup.position.z =
          0.63 + Math.sin(t * 2.6 + idx * 0.9) * 0.03 + (isOn ? chamberPulse * 0.06 : 0);
      }
    });
  });

  return (
    <group rotation={[0.07, -0.24, 0]}>
      {/* Rear brushed titanium backplate (behind the coin channel at z = -0.38) */}
      <mesh position={[0, 0, -0.38]}>
        <boxGeometry args={[2.56, 2.08, 0.16]} />
        <meshPhysicalMaterial color="#141918" metalness={0.72} roughness={0.3} clearcoat={0.3} />
      </mesh>

      {/* Left & right sculpted 3D side walls + animated vertical plungers */}
      {[-1.22, 1.22].map((x, i) => (
        <group key={x} position={[x, 0, 0.08]}>
          <mesh>
            <boxGeometry args={[0.22, 2.08, 0.96]} />
            <meshPhysicalMaterial color="#1f2725" metalness={0.78} roughness={0.24} />
          </mesh>
          {/* Side chrome guide rail */}
          <mesh position={[x > 0 ? 0.14 : -0.14, 0, 0.12]}>
            <cylinderGeometry args={[0.035, 0.035, 1.88, 16]} />
            <meshPhysicalMaterial color="#d4dcd9" metalness={0.92} roughness={0.16} />
          </mesh>
          {/* Animated reciprocating 3D side plunger */}
          <mesh
            ref={i === 0 ? leftPlunger : rightPlunger}
            position={[x > 0 ? 0.14 : -0.14, 0, 0.12]}
          >
            <cylinderGeometry args={[0.09, 0.09, 0.34, 20]} />
            <meshPhysicalMaterial
              color={i === 0 ? "#e2e8f0" : "#94a3b8"}
              emissive={i === 0 ? "#64748b" : "#475569"}
              emissiveIntensity={0.32}
              metalness={0.88}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}

      {/* SOLID 3D Front Dispenser Reactor Casing (z = +0.34 to +0.58, cleanly in front of coin) */}
      <mesh position={[0, 0, 0.46]}>
        <boxGeometry args={[2.32, 1.98, 0.26]} />
        <meshPhysicalMaterial
          color="#18201e"
          metalness={0.74}
          roughness={0.26}
          clearcoat={0.35}
          clearcoatRoughness={0.22}
        />
      </mesh>

      {/* Beveled satin-silver front frame trim */}
      <mesh position={[0, 0, 0.59]}>
        <boxGeometry args={[2.16, 1.82, 0.04]} />
        <meshPhysicalMaterial color="#101514" metalness={0.65} roughness={0.32} />
      </mesh>

      {/* Top Intake Slot Hopper + Spinning 3D Platinum Intake Roller */}
      <mesh position={[0, 1.04, -0.36]}>
        <boxGeometry args={[2.52, 0.16, 0.16]} />
        <meshPhysicalMaterial color="#232c2a" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0, 1.04, 0.44]}>
        <boxGeometry args={[2.52, 0.16, 0.28]} />
        <meshPhysicalMaterial color="#e6ecea" metalness={0.88} roughness={0.18} />
      </mesh>
      <mesh ref={topRoller} position={[0, 1.12, 0.48]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 2.15, 16]} />
        <meshPhysicalMaterial
          color="#e2e8f0"
          emissive="#64748b"
          emissiveIntensity={0.28}
          metalness={0.92}
          roughness={0.18}
        />
      </mesh>

      {/* Bottom Exit Slot Hopper + Spinning 3D Emerald-Mint Release Roller */}
      <mesh position={[0, -1.04, -0.36]}>
        <boxGeometry args={[2.52, 0.16, 0.16]} />
        <meshPhysicalMaterial color="#232c2a" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0, -1.04, 0.44]}>
        <boxGeometry args={[2.52, 0.16, 0.28]} />
        <meshPhysicalMaterial color="#d4dcd9" metalness={0.88} roughness={0.18} />
      </mesh>
      <mesh ref={bottomRoller} position={[0, -1.12, 0.48]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 2.15, 16]} />
        <meshPhysicalMaterial
          color="#60a5fa"
          emissive="#2563eb"
          emissiveIntensity={0.35}
          metalness={0.92}
          roughness={0.18}
        />
      </mesh>

      {/* Animated Counter-Rotating 3D Turbine Ring + 4 Orbiting Accent Spheres */}
      <group ref={outerRing} position={[0, 0, 0.62]}>
        <mesh>
          <torusGeometry args={[0.84, 0.042, 18, 64]} />
          <meshPhysicalMaterial
            color="#f4f7f6"
            metalness={0.94}
            roughness={0.15}
            clearcoat={0.6}
          />
        </mesh>
        {[0, 1, 2, 3].map((idx) => {
          const angle = (idx * Math.PI) / 2;
          const palette = POOL_BAR_PALETTE[idx];
          return (
            <mesh key={idx} position={[Math.cos(angle) * 0.84, Math.sin(angle) * 0.84, 0.03]}>
              <sphereGeometry args={[0.075, 20, 20]} />
              <meshPhysicalMaterial
                color={palette.color}
                emissive={palette.emissive}
                emissiveIntensity={0.48}
                metalness={0.88}
                roughness={0.16}
              />
            </mesh>
          );
        })}
      </group>

      {/* Inner 3D Wobbling Brushed Platinum Calibration Ring */}
      <mesh ref={innerRing} position={[0, 0, 0.64]}>
        <torusGeometry args={[0.64, 0.032, 16, 56]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          emissive="#64748b"
          emissiveIntensity={0.28}
          metalness={0.94}
          roughness={0.16}
        />
      </mesh>

      {/* 4 Tonal 3D Allocation Equalizer Pistons (Mint, Gold, Emerald, Copper) */}
      {[0.52, 0.17, -0.17, -0.52].map((y, idx) => {
        const palette = POOL_BAR_PALETTE[idx];
        return (
          <group
            key={y}
            ref={(el) => {
              barGroups.current[idx] = el;
            }}
            position={[0, y, 0.63]}
          >
            <mesh>
              <boxGeometry args={[1.68, 0.11, 0.05]} />
              <meshStandardMaterial color="#0b100f" roughness={0.55} />
            </mesh>
            <mesh
              ref={(el) => {
                barMeshes.current[idx] = el;
              }}
              position={[0, 0, 0.04]}
            >
              <boxGeometry args={[1.56, 0.085, 0.07]} />
              <meshPhysicalMaterial
                color={palette.color}
                emissive={palette.emissive}
                emissiveIntensity={0.42}
                metalness={0.82}
                roughness={0.18}
                clearcoat={0.4}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Chapter 2 (#the-choice): 3D Split-Gate Gyroscopic Balance Scale
 * Angled at a 3/4 perspective on the left side. Features a continuously rocking
 * 3D seesaw balance arm with suspended Warm Copper (Path A) and Fresh Mint (Path B)
 * 3D weighing pods, a multi-axis spinning champagne-gold gimbal gyroscope, and side hydraulic pistons.
 */
function SplitGateStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
  const diverterArm = useRef<THREE.Group>(null);
  const gimbalOuter = useRef<THREE.Mesh>(null);
  const gimbalInner = useRef<THREE.Mesh>(null);
  const leftPiston = useRef<THREE.Mesh>(null);
  const rightPiston = useRef<THREE.Mesh>(null);
  const pathAMesh = useRef<THREE.Mesh>(null);
  const pathBMesh = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 2);
    const { selectedPath } = getStoryInteractiveState();
    const boost = 1 + (entryGate + chamberPulse * 2 + exitGate) * 2;

    const baseTilt = selectedPath === "A" ? 0.22 : -0.22;
    const liveRocking = Math.sin(t * 2.5) * 0.095 + Math.sin(t * 5.2) * 0.03 * chamberPulse;

    if (diverterArm.current) {
      diverterArm.current.rotation.z = THREE.MathUtils.lerp(
        diverterArm.current.rotation.z,
        baseTilt + liveRocking,
        0.22,
      );
      diverterArm.current.position.z = 0.65 + Math.sin(t * 2.2) * 0.025 + chamberPulse * 0.05;
    }

    if (gimbalOuter.current) {
      gimbalOuter.current.rotation.y = t * 1.4 * boost;
      gimbalOuter.current.rotation.z = t * 0.8;
    }
    if (gimbalInner.current) {
      gimbalInner.current.rotation.x = t * 2.1 * boost;
      gimbalInner.current.rotation.y = -t * 1.2;
    }

    if (leftPiston.current && rightPiston.current) {
      const pump = Math.sin(t * 2.5) * 0.34;
      leftPiston.current.position.y = pump;
      rightPiston.current.position.y = -pump;
    }

    if (pathAMesh.current && pathBMesh.current) {
      const matA = pathAMesh.current.material as THREE.MeshPhysicalMaterial;
      const matB = pathBMesh.current.material as THREE.MeshPhysicalMaterial;
      matA.emissiveIntensity =
        selectedPath === "A" ? 0.55 + chamberPulse * 0.35 : 0.2 + Math.sin(t * 3) * 0.08;
      matB.emissiveIntensity =
        selectedPath === "B" ? 0.55 + chamberPulse * 0.35 : 0.2 + Math.cos(t * 3) * 0.08;
    }
  });

  return (
    <group rotation={[0.07, 0.24, 0]}>
      {/* Rear deep-obsidian housing plate (z = -0.38) */}
      <mesh position={[0, 0, -0.38]}>
        <boxGeometry args={[2.48, 2.04, 0.16]} />
        <meshPhysicalMaterial color="#141918" metalness={0.72} roughness={0.3} />
      </mesh>

      {/* Left & right sculpted caliper walls + reciprocating 3D hydraulic pistons */}
      {[-1.2, 1.2].map((x, idx) => (
        <group key={x} position={[x, 0, 0.08]}>
          <mesh>
            <boxGeometry args={[0.22, 2.04, 0.96]} />
            <meshPhysicalMaterial color="#1f2725" metalness={0.8} roughness={0.24} />
          </mesh>
          <mesh position={[x > 0 ? 0.14 : -0.14, 0, 0.14]}>
            <cylinderGeometry args={[0.04, 0.04, 1.84, 16]} />
            <meshPhysicalMaterial color="#c4d0cc" metalness={0.92} roughness={0.16} />
          </mesh>
          <mesh
            ref={idx === 0 ? leftPiston : rightPiston}
            position={[x > 0 ? 0.14 : -0.14, 0, 0.14]}
          >
            <cylinderGeometry args={[0.1, 0.1, 0.36, 20]} />
            <meshPhysicalMaterial
              color={idx === 0 ? "#94a3b8" : "#e2e8f0"}
              emissive={idx === 0 ? "#475569" : "#64748b"}
              emissiveIntensity={0.35}
              metalness={0.88}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}

      {/* SOLID 3D Front Decision Terminal Casing (z = +0.34 to +0.58) */}
      <mesh position={[0, 0, 0.46]}>
        <boxGeometry args={[2.26, 1.96, 0.26]} />
        <meshPhysicalMaterial
          color="#18201e"
          metalness={0.74}
          roughness={0.26}
          clearcoat={0.34}
        />
      </mesh>

      {/* Top Intake Slot Collar (Back lip at z = -0.36, Front lip at z = +0.44) */}
      <mesh position={[0, 1.02, -0.36]}>
        <boxGeometry args={[2.46, 0.15, 0.16]} />
        <meshPhysicalMaterial color="#232c2a" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0, 1.02, 0.44]}>
        <boxGeometry args={[2.46, 0.15, 0.28]} />
        <meshPhysicalMaterial color="#e6ecea" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Bottom Exit Slot Collar (Back lip at z = -0.36, Front lip at z = +0.44) */}
      <mesh position={[0, -1.02, -0.36]}>
        <boxGeometry args={[2.46, 0.15, 0.16]} />
        <meshPhysicalMaterial color="#232c2a" metalness={0.85} roughness={0.24} />
      </mesh>
      <mesh position={[0, -1.02, 0.44]}>
        <boxGeometry args={[2.46, 0.15, 0.28]} />
        <meshPhysicalMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
      </mesh>

      {/* Central 3D Multi-Axis Spinning Gimbal Gyroscope on Front Face (z = +0.64) */}
      <group position={[0, 0.12, 0.64]}>
        <mesh ref={gimbalOuter}>
          <torusGeometry args={[0.42, 0.032, 16, 48]} />
          <meshPhysicalMaterial
            color="#e2e8f0"
            emissive="#64748b"
            emissiveIntensity={0.3}
            metalness={0.94}
            roughness={0.15}
          />
        </mesh>
        <mesh ref={gimbalInner}>
          <torusGeometry args={[0.28, 0.028, 16, 48]} />
          <meshPhysicalMaterial
            color="#60a5fa"
            emissive="#2563eb"
            emissiveIntensity={0.4}
            metalness={0.92}
            roughness={0.16}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshPhysicalMaterial
            color="#f8fafc"
            emissive="#94a3b8"
            emissiveIntensity={0.35}
            metalness={0.9}
            roughness={0.14}
          />
        </mesh>
      </group>

      {/* Live Rocking 3D Seesaw Balance Beam + Path A & Path B 3D Pods */}
      <group ref={diverterArm} position={[0, 0.12, 0.65]}>
        <mesh>
          <boxGeometry args={[1.76, 0.11, 0.08]} />
          <meshPhysicalMaterial
            color="#f4f7f6"
            metalness={0.92}
            roughness={0.16}
            clearcoat={0.5}
          />
        </mesh>
        {/* Left 3D Weighing Pod (Path A — Graphite Slate) */}
        <mesh position={[-0.78, -0.18, 0.04]}>
          <cylinderGeometry args={[0.2, 0.16, 0.22, 24]} />
          <meshPhysicalMaterial
            color="#64748b"
            emissive="#334155"
            emissiveIntensity={0.35}
            metalness={0.85}
            roughness={0.2}
          />
        </mesh>
        {/* Right 3D Weighing Pod (Path B — Brushed Platinum) */}
        <mesh position={[0.78, -0.18, 0.04]}>
          <cylinderGeometry args={[0.2, 0.16, 0.22, 24]} />
          <meshPhysicalMaterial
            color="#e2e8f0"
            emissive="#64748b"
            emissiveIntensity={0.38}
            metalness={0.85}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Dual Lower 3D Channel Chutes */}
      <mesh ref={pathAMesh} position={[-0.58, -0.58, 0.62]} rotation={[0, 0, 0.34]}>
        <boxGeometry args={[0.8, 0.12, 0.08]} />
        <meshPhysicalMaterial
          color="#64748b"
          emissive="#334155"
          emissiveIntensity={0.32}
          metalness={0.86}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={pathBMesh} position={[0.58, -0.58, 0.62]} rotation={[0, 0, -0.34]}>
        <boxGeometry args={[0.8, 0.12, 0.08]} />
        <meshPhysicalMaterial
          color="#e2e8f0"
          emissive="#64748b"
          emissiveIntensity={0.38}
          metalness={0.86}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

const VAULT_RING_PALETTE = [
  { color: "#f8fafc", emissive: "#94a3b8" }, // Learn — Brushed Platinum
  { color: "#cbd5e1", emissive: "#64748b" }, // Explore — Satin Silver
  { color: "#94a3b8", emissive: "#475569" }, // Keep back — Titanium Slate
] as const;

/**
 * Chapter 3 (#your-plans): 3D Architectural Vault Bank
 * Crafted in Alabaster Stone, Burnished Champagne Gold, and Deep Obsidian-Teal at a 3/4
 * sculptural angle. Features a continuously turning 6-spoke gold vault wheel,
 * 3 reciprocating chrome locking bolts, and 3 depth-pulsing reserve rings.
 */
function VaultBankStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
  const vaultWheel = useRef<THREE.Group>(null);
  const boltRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 3);
    const { priorityIndex } = getStoryInteractiveState();

    if (vaultWheel.current) {
      const targetSpin =
        t * 0.85 +
        Math.sin(t * 1.9) * 0.55 +
        priorityIndex * ((Math.PI * 2) / 3) +
        (entryGate + chamberPulse * 2 + exitGate) * 2.4;
      vaultWheel.current.rotation.z = THREE.MathUtils.lerp(
        vaultWheel.current.rotation.z,
        targetSpin,
        0.18,
      );
      vaultWheel.current.position.z = 0.68 + Math.sin(t * 2.5) * 0.02 + chamberPulse * 0.05;
    }

    boltRefs.current.forEach((bolt, idx) => {
      if (!bolt) return;
      const angle = (idx * Math.PI * 2) / 3 + Math.PI / 6;
      const slide = 0.78 + Math.sin(t * 3.4 + idx) * 0.07 - chamberPulse * 0.06;
      bolt.position.set(Math.cos(angle) * slide, Math.sin(angle) * slide, 0.62);
    });

    ringRefs.current.forEach((ring, idx) => {
      if (!ring) return;
      const active = idx === priorityIndex;
      ring.position.z = 0.61 + Math.sin(t * 2.8 + idx * 1.1) * 0.03 + (active ? 0.04 : 0);
      const mat = ring.material as THREE.MeshPhysicalMaterial;
      if (mat) {
        mat.emissiveIntensity = active ? 0.55 + chamberPulse * 0.38 : 0.24;
      }
    });
  });

  return (
    <group rotation={[0.07, -0.24, 0]}>
      {/* Rear deep-obsidian bank wall behind the coin slot channel (z = -0.38) */}
      <mesh position={[0, 0, -0.38]}>
        <boxGeometry args={[2.6, 2.08, 0.16]} />
        <meshPhysicalMaterial color="#141918" metalness={0.72} roughness={0.3} />
      </mesh>

      {/* Left & right side architectural stone walls closing the 3D bank building */}
      {[-1.22, 1.22].map((x) => (
        <mesh key={x} position={[x, 0, 0.06]}>
          <boxGeometry args={[0.18, 2.04, 0.92]} />
          <meshPhysicalMaterial color="#2a3431" metalness={0.65} roughness={0.32} />
        </mesh>
      ))}

      {/* SOLID 3D Front Bank Vault Building Body (z = +0.34 to +0.58) */}
      <mesh position={[0, 0, 0.46]}>
        <boxGeometry args={[2.38, 2.02, 0.26]} />
        <meshPhysicalMaterial
          color="#18201e"
          metalness={0.74}
          roughness={0.28}
          clearcoat={0.32}
        />
      </mesh>

      {/* Left & right 3D Alabaster Fluted Columns with Brushed Platinum Capitals (z = +0.56) */}
      {[-1.16, 1.16].map((x) => (
        <group key={x} position={[x, 0, 0.56]}>
          <mesh>
            <cylinderGeometry args={[0.14, 0.16, 1.98, 20]} />
            <meshPhysicalMaterial
              color="#e6ecea"
              metalness={0.45}
              roughness={0.28}
              clearcoat={0.3}
            />
          </mesh>
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[0.38, 0.13, 0.34]} />
            <meshPhysicalMaterial
              color="#cbd5e1"
              emissive="#64748b"
              emissiveIntensity={0.22}
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[0, -0.96, 0]}>
            <boxGeometry args={[0.38, 0.13, 0.34]} />
            <meshPhysicalMaterial
              color="#cbd5e1"
              emissive="#64748b"
              emissiveIntensity={0.2}
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}

      {/* Bank Roof Top Slot & Classical Pediment in Alabaster & Platinum */}
      <mesh position={[0, 1.06, -0.36]}>
        <boxGeometry args={[2.68, 0.15, 0.16]} />
        <meshPhysicalMaterial color="#1f2725" metalness={0.8} roughness={0.25} />
      </mesh>
      <group position={[0, 1.06, 0.46]}>
        <mesh>
          <boxGeometry args={[2.72, 0.16, 0.32]} />
          <meshPhysicalMaterial color="#f1f5f3" metalness={0.6} roughness={0.24} />
        </mesh>
        <mesh position={[-0.68, 0.24, 0]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[1.46, 0.14, 0.3]} />
          <meshPhysicalMaterial
            color="#cbd5e1"
            emissive="#64748b"
            emissiveIntensity={0.2}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0.68, 0.24, 0]} rotation={[0, 0, -0.25]}>
          <boxGeometry args={[1.46, 0.14, 0.3]} />
          <meshPhysicalMaterial
            color="#cbd5e1"
            emissive="#64748b"
            emissiveIntensity={0.2}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* 3 Tonal Pulsing Reserve Rings (Mint, Deep Emerald, Champagne Gold) on the Front Vault Door */}
      {[0.78, 0.58, 0.38].map((radius, idx) => {
        const palette = VAULT_RING_PALETTE[idx];
        return (
          <mesh
            key={radius}
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
            position={[0, 0, 0.61]}
          >
            <torusGeometry args={[radius, 0.038, 16, 56]} />
            <meshPhysicalMaterial
              color={palette.color}
              emissive={palette.emissive}
              emissiveIntensity={0.38}
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
        );
      })}

      {/* 3 Reciprocating Chrome Vault Locking Bolts */}
      {[0, 1, 2].map((idx) => {
        const angle = (idx * Math.PI * 2) / 3 + Math.PI / 6;
        return (
          <mesh
            key={idx}
            ref={(el) => {
              boltRefs.current[idx] = el;
            }}
            position={[Math.cos(angle) * 0.78, Math.sin(angle) * 0.78, 0.62]}
            rotation={[0, 0, angle]}
          >
            <boxGeometry args={[0.24, 0.09, 0.08]} />
            <meshPhysicalMaterial color="#f4f7f6" metalness={0.95} roughness={0.14} />
          </mesh>
        );
      })}

      {/* Continuously Spinning 6-Spoke Brushed Platinum Vault Wheel (z = +0.68) */}
      <group ref={vaultWheel} position={[0, 0, 0.68]}>
        <mesh>
          <torusGeometry args={[0.32, 0.036, 16, 48]} />
          <meshPhysicalMaterial
            color="#f8fafc"
            emissive="#94a3b8"
            emissiveIntensity={0.28}
            metalness={0.95}
            roughness={0.15}
          />
        </mesh>
        {[0, 1, 2].map((spoke) => {
          const angle = (spoke * Math.PI) / 3;
          return (
            <mesh key={spoke} rotation={[0, 0, angle]}>
              <boxGeometry args={[0.74, 0.055, 0.05]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.16} />
            </mesh>
          );
        })}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.1, 24]} />
          <meshPhysicalMaterial color="#f4f7f6" metalness={0.95} roughness={0.14} />
        </mesh>
      </group>

      {/* Bottom Bank Plinth Exit Slot */}
      <mesh position={[0, -1.06, -0.36]}>
        <boxGeometry args={[2.68, 0.16, 0.16]} />
        <meshPhysicalMaterial color="#1f2725" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, -1.06, 0.46]}>
        <boxGeometry args={[2.72, 0.16, 0.32]} />
        <meshPhysicalMaterial color="#e6ecea" metalness={0.75} roughness={0.22} />
      </mesh>
    </group>
  );
}

/**
 * Chapter 4 (#why-fintellec): 3D Optical Clarity Gyro-Scanner
 * Angled at a 3/4 sculptural perspective on the left side. Features 3 continuously
 * rotating 3D gyroscope rings in Brushed Platinum, Fresh Mint, and Champagne Gold around a
 * levitating spinning 3D Octahedron Crystal, plus sweeping side laser collars.
 */
function ClarityScannerStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
  const outerGyro = useRef<THREE.Mesh>(null);
  const midGyro = useRef<THREE.Mesh>(null);
  const innerGyro = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const leftScanner = useRef<THREE.Mesh>(null);
  const rightScanner = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 4);
    const boost = 1 + (entryGate + chamberPulse * 2.2 + exitGate) * 2;

    if (outerGyro.current) {
      outerGyro.current.rotation.z = t * 0.9 * boost;
      outerGyro.current.rotation.x = Math.sin(t * 1.4) * 0.14;
    }
    if (midGyro.current) {
      midGyro.current.rotation.y = t * 1.35 * boost;
      midGyro.current.rotation.z = -t * 0.7;
    }
    if (innerGyro.current) {
      innerGyro.current.rotation.x = -t * 1.75 * boost;
      innerGyro.current.rotation.y = Math.cos(t * 1.6) * 0.35;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y = t * 2.2 * boost;
      crystalRef.current.rotation.x = t * 1.5;
      crystalRef.current.position.z = 0.78 + Math.sin(t * 3.2) * 0.04 + chamberPulse * 0.05;
      const mat = crystalRef.current.material as THREE.MeshPhysicalMaterial;
      if (mat) {
        mat.emissiveIntensity = 0.48 + chamberPulse * 0.55;
      }
    }
    if (leftScanner.current && rightScanner.current) {
      const scanY = Math.sin(t * 2.7) * 0.62 * (1 - chamberPulse * 0.5);
      leftScanner.current.position.y = scanY;
      rightScanner.current.position.y = -scanY;
    }
  });

  return (
    <group rotation={[0.07, 0.24, 0]}>
      {/* Rear graphite scanner casing behind the coin slot channel (z = -0.38) */}
      <mesh position={[0, 0, -0.38]}>
        <boxGeometry args={[2.46, 2.02, 0.16]} />
        <meshPhysicalMaterial color="#121716" metalness={0.76} roughness={0.28} />
      </mesh>

      {/* Left & right sculpted side walls + sweeping 3D laser-scan collars */}
      {[-1.2, 1.2].map((x, idx) => (
        <group key={x} position={[x, 0, 0.08]}>
          <mesh>
            <boxGeometry args={[0.2, 2.02, 0.94]} />
            <meshPhysicalMaterial color="#1c2422" metalness={0.8} roughness={0.24} />
          </mesh>
          <mesh position={[x > 0 ? 0.14 : -0.14, 0, 0.16]}>
            <cylinderGeometry args={[0.045, 0.045, 1.92, 16]} />
            <meshPhysicalMaterial
              color={idx === 0 ? "#cbd5e1" : "#60a5fa"}
              emissive={idx === 0 ? "#64748b" : "#2563eb"}
              emissiveIntensity={0.35}
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
          <mesh
            ref={idx === 0 ? leftScanner : rightScanner}
            position={[x > 0 ? 0.14 : -0.14, 0, 0.16]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.11, 0.035, 14, 32]} />
            <meshPhysicalMaterial
              color="#f4f7f6"
              emissive={idx === 0 ? "#94a3b8" : "#60a5fa"}
              emissiveIntensity={0.6}
              metalness={0.92}
              roughness={0.14}
            />
          </mesh>
        </group>
      ))}

      {/* SOLID 3D Front Optical Scanner Casing (z = +0.34 to +0.58) */}
      <mesh position={[0, 0, 0.46]}>
        <boxGeometry args={[2.28, 1.96, 0.26]} />
        <meshPhysicalMaterial
          color="#16181d"
          metalness={0.78}
          roughness={0.25}
          clearcoat={0.36}
        />
      </mesh>

      {/* Top Intake Slot Collar */}
      <mesh position={[0, 1.02, -0.36]}>
        <boxGeometry args={[2.46, 0.15, 0.16]} />
        <meshPhysicalMaterial color="#1f2229" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.02, 0.44]}>
        <boxGeometry args={[2.46, 0.15, 0.28]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          emissive="#64748b"
          emissiveIntensity={0.26}
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>

      {/* Bottom Exit Slot Collar */}
      <mesh position={[0, -1.02, -0.36]}>
        <boxGeometry args={[2.46, 0.15, 0.16]} />
        <meshPhysicalMaterial color="#1f2229" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, -1.02, 0.44]}>
        <boxGeometry args={[2.46, 0.15, 0.28]} />
        <meshPhysicalMaterial
          color="#60a5fa"
          emissive="#2563eb"
          emissiveIntensity={0.28}
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>

      {/* 3-Axis 3D Gyroscope Rings (Brushed Platinum, Cobalt Sapphire, Satin Silver) + Levitating 3D Crystal */}
      <mesh ref={outerGyro} position={[0, 0, 0.72]}>
        <torusGeometry args={[0.78, 0.04, 18, 64]} />
        <meshPhysicalMaterial
          color="#e2e8f0"
          emissive="#64748b"
          emissiveIntensity={0.22}
          metalness={0.94}
          roughness={0.14}
        />
      </mesh>
      <mesh ref={midGyro} position={[0, 0, 0.74]}>
        <torusGeometry args={[0.58, 0.036, 18, 64]} />
        <meshPhysicalMaterial
          color="#60a5fa"
          emissive="#2563eb"
          emissiveIntensity={0.42}
          metalness={0.94}
          roughness={0.15}
        />
      </mesh>
      <mesh ref={innerGyro} position={[0, 0, 0.76]}>
        <torusGeometry args={[0.38, 0.032, 16, 48]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          emissive="#64748b"
          emissiveIntensity={0.35}
          metalness={0.94}
          roughness={0.15}
        />
      </mesh>
      <mesh ref={crystalRef} position={[0, 0, 0.78]}>
        <octahedronGeometry args={[0.21, 0]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          emissive="#94a3b8"
          emissiveIntensity={0.45}
          metalness={0.75}
          roughness={0.12}
          clearcoat={0.9}
        />
      </mesh>
    </group>
  );
}

/**
 * Chapter 5 (#your-direction): Animated 3D Grey Piggy Bank with Brushed Platinum Vault Dial
 * Sits on its pedestal at the bottom of the page with continuous idle life (wiggling ears,
 * twirling curly tail, breathing snout bob, and spinning platinum side vault dial) that
 * rebounds joyfully when the coin drops into its top slot.
 */
function GreyPiggyBankStation({ layout }: { layout: MutableRefObject<JourneyLayout> }) {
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
    const impact = Math.sin(chamberPulse * Math.PI);

    if (pigBody.current) {
      const idleBob = Math.sin(t * 2.4) * 0.035;
      const bounce = -impact * 0.08;
      pigBody.current.position.y = idleBob + bounce;
      pigBody.current.rotation.z = Math.sin(t * 1.6) * 0.025 + impact * 0.04;
    }
    if (snoutGroup.current) {
      snoutGroup.current.position.x = -1.36 + Math.sin(t * 3.2) * 0.02;
    }
    if (frontEar.current && backEar.current) {
      const wiggle = Math.sin(t * 3.6) * 0.1 + chamberPulse * 0.16;
      frontEar.current.rotation.z = 0.42 + wiggle;
      backEar.current.rotation.z = 0.42 - wiggle * 0.8;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = 0.35 + Math.sin(t * 4.5) * 0.28 + chamberPulse * 0.5;
      tailRef.current.rotation.x = 0.2 + Math.cos(t * 3.5) * 0.2;
    }
    if (sideDial.current) {
      sideDial.current.rotation.z = t * (1.2 + chamberPulse * 3.5);
    }
    if (slotRoller.current) {
      slotRoller.current.rotation.x = t * 2.5 + chamberPulse * 8;
    }
  });

  return (
    <group ref={pigBody} rotation={[0.04, -0.2, 0]}>
      {/* Rear sculpted satin-grey piggy torso half (behind the coin slot channel at z <= -0.20) */}
      <mesh position={[0, -0.02, -0.44]} scale={[1.38, 1.0, 0.28]}>
        <sphereGeometry args={[1.05, 48, 36]} />
        <meshPhysicalMaterial
          color="#7f868b"
          metalness={0.34}
          roughness={0.38}
          clearcoat={0.22}
          clearcoatRoughness={0.35}
        />
      </mesh>

      {/* SOLID Front Sculpted Satin-Grey Piggy Torso (in front of the coin at z >= +0.18) */}
      <mesh position={[0, -0.02, 0.48]} scale={[1.38, 1.0, 0.32]}>
        <sphereGeometry args={[1.05, 48, 36]} />
        <meshPhysicalMaterial
          color="#8f969b"
          metalness={0.36}
          roughness={0.33}
          clearcoat={0.28}
          clearcoatRoughness={0.28}
        />
      </mesh>

      {/* Animated Brushed Platinum 3D Vault Dial Medallion on the Piggy Bank's Belly (z = +0.83) */}
      <group ref={sideDial} position={[0, -0.04, 0.83]}>
        <mesh>
          <torusGeometry args={[0.42, 0.042, 16, 48]} />
          <meshPhysicalMaterial
            color="#e2e8f0"
            emissive="#64748b"
            emissiveIntensity={0.28}
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>
        {[0, 1].map((spoke) => (
          <mesh key={spoke} rotation={[0, 0, (spoke * Math.PI) / 2]}>
            <boxGeometry args={[0.76, 0.055, 0.04]} />
            <meshPhysicalMaterial color="#f8fafc" metalness={0.94} roughness={0.16} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.06, 24]} />
          <meshPhysicalMaterial
            color="#cbd5e1"
            emissive="#64748b"
            emissiveIntensity={0.35}
            metalness={0.88}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Top Coin Slot Saddle + Spinning Platinum Intake Roller on the Piggy Bank's Back */}
      <group position={[0, 0.96, 0]}>
        <mesh position={[-0.98, 0, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.62]} />
          <meshPhysicalMaterial color="#676f75" metalness={0.48} roughness={0.32} />
        </mesh>
        <mesh position={[0.98, 0, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.62]} />
          <meshPhysicalMaterial color="#676f75" metalness={0.48} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.02, 0.26]}>
          <boxGeometry args={[2.02, 0.14, 0.16]} />
          <meshPhysicalMaterial color="#9aa1a6" metalness={0.45} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.02, -0.24]}>
          <boxGeometry args={[2.02, 0.14, 0.14]} />
          <meshPhysicalMaterial color="#767e83" metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh ref={slotRoller} position={[0, 0.08, 0.28]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 1.76, 16]} />
          <meshPhysicalMaterial
            color="#e2e8f0"
            emissive="#64748b"
            emissiveIntensity={0.3}
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Sculpted Grey Pig Snout & Face (Left side) */}
      <group ref={snoutGroup} position={[-1.36, 0.0, 0.04]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.42, 0.52, 0.48, 36]} />
          <meshPhysicalMaterial color="#92999e" metalness={0.35} roughness={0.34} clearcoat={0.2} />
        </mesh>
        <mesh position={[-0.24, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.38, 0.055, 16, 40]} />
          <meshPhysicalMaterial color="#72797e" metalness={0.42} roughness={0.32} />
        </mesh>
        <mesh position={[-0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.37, 0.37, 0.04, 32]} />
          <meshPhysicalMaterial color="#838a8f" metalness={0.34} roughness={0.38} />
        </mesh>
        <mesh position={[-0.26, 0.04, 0.12]} scale={[0.6, 1.2, 0.8]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color="#272c30" roughness={0.65} />
        </mesh>
        <mesh position={[-0.26, 0.04, -0.12]} scale={[0.6, 1.2, 0.8]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color="#272c30" roughness={0.65} />
        </mesh>
      </group>

      {/* Expressive dark slate eyes */}
      <mesh position={[-1.06, 0.36, 0.68]}>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshPhysicalMaterial color="#1f2427" metalness={0.8} roughness={0.15} clearcoat={0.9} />
      </mesh>
      <mesh position={[-1.06, 0.36, -0.38]}>
        <sphereGeometry args={[0.085, 20, 20]} />
        <meshPhysicalMaterial color="#1f2427" metalness={0.8} roughness={0.15} clearcoat={0.9} />
      </mesh>

      {/* Two animated wiggling grey pig ears */}
      <mesh ref={frontEar} position={[-0.76, 0.88, 0.42]} rotation={[0.28, 0.18, 0.42]}>
        <coneGeometry args={[0.25, 0.52, 16]} />
        <meshPhysicalMaterial color="#7d8489" metalness={0.36} roughness={0.35} />
      </mesh>
      <mesh ref={backEar} position={[-0.76, 0.88, -0.32]} rotation={[-0.28, -0.18, 0.42]}>
        <coneGeometry args={[0.25, 0.52, 16]} />
        <meshPhysicalMaterial color="#747b80" metalness={0.36} roughness={0.36} />
      </mesh>

      {/* Four sturdy tapered grey piggy bank legs + burnished brass hooves */}
      {[
        [-0.72, -0.84, 0.34],
        [0.72, -0.84, 0.34],
        [-0.72, -0.84, -0.34],
        [0.72, -0.84, -0.34],
      ].map(([lx, ly, lz], idx) => (
        <group key={idx} position={[lx, ly, lz]}>
          <mesh>
            <cylinderGeometry args={[0.21, 0.16, 0.52, 24]} />
            <meshPhysicalMaterial color="#787f84" metalness={0.38} roughness={0.36} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.165, 0.175, 0.12, 24]} />
            <meshPhysicalMaterial color="#475569" metalness={0.78} roughness={0.24} />
          </mesh>
        </group>
      ))}

      {/* Animated twirling curly grey piggy tail on the right back */}
      <mesh ref={tailRef} position={[1.42, 0.22, -0.02]} rotation={[0.2, 0.3, 0.35]}>
        <torusGeometry args={[0.2, 0.055, 16, 36, Math.PI * 1.65]} />
        <meshPhysicalMaterial color="#7c8388" metalness={0.4} roughness={0.34} />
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
        <PoolDispenserStation layout={layout} />
      </StationGroup>

      <StationGroup center={2} layout={layout}>
        <SplitGateStation layout={layout} />
      </StationGroup>

      <StationGroup center={3} layout={layout}>
        <VaultBankStation layout={layout} />
      </StationGroup>

      <StationGroup center={4} layout={layout}>
        <ClarityScannerStation layout={layout} />
      </StationGroup>

      <StationGroup center={5} layout={layout}>
        <GreyPiggyBankStation layout={layout} />
      </StationGroup>
    </>
  );
}
