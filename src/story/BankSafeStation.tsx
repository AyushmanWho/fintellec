import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { smoothstep, stationMetrics } from "./journey";
import type { JourneyLayout } from "./useHomepageJourney";

function createRoundedSlabGeometry(
  halfW: number,
  halfH: number,
  radius: number,
  depth: number,
  bevel = 0.035,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW + radius, -halfH);
  shape.lineTo(halfW - radius, -halfH);
  shape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + radius);
  shape.lineTo(halfW, halfH - radius);
  shape.quadraticCurveTo(halfW, halfH, halfW - radius, halfH);
  shape.lineTo(-halfW + radius, halfH);
  shape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - radius);
  shape.lineTo(-halfW, -halfH + radius);
  shape.quadraticCurveTo(-halfW, -halfH, -halfW + radius, -halfH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 20,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function createPlinthBaseGeometry(): THREE.ExtrudeGeometry {
  const geo = createRoundedSlabGeometry(1.12, 0.78, 0.18, 0.12, 0.03);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createDialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#161d24";
    ctx.fillRect(0, 0, 256, 256);

    const cx = 128;
    const cy = 128;

    ctx.strokeStyle = "#d4a54c";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = major ? 90 : 98;
      const r2 = 109;
      ctx.strokeStyle = i === 0 ? "#10b981" : major ? "#f8fafc" : "#94a3b8";
      ctx.lineWidth = major ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createKeypadTexture(unlocked: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#11161c";
    ctx.fillRect(0, 0, 192, 256);

    // Top status screen
    ctx.fillStyle = unlocked ? "#064e3b" : "#1e293b";
    ctx.fillRect(20, 18, 152, 46);
    ctx.strokeStyle = unlocked ? "#34d399" : "#475569";
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 18, 152, 46);

    ctx.fillStyle = unlocked ? "#5fe3c6" : "#fbbf24";
    ctx.font = "700 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(unlocked ? "OPEN" : "VAULT", 96, 42);

    // 3x4 tactile metallic keypad buttons
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const bx = 26 + c * 50;
        const by = 82 + r * 40;
        ctx.fillStyle = r === 3 && c === 2 ? "#10b981" : "#27313d";
        ctx.fillRect(bx, by, 40, 30);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 15px ui-monospace, monospace";
        const label =
          r < 3 ? String(r * 3 + c + 1) : c === 0 ? "*" : c === 1 ? "0" : "✓";
        ctx.fillText(label, bx + 20, by + 16);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrassPlaqueTexture(
  label: string,
  fontSize = 24,
  bg = "#cfa046",
  fg = "#1d1810",
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 64);
    grad.addColorStop(0, bg);
    grad.addColorStop(0.5, "#e8c474");
    grad.addColorStop(1, "#b4832c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);

    ctx.strokeStyle = "#6e4e16";
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, 246, 54);

    ctx.fillStyle = fg;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGoalCardTexture(title: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f8faf8";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 38);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 18, 20);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(18, 56, 140, 12);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(18, 80, 96, 10);
    ctx.fillStyle = accentHex;
    ctx.fillRect(18, 102, 220, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Chapter 3 (#your-plans): Sculpted 3D Armored Bank Safe & Reserve Vault
 * - Heavy beveled gunmetal-steel body with antique brass corners, hinges, and top coin deposit slot
 * - Hinged front armored vault door swings smoothly open on the left hinge as the Hero Coin arrives,
 *   retracting 3 chrome locking bolts & turning a 5-spoke brass vault wheel
 * - Glowing gold-and-emerald interior treasury shelves frame the Hero Rupee Coin entering from above
 */
export function BankSafeStation({
  layout,
}: {
  layout: MutableRefObject<JourneyLayout>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const doorPivotRef = useRef<THREE.Group>(null);
  const vaultWheelRef = useRef<THREE.Group>(null);
  const boltRefs = useRef<(THREE.Mesh | null)[]>([]);
  const slotGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerLightRef = useRef<THREE.MeshStandardMaterial>(null);
  const statusLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const keypadMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const vaultGlowLightRef = useRef<THREE.PointLight>(null);
  const wasUnlockedRef = useRef(true);

  const smoothStateRef = useRef({
    doorOpen: 0.92,
    wheelSpin: 0,
    boltRetract: 1,
  });

  const plinthGeo = useMemo(() => createPlinthBaseGeometry(), []);
  const backBodyGeo = useMemo(() => createRoundedSlabGeometry(0.98, 0.96, 0.14, 0.54, 0.04), []);
  const topBottomLipGeo = useMemo(() => createRoundedSlabGeometry(0.98, 0.1, 0.05, 0.88, 0.03), []);
  const sideWallGeo = useMemo(() => createRoundedSlabGeometry(0.11, 0.96, 0.05, 0.88, 0.03), []);
  const doorSlabGeo = useMemo(() => createRoundedSlabGeometry(0.76, 0.78, 0.1, 0.12, 0.035), []);

  const dialTex = useMemo(() => createDialTexture(), []);
  const unlockedTex = useMemo(() => createKeypadTexture(true), []);
  const lockedTex = useMemo(() => createKeypadTexture(false), []);
  const vaultPlaqueTex = useMemo(() => createBrassPlaqueTexture("SAVINGS VAULT", 22), []);
  const tripGoalTex = useMemo(() => createGoalCardTexture("GOA TRIP", "#0f766e"), []);
  const emergencyGoalTex = useMemo(() => createGoalCardTexture("EMERGENCY", "#1d4ed8"), []);

  useEffect(() => {
    return () => {
      plinthGeo.dispose();
      backBodyGeo.dispose();
      topBottomLipGeo.dispose();
      sideWallGeo.dispose();
      doorSlabGeo.dispose();
      dialTex.dispose();
      unlockedTex.dispose();
      lockedTex.dispose();
      vaultPlaqueTex.dispose();
      tripGoalTex.dispose();
      emergencyGoalTex.dispose();
    };
  }, [
    backBodyGeo,
    dialTex,
    doorSlabGeo,
    emergencyGoalTex,
    lockedTex,
    plinthGeo,
    sideWallGeo,
    topBottomLipGeo,
    tripGoalTex,
    unlockedTex,
    vaultPlaqueTex,
  ]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 3);

    // Hold the vault door wide open from before coin entry until after it completely exits the front doorway
    const doorHold = smoothstep(2.58, 2.74, chapter) * (1 - smoothstep(3.46, 3.66, chapter));
    const openSignal = Math.max(0.18, doorHold);
    const targetWheel = (entryGate + chamberPulse * 1.8 + exitGate * 0.6) * Math.PI * 1.1;
    const targetBolt = doorHold;

    const alpha = 1 - Math.exp(-9 * dt);
    const s = smoothStateRef.current;
    s.doorOpen = THREE.MathUtils.lerp(s.doorOpen, openSignal, alpha);
    s.wheelSpin = THREE.MathUtils.lerp(s.wheelSpin, targetWheel, alpha);
    s.boltRetract = THREE.MathUtils.lerp(s.boltRetract, targetBolt, alpha);

    if (
      Math.abs(openSignal - s.doorOpen) > 0.004 ||
      Math.abs(targetWheel - s.wheelSpin) > 0.005 ||
      Math.abs(targetBolt - s.boltRetract) > 0.005
    ) {
      invalidate();
    }

    if (doorPivotRef.current) {
      // Negative Y rotation swings the left-hinged door cleanly out to the left (-X / +Z),
      // leaving the central interior chamber & Hero Rupee Coin 100% unobstructed.
      doorPivotRef.current.rotation.y = -s.doorOpen * 1.76;
    }

    if (vaultWheelRef.current) {
      vaultWheelRef.current.rotation.z = -s.wheelSpin;
    }

    boltRefs.current.forEach((bolt) => {
      if (!bolt) return;
      bolt.position.x = 1.54 - s.boltRetract * 0.1;
    });

    if (slotGlowMatRef.current) {
      slotGlowMatRef.current.emissiveIntensity = 0.45 + (entryGate + chamberPulse) * 0.95;
    }
    if (innerLightRef.current) {
      innerLightRef.current.emissiveIntensity = 0.16 + chamberPulse * 0.24;
    }
    if (vaultGlowLightRef.current) {
      vaultGlowLightRef.current.intensity = 0.34 + (chamberPulse + entryGate) * 0.22;
    }
    const unlocked = doorHold > 0.25;
    if (statusLedRef.current) {
      statusLedRef.current.color.set(unlocked ? "#34d399" : "#f59e0b");
      statusLedRef.current.emissive.set(unlocked ? "#10b981" : "#d97706");
      statusLedRef.current.emissiveIntensity = unlocked ? 1.15 : 0.65;
    }
    if (keypadMatRef.current && wasUnlockedRef.current !== unlocked) {
      wasUnlockedRef.current = unlocked;
      keypadMatRef.current.map = unlocked ? unlockedTex : lockedTex;
      keypadMatRef.current.needsUpdate = true;
      invalidate();
    }
  });

  return (
    <group rotation={[0.07, -0.32, 0]} position={[0, -0.04, 0]}>
      {/* Ground Contact Shadow under the 4 Brass Safe Feet */}
      <mesh position={[0.02, -1.24, 0.06]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.38, 0.96, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#161b20" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Stepped Charcoal & Cream Stone Armored Plinth Base + 4 Brass Heavy Feet */}
      <group position={[0, -1.04, 0.02]}>
        <mesh geometry={plinthGeo}>
          <meshStandardMaterial color="#1c242d" metalness={0.25} roughness={0.55} />
        </mesh>
        {[
          [-0.92, -0.14, 0.58],
          [0.92, -0.14, 0.58],
          [-0.92, -0.14, -0.58],
          [0.92, -0.14, -0.58],
        ].map(([fx, fy, fz], idx) => (
          <mesh key={idx} position={[fx, fy, fz]}>
            <cylinderGeometry args={[0.095, 0.125, 0.09, 20]} />
            <meshStandardMaterial color="#ba8934" metalness={0.58} roughness={0.32} />
          </mesh>
        ))}
      </group>

      {/* Heavy Armored Gunmetal-Steel Safe Cabinet Body (open recessed front chamber around z = 0) */}
      <group>
        {/* Solid Rear Treasury Wall (behind Hero Coin path) */}
        <mesh geometry={backBodyGeo} position={[0, 0, -0.46]}>
          <meshStandardMaterial color="#1e2732" metalness={0.36} roughness={0.44} />
        </mesh>

        {/* Deep Emerald-Navy Satin Interior Lining Panel providing high contrast behind Hero Coin */}
        <mesh position={[0, 0, -0.16]}>
          <boxGeometry args={[1.54, 1.54, 0.04]} />
          <meshStandardMaterial
            ref={innerLightRef}
            color="#0e1b22"
            metalness={0.18}
            roughness={0.72}
            emissive="#07221d"
            emissiveIntensity={0.22}
          />
        </mesh>

        {/* Subtle Treasury Interior Accent Light from upper-right avoiding frontal glare on Coin */}
        <pointLight
          ref={vaultGlowLightRef}
          position={[0.34, 0.58, -0.06]}
          distance={2.6}
          decay={2}
          color="#fde6b4"
          intensity={0.45}
        />

        {/* Subtle Inner Illuminated Gold Vault Halo Ring framing the rigid Hero Coin (r = 0.64) */}
        <mesh position={[0, 0.04, -0.125]}>
          <torusGeometry args={[0.64, 0.026, 14, 48]} />
          <meshStandardMaterial
            color="#e6b858"
            metalness={0.62}
            roughness={0.28}
            emissive="#9a6b19"
            emissiveIntensity={0.34}
          />
        </mesh>

        {/* Left & Right Thick Armored Side Walls */}
        <mesh geometry={sideWallGeo} position={[-0.89, 0, 0.02]}>
          <meshStandardMaterial color="#25303d" metalness={0.38} roughness={0.42} />
        </mesh>
        <mesh geometry={sideWallGeo} position={[0.89, 0, 0.02]}>
          <meshStandardMaterial color="#25303d" metalness={0.38} roughness={0.42} />
        </mesh>

        {/* Brushed Steel Right-Side Carry / Reinforcement Handle Bar */}
        <group position={[1.05, 0, 0.02]}>
          <mesh position={[0, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.14, 14]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.66} roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.14, 14]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.66} roughness={0.28} />
          </mesh>
          <mesh position={[0.055, 0, 0]}>
            <cylinderGeometry args={[0.038, 0.038, 0.78, 16]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>
        </group>

        {/* Top & Bottom Armored Frame Beams (with center Top Coin Intake Channel Open) */}
        <mesh geometry={topBottomLipGeo} position={[0, -0.89, 0.02]}>
          <meshStandardMaterial color="#25303d" metalness={0.38} roughness={0.42} />
        </mesh>
        {/* Sloped Antique-Brass Front Doorway Threshold Ramp guiding Coin cleanly OUT over the front lip */}
        <group position={[0, -0.78, 0.56]} rotation={[0.34, 0, 0]}>
          <mesh>
            <boxGeometry args={[1.38, 0.04, 0.62]} />
            <meshStandardMaterial color="#222b36" metalness={0.44} roughness={0.4} />
          </mesh>
          {([-0.68, 0.68] as const).map((rx) => (
            <mesh key={rx} position={[rx, 0.035, 0]}>
              <boxGeometry args={[0.045, 0.075, 0.62]} />
              <meshStandardMaterial color="#cfa046" metalness={0.6} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, -0.008, 0.31]}>
            <boxGeometry args={[1.4, 0.044, 0.036]} />
            <meshStandardMaterial color="#e0b252" metalness={0.62} roughness={0.28} />
          </mesh>
        </group>
        {/* Split Upper Roof Beams leaving a crisp centered top slot at z = 0 (depth 0.30, width 1.44) */}
        <mesh position={[0, 0.89, -0.3]}>
          <boxGeometry args={[1.94, 0.2, 0.28]} />
          <meshStandardMaterial color="#25303d" metalness={0.38} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.89, 0.32]}>
          <boxGeometry args={[1.94, 0.2, 0.3]} />
          <meshStandardMaterial color="#25303d" metalness={0.38} roughness={0.42} />
        </mesh>

        {/* Top Machined Antique Brass Coin Deposit Slot Hood (clear opening = 1.36 x 0.28 for rigid coin!) */}
        <group position={[0, 1.04, 0]}>
          <mesh position={[-0.78, 0, 0]}>
            <boxGeometry args={[0.2, 0.12, 0.38]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>
          <mesh position={[0.78, 0, 0]}>
            <boxGeometry args={[0.2, 0.12, 0.38]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.165]}>
            <boxGeometry args={[1.56, 0.11, 0.07]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.165]}>
            <boxGeometry args={[1.56, 0.11, 0.07]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>
          {/* Glowing Emerald Coin Deposit Intake Beacon */}
          <mesh position={[0, 0.06, 0.165]}>
            <boxGeometry args={[1.28, 0.025, 0.032]} />
            <meshStandardMaterial
              ref={slotGlowMatRef}
              color="#34d399"
              emissive="#10b981"
              emissiveIntensity={0.85}
            />
          </mesh>
        </group>

        {/* Engraved Antique Brass "RESERVE VAULT" Top Crown Plaque */}
        <mesh position={[0, 0.89, 0.48]}>
          <boxGeometry args={[0.92, 0.16, 0.024]} />
          <meshStandardMaterial map={vaultPlaqueTex} metalness={0.44} roughness={0.36} />
        </mesh>

        {/* Front Brass Corner Studs & Digital Keypad Module on Upper-Right Frame */}
        <group position={[0.91, 0.42, 0.47]}>
          <mesh>
            <boxGeometry args={[0.2, 0.27, 0.05]} />
            <meshStandardMaterial color="#151b22" metalness={0.35} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, 0.028]}>
            <planeGeometry args={[0.165, 0.23]} />
            <meshStandardMaterial
              ref={keypadMatRef}
              map={unlockedTex}
              roughness={0.38}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, 0.16, 0.015]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial
              ref={statusLedRef}
              color="#34d399"
              emissive="#10b981"
              emissiveIntensity={0.9}
            />
          </mesh>
        </group>

        {/* 2 Heavy Machined Antique Brass Barrel Hinges on Left Frame */}
        {[-0.46, 0.46].map((hy) => (
          <group key={hy} position={[-0.84, hy, 0.46]}>
            <mesh>
              <cylinderGeometry args={[0.055, 0.055, 0.24, 18]} />
              <meshStandardMaterial color="#cfa046" metalness={0.62} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.13, 0]}>
              <sphereGeometry args={[0.045, 14, 14]} />
              <meshStandardMaterial color="#e3b963" metalness={0.64} roughness={0.26} />
            </mesh>
          </group>
        ))}

        {/* INTERIOR TREASURY SHELVES & GOAL RESERVES (Visible inside the open vault around the Hero Coin!) */}
        {/* Lower Steel & Brass Treasury Shelf at y = -0.64 */}
        <group position={[0, -0.64, -0.02]}>
          <mesh>
            <boxGeometry args={[1.52, 0.045, 0.46]} />
            <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0, 0.235]}>
            <boxGeometry args={[1.52, 0.042, 0.02]} />
            <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.3} />
          </mesh>

          {/* Left Coin Stack ("Savings") */}
          {[-0.58, -0.43].map((cx, sIdx) => (
            <group key={cx} position={[cx, 0.025, 0.05]}>
              {Array.from({ length: sIdx === 0 ? 4 : 3 }).map((_, ci) => (
                <mesh key={ci} position={[0, ci * 0.032 + 0.016, 0]}>
                  <cylinderGeometry args={[0.082, 0.082, 0.026, 20]} />
                  <meshStandardMaterial color="#e0b252" metalness={0.62} roughness={0.26} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Emerald Goa Goal Passbook & Blue Emergency Reserve Passbook on Right */}
          <group position={[0.48, 0.14, 0.04]} rotation={[0, -0.22, 0]}>
            <mesh>
              <boxGeometry args={[0.28, 0.18, 0.055]} />
              <meshPhysicalMaterial color="#0f766e" roughness={0.32} clearcoat={0.55} />
            </mesh>
            <mesh position={[0, 0, 0.029]}>
              <planeGeometry args={[0.25, 0.15]} />
              <meshStandardMaterial map={tripGoalTex} roughness={0.4} />
            </mesh>
          </group>

          <group position={[0.58, 0.12, -0.07]} rotation={[0, -0.1, 0]}>
            <mesh>
              <boxGeometry args={[0.25, 0.16, 0.048]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.32} clearcoat={0.55} />
            </mesh>
            <mesh position={[0, 0, 0.026]}>
              <planeGeometry args={[0.22, 0.13]} />
              <meshStandardMaterial map={emergencyGoalTex} roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Upper Gold Bullion & Coin Stack tucked cleanly in Back-Left Corner (leaves Hero Coin path clear) */}
        <group position={[-0.55, 0.56, -0.12]}>
          <mesh rotation={[0, 0.18, 0]}>
            <boxGeometry args={[0.32, 0.095, 0.15]} />
            <meshStandardMaterial color="#e5b85c" metalness={0.68} roughness={0.24} />
          </mesh>
          <mesh position={[0.04, 0.085, 0]} rotation={[0, 0.12, 0]}>
            <boxGeometry args={[0.26, 0.08, 0.13]} />
            <meshStandardMaterial color="#d4a342" metalness={0.66} roughness={0.26} />
          </mesh>
        </group>

        {/* HINGED HEAVY ARMORED VAULT DOOR (swings open on Left Hinge x = -0.78, z = +0.46) */}
        <group ref={doorPivotRef} position={[-0.78, 0, 0.46]}>
          {/* Door Slab offset +0.78 from left hinge */}
          <mesh geometry={doorSlabGeo} position={[0.78, 0, 0]}>
            <meshStandardMaterial color="#2a3544" metalness={0.46} roughness={0.36} />
          </mesh>

          {/* Machined Matte-Steel Interior Locking Mechanism Plate (low-glare recessed door liner) */}
          <group position={[0.78, 0, -0.078]}>
            <mesh>
              <boxGeometry args={[1.22, 1.28, 0.024]} />
              <meshStandardMaterial color="#1d2631" metalness={0.26} roughness={0.66} />
            </mesh>
            <mesh position={[0, 0, -0.014]}>
              <boxGeometry args={[1.08, 1.14, 0.016]} />
              <meshStandardMaterial color="#273342" metalness={0.24} roughness={0.64} />
            </mesh>
            {[-0.4, 0, 0.4].map((ry) => (
              <mesh key={ry} position={[0.04, ry, -0.024]}>
                <boxGeometry args={[1.04, 0.06, 0.02]} />
                <meshStandardMaterial color="#c9993f" metalness={0.54} roughness={0.34} />
              </mesh>
            ))}
          </group>

          {/* Outer Polished Antique Brass Trim Frame on Door Front */}
          <mesh position={[0.78, 0, 0.072]}>
            <torusGeometry args={[0.56, 0.036, 16, 48]} />
            <meshStandardMaterial color="#cfa046" metalness={0.62} roughness={0.28} />
          </mesh>

          {/* Crisp Combination Dial Gauge Ring on Door Face */}
          <mesh position={[0.78, 0, 0.072]}>
            <circleGeometry args={[0.52, 40]} />
            <meshStandardMaterial map={dialTex} metalness={0.28} roughness={0.42} />
          </mesh>

          {/* 3 Brushed Chrome Retractable Locking Bolts protruding on Right Door Edge */}
          {[-0.42, 0, 0.42].map((by, idx) => (
            <mesh
              key={by}
              ref={(el) => {
                boltRefs.current[idx] = el;
              }}
              position={[1.54, by, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.044, 0.044, 0.22, 16]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.22} />
            </mesh>
          ))}

          {/* Spinning 5-Spoke Antique Brass & Chrome Vault Handwheel */}
          <group ref={vaultWheelRef} position={[0.78, 0, 0.145]}>
            <mesh>
              <torusGeometry args={[0.31, 0.038, 16, 48]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.24} />
            </mesh>
            {[0, 1, 2, 3, 4].map((spokeIdx) => {
              const angle = (spokeIdx * Math.PI * 2) / 5;
              return (
                <mesh
                  key={spokeIdx}
                  position={[Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0]}
                  rotation={[0, 0, angle]}
                >
                  <cylinderGeometry args={[0.022, 0.022, 0.3, 12]} />
                  <meshStandardMaterial color="#cfa046" metalness={0.62} roughness={0.28} />
                </mesh>
              );
            })}
            {/* Center Vault Hub Cap with Emerald Enamel Inlay */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.105, 0.12, 0.09, 24]} />
              <meshStandardMaterial color="#cfa046" metalness={0.62} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.068, 0.068, 0.015, 24]} />
              <meshPhysicalMaterial color="#14806e" roughness={0.24} clearcoat={0.75} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
