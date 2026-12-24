import { useFrame } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MONTH_TIMELINE_EVENTS, computeMonthDaySnapshot } from "../lib/studentFinance";
import { getStoryInteractiveState, stationMetrics } from "./journey";
import type { JourneyLayout } from "./useHomepageJourney";

function createClosedFrameTube(
  points: THREE.Vector3[],
  radius: number,
  tubularSegments = 88,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.16);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 12, true);
}

function createOpenFrameTube(
  points: THREE.Vector3[],
  radius: number,
  tubularSegments = 48,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.2);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 12, false);
}

function createLaptopScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 160);
    grad.addColorStop(0, "#0b1a18");
    grad.addColorStop(1, "#13302b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);

    ctx.fillStyle = "rgba(56, 188, 166, 0.22)";
    ctx.fillRect(16, 16, 224, 24);
    ctx.fillStyle = "#48d1b5";
    ctx.fillRect(24, 24, 56, 8);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(184, 24, 44, 8);

    const heights = [36, 52, 42, 68, 54, 76, 60];
    heights.forEach((h, i) => {
      ctx.fillStyle = i === 5 ? "#5fe3c6" : "rgba(95, 227, 198, 0.48)";
      ctx.fillRect(24 + i * 30, 134 - h, 18, h);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFestPassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 220;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#161a1e";
    ctx.fillRect(0, 0, 160, 220);

    ctx.fillStyle = "#9c7a4c";
    ctx.fillRect(0, 0, 160, 52);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 22px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FEST PASS", 80, 34);

    ctx.strokeStyle = "#38bca6";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(80, 122, 36, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#e2ece9";
    ctx.font = "600 16px monospace";
    ctx.fillText("CAMPUS LIVE", 80, 188);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMetroCardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 220;
  canvas.height = 140;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 220, 140);
    grad.addColorStop(0, "#239e88");
    grad.addColorStop(1, "#125c4f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 220, 140);

    ctx.fillStyle = "#e6d19a";
    ctx.fillRect(24, 52, 34, 26);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 18px Inter, sans-serif";
    ctx.fillText("METRO PASS", 24, 34);

    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.font = "600 12px monospace";
    ctx.fillText("UNLIMITED CAMPUS", 24, 112);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHangTagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 200;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f7f9f8";
    ctx.fillRect(0, 0, 160, 200);

    ctx.fillStyle = "#161b1e";
    ctx.fillRect(0, 0, 160, 48);

    ctx.fillStyle = "#38bca6";
    ctx.beginPath();
    ctx.arc(80, 24, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#161b1e";
    ctx.font = '700 62px Georgia, "Times New Roman", serif';
    ctx.textAlign = "center";
    ctx.fillText("₹", 80, 122);

    ctx.fillStyle = "#4b5563";
    ctx.font = "700 17px Inter, sans-serif";
    ctx.fillText("POOL", 80, 166);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const DECK_FLOOR_Y = -0.36;
const UPPER_SHELF_Y = 0.11;

/**
 * Compute tapered horizontal perimeter coordinates at height fraction u (0 = floor, 1 = sloped rim).
 */
function basketPerimeterAt(u: number): THREE.Vector3[] {
  const halfX = THREE.MathUtils.lerp(0.61, 0.76, u);
  const backZ = THREE.MathUtils.lerp(-0.62, -0.74, u);
  const frontZ = THREE.MathUtils.lerp(0.62, 0.74, u);
  const yBack = THREE.MathUtils.lerp(DECK_FLOOR_Y, 0.56, u);
  const yFront = THREE.MathUtils.lerp(DECK_FLOOR_Y, 0.44, u);
  const r = THREE.MathUtils.lerp(0.11, 0.14, u);

  return [
    new THREE.Vector3(-halfX + r, yFront, frontZ),
    new THREE.Vector3(halfX - r, yFront, frontZ),
    new THREE.Vector3(halfX, yFront, frontZ - r),
    new THREE.Vector3(halfX, yBack, backZ + r),
    new THREE.Vector3(halfX - r, yBack, backZ),
    new THREE.Vector3(-halfX + r, yBack, backZ),
    new THREE.Vector3(-halfX, yBack, backZ + r),
    new THREE.Vector3(-halfX, yFront, frontZ - r),
  ];
}

type CartItemSlot = {
  day: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
};

const LOWER_Y = DECK_FLOOR_Y + 0.024;
const SHELF_Y = UPPER_SHELF_Y + 0.015;

// Stepped amphitheater layout:
// - Lower deck holds 5 non-overlapping items in front & middle rows
// - Fold-out upper rear wire utility tray holds 3 elevated items clearly visible behind
const CART_ITEM_SLOTS: readonly CartItemSlot[] = [
  { day: MONTH_TIMELINE_EVENTS[0].day, x: -0.39, y: LOWER_Y, z: -0.02, rotY: 0.12 }, // Day 2: Bento crate + stainless flask
  { day: MONTH_TIMELINE_EVENTS[1].day, x: 0.36, y: SHELF_Y, z: -0.41, rotY: -0.22 }, // Day 5: Coffee tumbler + Metro card (upper shelf right)
  { day: MONTH_TIMELINE_EVENTS[2].day, x: 0.01, y: LOWER_Y, z: 0.04, rotY: -0.14 }, // Day 9: Course books + Open Laptop (center deck)
  { day: MONTH_TIMELINE_EVENTS[3].day, x: -0.36, y: LOWER_Y, z: 0.37, rotY: 0.32 }, // Day 13: Studio headphones (front-left deck)
  { day: MONTH_TIMELINE_EVENTS[4].day, x: 0.37, y: LOWER_Y, z: 0.34, rotY: -0.28 }, // Day 17: Fest pass & camera (front-right deck)
  { day: MONTH_TIMELINE_EVENTS[5].day, x: -0.32, y: SHELF_Y, z: -0.42, rotY: 0.14 }, // Day 21: Weekend suitcase (upper shelf left)
  { day: MONTH_TIMELINE_EVENTS[6].day, x: 0.4, y: LOWER_Y, z: -0.01, rotY: -0.18 }, // Day 25: Kraft tote + lab prints (mid-right deck)
  { day: MONTH_TIMELINE_EVENTS[7].day, x: 0.03, y: SHELF_Y, z: -0.4, rotY: 0.08 }, // Day 28: Exam coffee + Emerald Fintellec coin (upper shelf center)
];

/**
 * Chapter 1 (#student-life): Architectural Brushed-Titanium & Smoked-Glass Shopping Cart.
 * Syncs live with Day 1 -> Day 30 so student items drop onto the lower deck and upper utility
 * tray, compress the dual-cradle suspension pistons, and drain the side-rail balance meter.
 */
export function StudentCartStation({
  layout,
}: {
  layout: MutableRefObject<JourneyLayout>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const basketGroupRef = useRef<THREE.Group>(null);
  const tagRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const gaugeFillRef = useRef<THREE.Mesh>(null);
  const gaugeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shockCoilRefs = useRef<(THREE.Group | null)[]>([]);
  const itemRefs = useRef<(THREE.Group | null)[]>([]);

  const itemAnimRef = useRef<number[]>(CART_ITEM_SLOTS.map(() => 0));
  const prevTriggeredRef = useRef<boolean[]>(CART_ITEM_SLOTS.map(() => false));
  const dropImpulseRef = useRef(0);
  const dropVelRef = useRef(0);
  const smoothUtilRef = useRef(0);
  const prevDayRef = useRef(1);
  const tagSwingRef = useRef(0);

  const gaugeScratch = useMemo(() => new THREE.Color("#1c7c6a"), []);
  const calmColor = useMemo(() => new THREE.Color("#1c7c6a"), []);
  const tightColor = useMemo(() => new THREE.Color("#d28718"), []);
  const squeezeColor = useMemo(() => new THREE.Color("#a53444"), []);
  const targetColor = useMemo(() => new THREE.Color(), []);

  // Crisp procedural textures
  const laptopTex = useMemo(() => createLaptopScreenTexture(), []);
  const festTex = useMemo(() => createFestPassTexture(), []);
  const metroTex = useMemo(() => createMetroCardTexture(), []);
  const tagTex = useMemo(() => createHangTagTexture(), []);

  // Procedural Shopping Cart wireframe geometries
  const geometries = useMemo(() => {

    const chassisTube = createClosedFrameTube(
      [
        new THREE.Vector3(-0.46, -0.73, 0.56),
        new THREE.Vector3(0.46, -0.73, 0.56),
        new THREE.Vector3(0.54, -0.73, 0.1),
        new THREE.Vector3(0.54, -0.73, -0.6),
        new THREE.Vector3(-0.54, -0.73, -0.6),
        new THREE.Vector3(-0.54, -0.73, 0.1),
      ],
      0.034,
      84,
    );

    // Swept structural A-frame cradle arms bridging chassis up to basket floor collars
    const rearStrutLeft = createOpenFrameTube(
      [
        new THREE.Vector3(-0.54, -0.73, -0.6),
        new THREE.Vector3(-0.55, -0.59, -0.52),
        new THREE.Vector3(-0.53, -0.45, -0.42),
      ],
      0.028,
      24,
    );
    const rearStrutRight = createOpenFrameTube(
      [
        new THREE.Vector3(0.54, -0.73, -0.6),
        new THREE.Vector3(0.55, -0.59, -0.52),
        new THREE.Vector3(0.53, -0.45, -0.42),
      ],
      0.028,
      24,
    );
    const frontStrutLeft = createOpenFrameTube(
      [
        new THREE.Vector3(-0.47, -0.73, 0.52),
        new THREE.Vector3(-0.5, -0.59, 0.44),
        new THREE.Vector3(-0.51, -0.45, 0.36),
      ],
      0.026,
      24,
    );
    const frontStrutRight = createOpenFrameTube(
      [
        new THREE.Vector3(0.47, -0.73, 0.52),
        new THREE.Vector3(0.5, -0.59, 0.44),
        new THREE.Vector3(0.51, -0.45, 0.36),
      ],
      0.026,
      24,
    );
    // Diagonal X-brace connecting rear axle forward to front deck collar
    const midBraceLeft = createOpenFrameTube(
      [
        new THREE.Vector3(-0.53, -0.73, -0.15),
        new THREE.Vector3(-0.52, -0.54, -0.38),
      ],
      0.018,
      16,
    );
    const midBraceRight = createOpenFrameTube(
      [
        new THREE.Vector3(0.53, -0.73, -0.15),
        new THREE.Vector3(0.52, -0.54, -0.38),
      ],
      0.018,
      16,
    );

    const topRimTube = createClosedFrameTube(basketPerimeterAt(1), 0.031, 96);
    const midBandUpper = createClosedFrameTube(basketPerimeterAt(0.68), 0.013, 84);
    const midBandLower = createClosedFrameTube(basketPerimeterAt(0.35), 0.013, 84);
    const floorRimTube = createClosedFrameTube(basketPerimeterAt(0), 0.025, 84);

    // Dual sweeping handle risers connected into one seamless push-bar arch
    const handleArch = createOpenFrameTube(
      [
        new THREE.Vector3(-0.74, 0.54, -0.7),
        new THREE.Vector3(-0.71, 0.72, -0.88),
        new THREE.Vector3(-0.67, 0.86, -1.04),
        new THREE.Vector3(0.0, 0.87, -1.07),
        new THREE.Vector3(0.67, 0.86, -1.04),
        new THREE.Vector3(0.71, 0.72, -0.88),
        new THREE.Vector3(0.74, 0.54, -0.7),
      ],
      0.03,
      64,
    );

    // 4 seamless corner struts from floor to rim
    const cornerFl = createOpenFrameTube(
      [new THREE.Vector3(-0.6, DECK_FLOOR_Y, 0.61), new THREE.Vector3(-0.75, 0.44, 0.73)],
      0.022,
      16,
    );
    const cornerFr = createOpenFrameTube(
      [new THREE.Vector3(0.6, DECK_FLOOR_Y, 0.61), new THREE.Vector3(0.75, 0.44, 0.73)],
      0.022,
      16,
    );
    const cornerBl = createOpenFrameTube(
      [new THREE.Vector3(-0.6, DECK_FLOOR_Y, -0.61), new THREE.Vector3(-0.75, 0.56, -0.73)],
      0.024,
      16,
    );
    const cornerBr = createOpenFrameTube(
      [new THREE.Vector3(0.6, DECK_FLOOR_Y, -0.61), new THREE.Vector3(0.75, 0.56, -0.73)],
      0.024,
      16,
    );

    // Upper rear wire utility tray perimeter frame
    const upperTrayRim = createClosedFrameTube(
      [
        new THREE.Vector3(-0.62, UPPER_SHELF_Y, -0.24),
        new THREE.Vector3(0.62, UPPER_SHELF_Y, -0.24),
        new THREE.Vector3(0.65, UPPER_SHELF_Y, -0.63),
        new THREE.Vector3(-0.65, UPPER_SHELF_Y, -0.63),
      ],
      0.015,
      48,
    );

    // Smoked glass side panel
    const sideGlassShape = new THREE.Shape();
    sideGlassShape.moveTo(-0.56, DECK_FLOOR_Y + 0.04);
    sideGlassShape.lineTo(0.56, DECK_FLOOR_Y + 0.04);
    sideGlassShape.lineTo(0.69, 0.41);
    sideGlassShape.lineTo(-0.69, 0.52);
    sideGlassShape.closePath();
    const sideGlass = new THREE.ShapeGeometry(sideGlassShape);

    return {
      chassisTube,
      rearStrutLeft,
      rearStrutRight,
      frontStrutLeft,
      frontStrutRight,
      midBraceLeft,
      midBraceRight,
      topRimTube,
      midBandUpper,
      midBandLower,
      floorRimTube,
      handleArch,
      cornerFl,
      cornerFr,
      cornerBl,
      cornerBr,
      upperTrayRim,
      sideGlass,
    };
  }, []);

  // Fine vertical wire struts along left, right, front, and back tapered walls
  const wireBars = useMemo(() => {
    const bars: { pos: [number, number, number]; quat: THREE.Quaternion; len: number }[] = [];
    const yAxis = new THREE.Vector3(0, 1, 0);

    const addBar = (a: THREE.Vector3, b: THREE.Vector3) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const pos = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(yAxis, dir.normalize());
      bars.push({ pos: [pos.x, pos.y, pos.z], quat, len });
    };

    for (const side of [-1, 1]) {
      for (const zFrac of [-0.42, -0.14, 0.14, 0.42]) {
        const zBot = zFrac * 1.12;
        const zTop = zFrac * 1.34;
        const yTop = THREE.MathUtils.lerp(0.56, 0.44, (zFrac + 0.5) / 1.0);
        addBar(
          new THREE.Vector3(side * 0.61, DECK_FLOOR_Y, zBot),
          new THREE.Vector3(side * 0.76, yTop, zTop),
        );
      }
    }

    for (const xFrac of [-0.42, -0.14, 0.14, 0.42]) {
      addBar(
        new THREE.Vector3(xFrac * 1.08, DECK_FLOOR_Y, 0.62),
        new THREE.Vector3(xFrac * 1.34, 0.44, 0.74),
      );
      addBar(
        new THREE.Vector3(xFrac * 1.08, DECK_FLOOR_Y, -0.62),
        new THREE.Vector3(xFrac * 1.34, 0.56, -0.74),
      );
    }

    return bars;
  }, []);

  useEffect(() => {
    return () => {
      laptopTex.dispose();
      festTex.dispose();
      metroTex.dispose();
      tagTex.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [festTex, geometries, laptopTex, metroTex, tagTex]);

  useFrame(({ clock }, rawDelta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDelta, 1 / 20);
    const { chapter } = layout.current;
    const { chamberPulse } = stationMetrics(chapter, 1);

    const interactive = getStoryInteractiveState();
    const monthDay = interactive.monthDay;
    const chargeRatio = interactive.poolChargeRatio;
    const snap = computeMonthDaySnapshot(monthDay);
    const util = snap.utilizationPct;

    smoothUtilRef.current = THREE.MathUtils.lerp(smoothUtilRef.current, util, 0.14);

    const rollShift = Math.sin(t * 0.85) * 0.02;
    if (rootRef.current) {
      rootRef.current.rotation.y = -0.34 + Math.sin(t * 0.45) * 0.032;
      rootRef.current.position.z = rollShift;
    }

    wheelRefs.current.forEach((wheel, wi) => {
      if (!wheel) return;
      wheel.rotation.x = rollShift * 9.5 + Math.sin(t * 0.85 + wi * 0.1) * 0.08;
    });

    CART_ITEM_SLOTS.forEach((slot, i) => {
      const triggered = monthDay >= slot.day;
      if (triggered && !prevTriggeredRef.current[i] && monthDay >= prevDayRef.current) {
        dropVelRef.current -= 0.65;
        tagSwingRef.current += 0.52;
      }
      prevTriggeredRef.current[i] = triggered;

      const target = triggered ? 1 : 0;
      const speed = triggered ? 5.4 : 6.8;
      const current = itemAnimRef.current[i];
      const next =
        target > current
          ? Math.min(1, current + dt * speed)
          : Math.max(0, current - dt * speed);
      itemAnimRef.current[i] = next;

      const itemGroup = itemRefs.current[i];
      if (itemGroup) {
        if (next <= 0.01) {
          itemGroup.visible = false;
        } else {
          itemGroup.visible = true;
          const easeOut = 1 - Math.pow(1 - next, 3);
          const dropY = Math.pow(1 - easeOut, 2) * 1.05;
          const settleBounce = Math.sin(next * Math.PI) * 0.04 * (1 - next);
          const s = THREE.MathUtils.clamp(0.38 + easeOut * 0.62, 0.01, 1.03);
          itemGroup.position.set(slot.x, slot.y + dropY + settleBounce, slot.z);
          itemGroup.rotation.set(
            (1 - easeOut) * 0.22,
            slot.rotY + (1 - easeOut) * 0.35,
            (1 - easeOut) * -0.15,
          );
          itemGroup.scale.setScalar(s);
        }
      }
    });
    prevDayRef.current = monthDay;

    dropVelRef.current += -dropImpulseRef.current * 44 * dt;
    dropVelRef.current *= Math.exp(-9.5 * dt);
    dropImpulseRef.current += dropVelRef.current * dt;

    const loadSink = -(smoothUtilRef.current / 100) * 0.068;
    const idleBreath = Math.sin(t * 1.2) * 0.008 + chamberPulse * 0.02;
    const basketY = loadSink + dropImpulseRef.current + idleBreath;

    if (basketGroupRef.current) {
      basketGroupRef.current.position.y = THREE.MathUtils.lerp(
        basketGroupRef.current.position.y,
        basketY,
        0.25,
      );
      basketGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        basketGroupRef.current.rotation.x,
        (smoothUtilRef.current / 100) * 0.024 + dropImpulseRef.current * 0.36,
        0.18,
      );
    }

    const springCompression = THREE.MathUtils.clamp(1 + basketY * 3.8, 0.72, 1.08);
    shockCoilRefs.current.forEach((coil) => {
      if (!coil) return;
      coil.scale.y = springCompression;
    });

    tagSwingRef.current *= Math.exp(-3.4 * dt);
    if (tagRef.current) {
      tagRef.current.rotation.z =
        0.08 + Math.sin(t * 1.7) * 0.045 + Math.sin(t * 5.2) * tagSwingRef.current;
      tagRef.current.rotation.x = Math.cos(t * 1.3) * 0.04;
    }

    const charge = THREE.MathUtils.clamp(chargeRatio, 0.02, 1);
    const remainRatio = Math.max(0.03, charge * (1 - smoothUtilRef.current / 100));
    if (gaugeFillRef.current) {
      gaugeFillRef.current.scale.z = THREE.MathUtils.lerp(
        gaugeFillRef.current.scale.z,
        remainRatio,
        0.22,
      );
      gaugeFillRef.current.position.z = -((1 - gaugeFillRef.current.scale.z) * 0.45);
    }

    const currentUtil = smoothUtilRef.current;
    if (currentUtil < 50) {
      targetColor.lerpColors(calmColor, tightColor, Math.max(0, (currentUtil - 28) / 22));
    } else {
      targetColor.lerpColors(tightColor, squeezeColor, Math.min(1, (currentUtil - 50) / 30));
    }
    gaugeScratch.lerp(targetColor, 0.16);
    if (gaugeMatRef.current) {
      gaugeMatRef.current.color.copy(gaugeScratch);
      gaugeMatRef.current.emissive.copy(gaugeScratch);
      gaugeMatRef.current.emissiveIntensity = 0.15 + charge * 0.36;
    }
    // Keep unused read safe for tests if referenced externally
    void getStoryInteractiveState;
  });

  return (
    <group position={[0, -0.04, 0]}>
      {/* Soft grounded studio contact shadow right beneath the standalone Shopping Cart */}
      <mesh position={[0, -0.96, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.18, 1.02, 1]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#141a18" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* ==================== STANDALONE ARCHITECTURAL SHOPPING CART ==================== */}
      <group ref={rootRef} position={[0, 0.06, 0]} rotation={[0.08, -0.34, 0]} scale={1.12}>

      {/* ==================== LOWER CHASSIS, A-FRAME CRADLE & 4 CASTERS ==================== */}
      <mesh geometry={geometries.chassisTube}>
        <meshStandardMaterial color="#b4bec6" metalness={0.82} roughness={0.26} />
      </mesh>
      {/* Swept front & rear structural frame legs rising up into damper collars */}
      {[
        geometries.rearStrutLeft,
        geometries.rearStrutRight,
        geometries.frontStrutLeft,
        geometries.frontStrutRight,
      ].map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#bcc6ce" metalness={0.84} roughness={0.24} />
        </mesh>
      ))}
      {[geometries.midBraceLeft, geometries.midBraceRight].map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#9aa4ad" metalness={0.8} roughness={0.28} />
        </mesh>
      ))}
      {/* Chassis lower front & rear cross-tie bars + upper cradle cross-bar */}
      <mesh position={[0, -0.73, -0.15]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, 1.06, 16]} />
        <meshStandardMaterial color="#9ea8b0" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.47, -0.42]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 1.06, 16]} />
        <meshStandardMaterial color="#a6b0b8" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.47, 0.36]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.02, 16]} />
        <meshStandardMaterial color="#a6b0b8" metalness={0.82} roughness={0.28} />
      </mesh>

      {/* 4 Detailed Swivel Casters sitting flush on wheel tracks */}
      {(
        [
          [-0.54, -0.87, -0.6],
          [0.54, -0.87, -0.6],
          [-0.46, -0.87, 0.56],
          [0.46, -0.87, 0.56],
        ] as const
      ).map(([cx, cy, cz], idx) => (
        <group key={idx} position={[cx, cy, cz]}>
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.055, 0.062, 0.045, 20]} />
            <meshStandardMaterial color="#8f9aa4" metalness={0.78} roughness={0.32} />
          </mesh>
          {[-0.04, 0.04].map((fx) => (
            <mesh key={fx} position={[fx, 0.045, -0.01]} rotation={[-0.22, 0, 0]}>
              <boxGeometry args={[0.016, 0.13, 0.048]} />
              <meshStandardMaterial color="#b6c0c7" metalness={0.82} roughness={0.28} />
            </mesh>
          ))}
          <group
            ref={(el) => {
              wheelRefs.current[idx] = el;
            }}
          >
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.102, 0.102, 0.05, 28]} />
              <meshStandardMaterial color="#1d2228" metalness={0.08} roughness={0.78} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.062, 0.062, 0.054, 24]} />
              <meshStandardMaterial color="#d2dae0" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 0.095, 16]} />
              <meshStandardMaterial color="#38bca6" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        </group>
      ))}

      {/* 4 Compact Corner Shock Collars & Dampers seating the Cradle directly to Basket */}
      {(
        [
          [-0.53, -0.42, -0.42],
          [0.53, -0.42, -0.42],
          [-0.51, -0.42, 0.36],
          [0.51, -0.42, 0.36],
        ] as const
      ).map(([sx, sy, sz], si) => (
        <group key={si} position={[sx, sy, sz]}>
          {/* Lower machined damper sleeve cup */}
          <mesh position={[0, -0.04, 0]}>
            <cylinderGeometry args={[0.048, 0.052, 0.09, 20]} />
            <meshStandardMaterial color="#272e35" metalness={0.42} roughness={0.42} />
          </mesh>
          {/* Compact spring damper coils inside short stroke */}
          <group
            ref={(el) => {
              shockCoilRefs.current[si] = el;
            }}
          >
            {[-0.01, 0.03].map((ry) => (
              <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.036, 0.009, 10, 20]} />
                <meshStandardMaterial color="#38bca6" metalness={0.62} roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* ==================== SUSPENDED UPPER BASKET & HANDLE ASSEMBLY ==================== */}
      <group ref={basketGroupRef}>
        {/* Telescoping inner stainless shock stanchions descending into the 4 cradle collars */}
        {(
          [
            [-0.53, -0.39, -0.42],
            [0.53, -0.39, -0.42],
            [-0.51, -0.39, 0.36],
            [0.51, -0.39, 0.36],
          ] as const
        ).map(([px, py, pz], pi) => (
          <mesh key={pi} position={[px, py, pz]}>
            <cylinderGeometry args={[0.024, 0.024, 0.14, 16]} />
            <meshStandardMaterial color="#d4dce2" metalness={0.88} roughness={0.18} />
          </mesh>
        ))}

        {/* Continuous Sloped Top Rim Tube */}
        <mesh geometry={geometries.topRimTube}>
          <meshStandardMaterial color="#ced6dc" metalness={0.86} roughness={0.2} />
        </mesh>

        {/* Continuous Rear Push Handle Arch */}
        <mesh geometry={geometries.handleArch}>
          <meshStandardMaterial color="#c4ccd2" metalness={0.86} roughness={0.22} />
        </mesh>

        {/* Signature Emerald-Mint Metallic Ergonomic Handle Grip */}
        <mesh position={[0, 0.868, -1.058]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.048, 0.048, 1.08, 28]} />
          <meshPhysicalMaterial
            color="#38bca6"
            metalness={0.86}
            roughness={0.22}
            clearcoat={0.55}
            clearcoatRoughness={0.2}
          />
        </mesh>
        {[-0.55, 0.55].map((gx) => (
          <mesh key={gx} position={[gx, 0.868, -1.056]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.054, 0.054, 0.044, 24]} />
            <meshStandardMaterial color="#252c33" metalness={0.55} roughness={0.35} />
          </mesh>
        ))}

        {/* Swinging ₹ POOL Tag angled toward camera outside Right Handle Post */}
        <group ref={tagRef} position={[0.74, 0.69, -0.84]} rotation={[0.04, 0.48, 0.08]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.04, 0.008, 10, 20]} />
            <meshStandardMaterial color="#d2dae0" metalness={0.85} roughness={0.24} />
          </mesh>
          <group position={[0.02, -0.155, 0]}>
            <mesh>
              <boxGeometry args={[0.18, 0.225, 0.018]} />
              <meshStandardMaterial color="#1f252b" metalness={0.2} roughness={0.62} />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[0.165, 0.21]} />
              <meshBasicMaterial map={tagTex} />
            </mesh>
            <mesh position={[0, 0, -0.01]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.165, 0.21]} />
              <meshBasicMaterial map={tagTex} />
            </mesh>
          </group>
        </group>

        {/* Intermediate & Floor Perimeter Wire Bands + 4 Rounded Corner Ribs */}
        <mesh geometry={geometries.midBandUpper}>
          <meshStandardMaterial color="#b4bec6" metalness={0.82} roughness={0.26} />
        </mesh>
        <mesh geometry={geometries.midBandLower}>
          <meshStandardMaterial color="#b4bec6" metalness={0.82} roughness={0.26} />
        </mesh>
        <mesh geometry={geometries.floorRimTube}>
          <meshStandardMaterial color="#a6b0b8" metalness={0.78} roughness={0.3} />
        </mesh>
        {[geometries.cornerFl, geometries.cornerFr, geometries.cornerBl, geometries.cornerBr].map(
          (geo, ci) => (
            <mesh key={ci} geometry={geo}>
              <meshStandardMaterial color="#c4ccd2" metalness={0.84} roughness={0.24} />
            </mesh>
          ),
        )}

        {/* Fine Vertical Brushed-Steel Lattice Bars */}
        {wireBars.map((bar, bi) => (
          <mesh key={bi} position={bar.pos} quaternion={bar.quat}>
            <cylinderGeometry args={[0.011, 0.011, bar.len, 10]} />
            <meshStandardMaterial color="#b6c0c8" metalness={0.8} roughness={0.28} />
          </mesh>
        ))}

        {/* Fold-Out Upper Rear Wire Utility Tray (genuine shopping cart top rack!) */}
        <group>
          <mesh geometry={geometries.upperTrayRim}>
            <meshStandardMaterial color="#c4ccd2" metalness={0.84} roughness={0.24} />
          </mesh>
          {/* Matte slate shelf mat seated inside upper wire rack */}
          <mesh position={[0, UPPER_SHELF_Y - 0.004, -0.435]}>
            <boxGeometry args={[1.22, 0.016, 0.37]} />
            <meshStandardMaterial color="#2a3138" metalness={0.18} roughness={0.72} />
          </mesh>
          {/* Side support brackets linking upper tray directly to rear corner struts */}
          {[-0.63, 0.63].map((bx) => (
            <mesh key={bx} position={[bx, UPPER_SHELF_Y - 0.09, -0.44]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.3, 10]} />
              <meshStandardMaterial color="#a6b0b8" metalness={0.8} roughness={0.28} />
            </mesh>
          ))}
        </group>

        {/* Solid Matte Charcoal Architectural Basket Deck Tray */}
        <mesh position={[0, DECK_FLOOR_Y, 0]}>
          <boxGeometry args={[1.2, 0.042, 1.24]} />
          <meshStandardMaterial color="#252c33" metalness={0.24} roughness={0.68} />
        </mesh>
        <mesh position={[0, DECK_FLOOR_Y + 0.022, 0]}>
          <boxGeometry args={[1.14, 0.012, 1.18]} />
          <meshStandardMaterial color="#343d46" metalness={0.08} roughness={0.84} />
        </mesh>

        {/* Smoked Sage-Glass Translucent Side Panels */}
        {[-0.67, 0.67].map((gx) => (
          <mesh
            key={gx}
            geometry={geometries.sideGlass}
            position={[gx, 0, 0.01]}
            rotation={[0, gx > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
            renderOrder={3}
          >
            <meshPhysicalMaterial
              color="#d6ebe5"
              transparent
              opacity={0.14}
              roughness={0.08}
              metalness={0.05}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}

        {/* Live Side-Rail Pool Balance Gauge mounted cleanly on Right Outer Upper Rail */}
        <group position={[0.782, 0.34, 0.02]} rotation={[-0.08, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.054, 0.104, 1.02]} />
            <meshStandardMaterial color="#1f252b" metalness={0.35} roughness={0.48} />
          </mesh>
          {/* Metallic tick dividers along meter housing */}
          {[-0.22, 0, 0.22].map((tz) => (
            <mesh key={tz} position={[0.028, 0, tz]}>
              <boxGeometry args={[0.008, 0.082, 0.01]} />
              <meshStandardMaterial color="#4b5563" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
          <mesh ref={gaugeFillRef} position={[0.019, 0, 0]}>
            <boxGeometry args={[0.032, 0.06, 0.9]} />
            <meshStandardMaterial
              ref={gaugeMatRef}
              color="#1c7c6a"
              emissive="#1c7c6a"
              emissiveIntensity={0.48}
              metalness={0.22}
              roughness={0.28}
            />
          </mesh>
        </group>

        {/* ==================== 8 GROUNDED STUDENT LIFE MINIATURE PROPS ==================== */}

        {/* 1. Day 2 (Living, Mid-Left Lower Deck): Ceramic Meal Bento Crate + Stainless Flask */}
        <group
          ref={(el) => {
            itemRefs.current[0] = el;
          }}
          position={[CART_ITEM_SLOTS[0].x, CART_ITEM_SLOTS[0].y, CART_ITEM_SLOTS[0].z]}
          visible={false}
        >
          <mesh position={[-0.04, 0.085, 0]}>
            <boxGeometry args={[0.28, 0.17, 0.24]} />
            <meshStandardMaterial color="#f1f3f1" metalness={0.04} roughness={0.76} />
          </mesh>
          <mesh position={[-0.04, 0.175, 0]}>
            <boxGeometry args={[0.295, 0.028, 0.255]} />
            <meshStandardMaterial color="#475569" metalness={0.12} roughness={0.62} />
          </mesh>
          <mesh position={[-0.04, 0.095, 0]}>
            <boxGeometry args={[0.07, 0.185, 0.252]} />
            <meshStandardMaterial color="#9c7a4c" metalness={0.08} roughness={0.7} />
          </mesh>
          {/* Water flask standing solidly beside/on deck right next to crate */}
          <mesh position={[0.06, 0.28, -0.02]}>
            <cylinderGeometry args={[0.056, 0.058, 0.2, 24]} />
            <meshStandardMaterial color="#cfd7dc" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[0.06, 0.39, -0.02]}>
            <cylinderGeometry args={[0.05, 0.052, 0.036, 24]} />
            <meshStandardMaterial color="#252c33" metalness={0.18} roughness={0.65} />
          </mesh>
        </group>

        {/* 2. Day 5 (Living, Upper Rear Tray Right): Campus Coffee Tumbler + Emerald Metro Card */}
        <group
          ref={(el) => {
            itemRefs.current[1] = el;
          }}
          position={[CART_ITEM_SLOTS[1].x, CART_ITEM_SLOTS[1].y, CART_ITEM_SLOTS[1].z]}
          visible={false}
        >
          <mesh position={[0.05, 0.14, 0]}>
            <cylinderGeometry args={[0.09, 0.068, 0.28, 28]} />
            <meshStandardMaterial color="#272e35" metalness={0.18} roughness={0.58} />
          </mesh>
          <mesh position={[0.05, 0.14, 0]}>
            <cylinderGeometry args={[0.086, 0.078, 0.095, 28]} />
            <meshStandardMaterial color="#38bca6" metalness={0.35} roughness={0.42} />
          </mesh>
          <mesh position={[0.05, 0.292, 0]}>
            <cylinderGeometry args={[0.095, 0.092, 0.034, 28]} />
            <meshStandardMaterial color="#f5f7f6" metalness={0.04} roughness={0.62} />
          </mesh>
          {/* Metro Smart Card propped firmly against mug on upper tray */}
          <group position={[-0.1, 0.09, 0.06]} rotation={[-0.25, 0.32, 0.1]}>
            <mesh>
              <boxGeometry args={[0.2, 0.13, 0.014]} />
              <meshStandardMaterial color="#1c7c6a" metalness={0.42} roughness={0.34} />
            </mesh>
            <mesh position={[0, 0, 0.008]}>
              <planeGeometry args={[0.19, 0.12]} />
              <meshBasicMaterial map={metroTex} />
            </mesh>
          </group>
        </group>

        {/* 3. Day 9 (Learning, Center Lower Deck): Course Books + Brushed-Aluminum Open Laptop */}
        <group
          ref={(el) => {
            itemRefs.current[2] = el;
          }}
          position={[CART_ITEM_SLOTS[2].x, CART_ITEM_SLOTS[2].y, CART_ITEM_SLOTS[2].z]}
          visible={false}
        >
          <mesh position={[0, 0.032, 0]} rotation={[0, 0.04, 0]}>
            <boxGeometry args={[0.42, 0.06, 0.32]} />
            <meshStandardMaterial color="#eae6dc" metalness={0.04} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.092, 0]} rotation={[0, -0.04, 0]}>
            <boxGeometry args={[0.4, 0.058, 0.3]} />
            <meshStandardMaterial color="#2b4c7e" metalness={0.08} roughness={0.68} />
          </mesh>
          <group position={[0, 0.135, 0.01]}>
            <mesh>
              <boxGeometry args={[0.44, 0.02, 0.3]} />
              <meshStandardMaterial color="#cfd7de" metalness={0.84} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.012, -0.024]}>
              <boxGeometry args={[0.37, 0.006, 0.15]} />
              <meshStandardMaterial color="#1f252b" metalness={0.2} roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.012, 0.092]}>
              <boxGeometry args={[0.14, 0.005, 0.072]} />
              <meshStandardMaterial color="#9aa4ad" metalness={0.5} roughness={0.35} />
            </mesh>
            <group position={[0, 0.01, -0.145]} rotation={[-0.3, 0, 0]}>
              <mesh position={[0, 0.145, 0]}>
                <boxGeometry args={[0.44, 0.29, 0.016]} />
                <meshStandardMaterial color="#cfd7de" metalness={0.86} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.145, 0.009]}>
                <boxGeometry args={[0.415, 0.268, 0.004]} />
                <meshStandardMaterial color="#121619" metalness={0.25} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.145, 0.012]}>
                <planeGeometry args={[0.39, 0.245]} />
                <meshBasicMaterial map={laptopTex} />
              </mesh>
            </group>
          </group>
        </group>

        {/* 4. Day 13 (Outings, Front-Left Lower Deck): Studio Over-Ear Headphones */}
        <group
          ref={(el) => {
            itemRefs.current[3] = el;
          }}
          position={[CART_ITEM_SLOTS[3].x, CART_ITEM_SLOTS[3].y, CART_ITEM_SLOTS[3].z]}
          visible={false}
        >
          <mesh position={[0, 0.16, 0]} rotation={[0.16, 0, 0]}>
            <torusGeometry args={[0.128, 0.022, 16, 40, Math.PI]} />
            <meshStandardMaterial color="#272e35" metalness={0.2} roughness={0.55} />
          </mesh>
          {[-0.128, 0.128].map((ex) => (
            <group key={ex} position={[ex, 0.11, 0.018]}>
              <mesh position={[0, 0.03, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.075, 12]} />
                <meshStandardMaterial color="#c9aa6e" metalness={0.82} roughness={0.28} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.07, 0.07, 0.054, 24]} />
                <meshStandardMaterial color="#1d2228" metalness={0.14} roughness={0.62} />
              </mesh>
              <mesh position={[ex > 0 ? 0.028 : -0.028, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.05, 0.05, 0.014, 24]} />
                <meshStandardMaterial color="#9c7a4c" metalness={0.68} roughness={0.34} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 5. Day 17 (Outings, Front-Right Lower Deck): Fest VIP Pass & Compact Camera */}
        <group
          ref={(el) => {
            itemRefs.current[4] = el;
          }}
          position={[CART_ITEM_SLOTS[4].x, CART_ITEM_SLOTS[4].y, CART_ITEM_SLOTS[4].z]}
          visible={false}
        >
          <mesh position={[-0.04, 0.088, -0.02]}>
            <boxGeometry args={[0.24, 0.165, 0.105]} />
            <meshStandardMaterial color="#252b31" metalness={0.22} roughness={0.64} />
          </mesh>
          <mesh position={[-0.04, 0.16, -0.02]}>
            <boxGeometry args={[0.242, 0.034, 0.108]} />
            <meshStandardMaterial color="#d2dae0" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[-0.02, 0.088, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.052, 0.056, 0.048, 24]} />
            <meshStandardMaterial color="#15191c" metalness={0.45} roughness={0.38} />
          </mesh>
          <group position={[0.06, 0.145, 0.082]} rotation={[-0.28, -0.22, -0.08]}>
            <mesh>
              <boxGeometry args={[0.165, 0.23, 0.014]} />
              <meshStandardMaterial color="#191e23" metalness={0.18} roughness={0.58} />
            </mesh>
            <mesh position={[0, 0, 0.008]}>
              <planeGeometry args={[0.155, 0.215]} />
              <meshBasicMaterial map={festTex} />
            </mesh>
          </group>
        </group>

        {/* 6. Day 21 (Explore, Upper Rear Tray Left): Sandstone Hard-Shell Weekend Suitcase */}
        <group
          ref={(el) => {
            itemRefs.current[5] = el;
          }}
          position={[CART_ITEM_SLOTS[5].x, CART_ITEM_SLOTS[5].y, CART_ITEM_SLOTS[5].z]}
          visible={false}
        >
          <mesh position={[0, 0.155, 0]}>
            <boxGeometry args={[0.38, 0.31, 0.2]} />
            <meshStandardMaterial color="#9c7a4c" metalness={0.1} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.155, 0]}>
            <boxGeometry args={[0.39, 0.32, 0.036]} />
            <meshStandardMaterial color="#272d34" metalness={0.22} roughness={0.65} />
          </mesh>
          {[-0.08, 0.08].map((hx) => (
            <mesh key={hx} position={[hx, 0.38, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.16, 12]} />
              <meshStandardMaterial color="#cfd7de" metalness={0.85} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0, 0.455, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.017, 0.017, 0.19, 16]} />
            <meshStandardMaterial color="#1f252b" metalness={0.2} roughness={0.65} />
          </mesh>
          <mesh position={[0.11, 0.33, 0.08]} rotation={[0.15, 0, -0.18]}>
            <boxGeometry args={[0.068, 0.1, 0.014]} />
            <meshStandardMaterial color="#1c7c6a" metalness={0.25} roughness={0.45} />
          </mesh>
        </group>

        {/* 7. Day 25 (Living, Mid-Right Lower Deck): Kraft Tote & Rolled Lab Print Tubes */}
        <group
          ref={(el) => {
            itemRefs.current[6] = el;
          }}
          position={[CART_ITEM_SLOTS[6].x, CART_ITEM_SLOTS[6].y, CART_ITEM_SLOTS[6].z]}
          visible={false}
        >
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.25, 0.28, 0.19]} />
            <meshStandardMaterial color="#c4a678" metalness={0.04} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.275, 0]}>
            <boxGeometry args={[0.26, 0.028, 0.2]} />
            <meshStandardMaterial color="#b09162" metalness={0.04} roughness={0.85} />
          </mesh>
          {/* Braided tote handles */}
          {[-0.08, 0.08].map((tz) => (
            <mesh key={tz} position={[0, 0.3, tz]}>
              <torusGeometry args={[0.05, 0.008, 8, 20, Math.PI]} />
              <meshStandardMaterial color="#8f7247" metalness={0.05} roughness={0.82} />
            </mesh>
          ))}
          <mesh position={[-0.045, 0.34, -0.02]} rotation={[0.08, 0, 0.12]}>
            <cylinderGeometry args={[0.032, 0.032, 0.24, 20]} />
            <meshStandardMaterial color="#f4f6f5" metalness={0.04} roughness={0.78} />
          </mesh>
          <mesh position={[0.045, 0.33, 0.02]} rotation={[-0.08, 0, -0.09]}>
            <cylinderGeometry args={[0.03, 0.03, 0.22, 20]} />
            <meshStandardMaterial color="#e6ecea" metalness={0.04} roughness={0.78} />
          </mesh>
        </group>

        {/* 8. Day 28 (Living, Upper Rear Tray Center): Exam-Week Coffee + Emerald Fintellec Coin */}
        <group
          ref={(el) => {
            itemRefs.current[7] = el;
          }}
          position={[CART_ITEM_SLOTS[7].x, CART_ITEM_SLOTS[7].y, CART_ITEM_SLOTS[7].z]}
          visible={false}
        >
          <mesh position={[-0.075, 0.078, 0]}>
            <cylinderGeometry args={[0.07, 0.052, 0.155, 24]} />
            <meshStandardMaterial color="#f2f4f3" metalness={0.05} roughness={0.58} />
          </mesh>
          <mesh position={[-0.075, 0.165, 0]}>
            <cylinderGeometry args={[0.076, 0.072, 0.028, 24]} />
            <meshStandardMaterial color="#272e35" metalness={0.14} roughness={0.62} />
          </mesh>
          {/* Seated matte coin cradle + upright Emerald Fintellec Coin */}
          <mesh position={[0.095, 0.014, 0.01]}>
            <boxGeometry args={[0.16, 0.028, 0.08]} />
            <meshStandardMaterial color="#252c33" metalness={0.22} roughness={0.64} />
          </mesh>
          <mesh position={[0.095, 0.135, 0.01]} rotation={[Math.PI / 2, 0, -0.18]}>
            <cylinderGeometry args={[0.115, 0.115, 0.034, 32]} />
            <meshPhysicalMaterial
              color="#47c9b2"
              metalness={0.94}
              roughness={0.22}
              clearcoat={0.5}
              clearcoatRoughness={0.2}
            />
          </mesh>
        </group>
      </group>
      </group>
    </group>
  );
}
