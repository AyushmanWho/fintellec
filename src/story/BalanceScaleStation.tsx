import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  computeBalanceTiltFromCost,
  getStoryInteractiveState,
  stationMetrics,
  subscribeStoryInteractiveState,
} from "./journey";
import type { JourneyLayout } from "./useHomepageJourney";

function createPierBlockGeometry(): THREE.ExtrudeGeometry {
  const w = 0.34;
  const d = 0.56;
  const r = 0.14;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 20,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createLyreStrutGeometry(side: -1 | 1): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.72, -0.82, 0.24),
    new THREE.Vector3(side * 0.84, -0.44, 0.24),
    new THREE.Vector3(side * 0.88, 0.08, 0.24),
    new THREE.Vector3(side * 0.66, 0.58, 0.28),
    new THREE.Vector3(side * 0.22, 0.86, 0.34),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.048, 14, false);
}

function createStirrupBailGeometry(): THREE.TubeGeometry {
  // Arched U-shaped forged brass stirrup curving cleanly OUTSIDE left/right edges
  // so no wires ever slice in front of the Laptop screen or Headphones.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.59, -0.84, 0),
    new THREE.Vector3(-0.66, -0.42, 0),
    new THREE.Vector3(-0.5, -0.11, 0),
    new THREE.Vector3(0, -0.055, 0),
    new THREE.Vector3(0.5, -0.11, 0),
    new THREE.Vector3(0.66, -0.42, 0),
    new THREE.Vector3(0.59, -0.84, 0),
  ]);
  return new THREE.TubeGeometry(curve, 48, 0.019, 12, false);
}

function createHammeredPanGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.4, 0.0),
    new THREE.Vector2(0.52, 0.03),
    new THREE.Vector2(0.59, 0.088),
    new THREE.Vector2(0.62, 0.125),
    new THREE.Vector2(0.6, 0.14),
    new THREE.Vector2(0.56, 0.105),
    new THREE.Vector2(0.48, 0.046),
    new THREE.Vector2(0.38, 0.024),
    new THREE.Vector2(0.0, 0.024),
  ];
  return new THREE.LatheGeometry(pts, 40);
}

function createLaptopDeckGeometry(): THREE.ExtrudeGeometry {
  const w = 0.38;
  const d = 0.26;
  const r = 0.032;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createLaptopScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 512, 320);
    bg.addColorStop(0, "#091526");
    bg.addColorStop(0.55, "#102838");
    bg.addColorStop(1, "#0d3839");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 320);

    // Top studio bar
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(20, 18, 472, 36);
    const dotColors = ["#f43f5e", "#f59e0b", "#10b981"];
    dotColors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(42 + i * 18, 36, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(114, 31, 130, 10);
    ctx.fillStyle = "#34d399";
    ctx.fillRect(410, 29, 64, 14);

    // Colorful analytics cards
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(20, 68, 224, 114);
    ctx.fillRect(262, 68, 230, 114);

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(82, 125, 34, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(82, 125, 34, Math.PI * 1.35, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(82, 125, 34, Math.PI * 1.85, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(136, 98, 86, 12);
    ctx.fillStyle = "#34d399";
    ctx.fillRect(136, 120, 64, 10);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(136, 140, 74, 10);

    const barPalette = ["#ffffff", "#18181b", "#e4e4e7", "#ffffff", "#27272a", "#f4f4f5"];
    const barHeights = [46, 74, 58, 86, 66, 92];
    barHeights.forEach((h, i) => {
      ctx.fillStyle = barPalette[i];
      ctx.fillRect(284 + i * 32, 166 - h, 20, h);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(284 + i * 32, 166 - h, 20, h);
    });

    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fillRect(20, 198, 472, 98);
    ctx.fillStyle = "#2dd4bf";
    ctx.fillRect(38, 220, 290, 14);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(334, 220, 138, 14);
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(38, 250, 195, 12);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(245, 250, 125, 12);

    // Subtle diagonal glass reflection sheen
    const sheen = ctx.createLinearGradient(0, 0, 260, 240);
    sheen.addColorStop(0, "rgba(255,255,255,0.13)");
    sheen.addColorStop(0.55, "rgba(255,255,255,0.03)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(320, 0);
    ctx.lineTo(140, 320);
    ctx.lineTo(0, 320);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDarkDialScaleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // High-contrast dark obsidian slate face so ticks & bands pop against light mint backdrop
    ctx.fillStyle = "#161e28";
    ctx.fillRect(0, 0, 256, 144);

    const cx = 128;
    const cy = 22;
    const r = 88;
    ctx.lineWidth = 11;

    ctx.strokeStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.68, Math.PI * 0.9);
    ctx.stroke();

    ctx.strokeStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.42, Math.PI * 0.58);
    ctx.stroke();

    ctx.strokeStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.1, Math.PI * 0.32);
    ctx.stroke();

    for (let i = -6; i <= 6; i += 1) {
      const a = Math.PI * 0.5 + i * 0.11;
      const inner = i % 3 === 0 ? 58 : 68;
      const outer = 96;
      ctx.strokeStyle = i === 0 ? "#5fe3c6" : "#e2e8f0";
      ctx.lineWidth = i % 3 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrassTagTexture(label: string, fontSize = 20): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 72);
    grad.addColorStop(0, "#b88732");
    grad.addColorStop(0.5, "#e2c06c");
    grad.addColorStop(1, "#9a6c22");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 72);

    ctx.strokeStyle = "#3f2c0b";
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 60);

    ctx.fillStyle = "#1f1505";
    ctx.font = `700 ${fontSize}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 128, 37);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSpeakerGrilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#141a22";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#334155";
    for (let y = 10; y < 120; y += 10) {
      for (let x = 10; x < 120; x += 10) {
        const dx = x - 64;
        const dy = y - 64;
        if (dx * dx + dy * dy <= 52 * 52) {
          ctx.beginPath();
          ctx.arc(x, y, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 64, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeadbandCurveGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const angle = THREE.MathUtils.lerp(Math.PI * 0.92, Math.PI * 0.08, t);
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * 0.255,
        0.34 + Math.sin(angle) * 0.275,
        0,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 36, 0.04, 14, false);
}

function createHeadbandPadGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const angle = THREE.MathUtils.lerp(Math.PI * 0.78, Math.PI * 0.22, t);
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * 0.218,
        0.335 + Math.sin(angle) * 0.24,
        0,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 28, 0.032, 12, false);
}

function createCoiledCableGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.14, 0.06),
    new THREE.Vector3(-0.24, 0.05, 0.14),
    new THREE.Vector3(-0.12, 0.02, 0.24),
    new THREE.Vector3(0.08, 0.02, 0.27),
    new THREE.Vector3(0.22, 0.022, 0.19),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.012, 8, false);
}

/**
 * Chapter 2 (#the-choice): Studio-Grade Colorful 3D Brass & Gunmetal Weighing Scale
 * 1) Curved outer brass stirrup bails leave both trays 100% unobstructed.
 * 2) Twin curved lyre struts + circular brass aperture cradle the docked Hero Coin cleanly.
 * 3) High-contrast gunmetal/brass beam & dark obsidian degree dial against mint paper.
 * 4) Detailed Cobalt Laptop (left) & Coral-Teal Headphones (right) on dark felt liners.
 * 5) Dynamic counterweight coin stack + preset pass props synced to right-hand card.
 */
export function BalanceScaleStation({
  layout,
}: {
  layout: MutableRefObject<JourneyLayout>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const beamRef = useRef<THREE.Group>(null);
  const leftPanRef = useRef<THREE.Group>(null);
  const rightPanRef = useRef<THREE.Group>(null);
  const finialRef = useRef<THREE.Mesh>(null);
  const apertureMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coinWeightRefs = useRef<(THREE.Mesh | null)[]>([]);
  const coinScaleRefs = useRef<number[]>([1, 1, 1, 1, 0]);
  const tripTagRef = useRef<THREE.Group>(null);
  const concertPassRef = useRef<THREE.Group>(null);
  const propPopRef = useRef<{ trip: number; concert: number }>({ trip: 0, concert: 0 });
  const currentTiltRef = useRef(0);

  useEffect(() => {
    return subscribeStoryInteractiveState(() => {
      invalidate();
    });
  }, [invalidate]);

  const plinthGeo = useMemo(() => createPierBlockGeometry(), []);
  const leftLyreGeo = useMemo(() => createLyreStrutGeometry(-1), []);
  const rightLyreGeo = useMemo(() => createLyreStrutGeometry(1), []);
  const stirrupGeo = useMemo(() => createStirrupBailGeometry(), []);
  const panGeo = useMemo(() => createHammeredPanGeometry(), []);
  const laptopDeckGeo = useMemo(() => createLaptopDeckGeometry(), []);
  const headbandGeo = useMemo(() => createHeadbandCurveGeometry(), []);
  const headbandPadGeo = useMemo(() => createHeadbandPadGeometry(), []);
  const cableGeo = useMemo(() => createCoiledCableGeometry(), []);

  const laptopTex = useMemo(() => createLaptopScreenTexture(), []);
  const dialTex = useMemo(() => createDarkDialScaleTexture(), []);
  const plaqueTex = useMemo(() => createBrassTagTexture("TRADE-OFF SCALE", 20), []);
  const leftTagTex = useMemo(() => createBrassTagTexture("THIS BUY", 34), []);
  const rightTagTex = useMemo(() => createBrassTagTexture("GOALS", 38), []);
  const grilleTex = useMemo(() => createSpeakerGrilleTexture(), []);

  const keyboardKeys = useMemo(() => {
    const keys: Array<{ x: number; z: number; color: string; width: number }> = [];
    const rows = 4;
    const cols = 10;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const isEsc = r === 0 && c === 0;
        const isEnter = r === 2 && c === cols - 1;
        const isSpace = r === rows - 1 && c >= 3 && c <= 6;
        if (r === rows - 1 && c > 3 && c <= 6) continue;
        keys.push({
          x: -0.265 + (isSpace ? 0.265 : c * 0.059),
          z: -0.14 + r * 0.054,
          color: isEsc ? "#f97316" : isEnter ? "#10b981" : "#242c38",
          width: isSpace ? 0.215 : 0.046,
        });
      }
    }
    return keys;
  }, []);

  useEffect(() => {
    return () => {
      plinthGeo.dispose();
      leftLyreGeo.dispose();
      rightLyreGeo.dispose();
      stirrupGeo.dispose();
      panGeo.dispose();
      laptopDeckGeo.dispose();
      headbandGeo.dispose();
      headbandPadGeo.dispose();
      cableGeo.dispose();
      laptopTex.dispose();
      dialTex.dispose();
      plaqueTex.dispose();
      leftTagTex.dispose();
      rightTagTex.dispose();
      grilleTex.dispose();
    };
  }, [
    cableGeo,
    dialTex,
    grilleTex,
    headbandGeo,
    headbandPadGeo,
    laptopDeckGeo,
    laptopTex,
    leftLyreGeo,
    leftTagTex,
    panGeo,
    plaqueTex,
    plinthGeo,
    rightLyreGeo,
    rightTagTex,
    stirrupGeo,
  ]);

  useFrame((state, rawDelta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);
    const { chapter } = layout.current;
    const { chamberPulse, entryGate } = stationMetrics(chapter, 2);
    const { choiceCost, selectedPath, choicePreset, choiceTone } = getStoryInteractiveState();

    const costTilt = computeBalanceTiltFromCost(choiceCost, selectedPath) * 1.18;
    const coinPulse = chamberPulse * 0.038 * Math.sin(t * 3.2);
    const targetTilt = THREE.MathUtils.clamp(costTilt + coinPulse, -0.34, 0.34);

    const alpha = 1 - Math.exp(-9.5 * dt);
    currentTiltRef.current = THREE.MathUtils.lerp(currentTiltRef.current, targetTilt, alpha);
    const angle = currentTiltRef.current;

    let stillAnimating = Math.abs(targetTilt - angle) > 0.0025;

    if (beamRef.current) {
      beamRef.current.rotation.z = angle;
    }

    // Counter-rotate stirrup bails so hanging pans remain upright with gravity
    const sway = Math.sin(t * 1.8) * 0.008;
    if (leftPanRef.current) {
      leftPanRef.current.rotation.z = -angle + sway;
    }
    if (rightPanRef.current) {
      rightPanRef.current.rotation.z = -angle - sway;
    }
    if (finialRef.current) {
      finialRef.current.scale.setScalar(1 + (entryGate + chamberPulse) * 0.08);
    }

    // Semantic brass/ember/mint highlight on the coin aperture ring as the Hero Coin weighs the choice
    if (apertureMatRef.current) {
      const targetHex =
        choiceTone === "squeeze"
          ? "#7c2d12"
          : choiceTone === "tight"
            ? "#854d0e"
            : "#0f766e";
      apertureMatRef.current.emissive.set(targetHex);
      apertureMatRef.current.emissiveIntensity = 0.12 + chamberPulse * 0.24;
    }

    // Smooth animated counterweight brass rupee coin stack synced to automatic trade-off outflow
    const visibleCoins = Math.max(1, Math.min(5, Math.round(choiceCost / 2200)));
    coinWeightRefs.current.forEach((coinMesh, idx) => {
      if (!coinMesh) return;
      const targetScale = idx < visibleCoins ? 1 : 0;
      const nextScale = THREE.MathUtils.lerp(coinScaleRefs.current[idx] ?? 0, targetScale, alpha);
      coinScaleRefs.current[idx] = nextScale;
      if (Math.abs(targetScale - nextScale) > 0.02) {
        stillAnimating = true;
      }
      coinMesh.visible = nextScale > 0.04;
      coinMesh.scale.set(nextScale, nextScale, nextScale);
    });

    // Smooth vertical pop-in for Goa Weekend luggage tag & Concert VIP pass
    const targetTrip = choicePreset === "goa-split" ? 1 : 0;
    const targetConcert = choicePreset === "concert" ? 1 : 0;
    propPopRef.current.trip = THREE.MathUtils.lerp(propPopRef.current.trip, targetTrip, alpha);
    propPopRef.current.concert = THREE.MathUtils.lerp(
      propPopRef.current.concert,
      targetConcert,
      alpha,
    );
    if (
      Math.abs(targetTrip - propPopRef.current.trip) > 0.02 ||
      Math.abs(targetConcert - propPopRef.current.concert) > 0.02
    ) {
      stillAnimating = true;
    }

    if (tripTagRef.current) {
      const p = propPopRef.current.trip;
      tripTagRef.current.visible = p > 0.04;
      tripTagRef.current.scale.setScalar(Math.max(0.01, p));
      tripTagRef.current.position.y = -0.89 + p * 0.06;
    }
    if (concertPassRef.current) {
      const p = propPopRef.current.concert;
      concertPassRef.current.visible = p > 0.04;
      concertPassRef.current.scale.setScalar(Math.max(0.01, p));
      concertPassRef.current.position.y = -0.88 + p * 0.06;
    }

    if (stillAnimating) {
      state.invalidate();
    }
  });

  return (
    <group rotation={[0.06, 0.24, 0]} position={[0, -0.04, 0]}>
      {/* Grounded Foot Contact Shadow under the Twin Stone Piers & Open Central Return Chute */}
      <mesh position={[0.04, -1.25, 0.26]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.56, 0.86, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#161b20" transparent opacity={0.13} depthWrite={false} />
      </mesh>

      {/* Split Twin Architectural Slate & Cream Stone Piers leaving a REAL OPEN center chute (gap = 1.24) */}
      <group position={[0, -0.96, 0.24]}>
        {/* Left & Right Heavy Stone Piers with Cream Upper Caps and Brass Feet */}
        {([-0.98, 0.98] as const).map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh geometry={plinthGeo}>
              <meshStandardMaterial color="#1e2630" metalness={0.22} roughness={0.58} />
            </mesh>
            <mesh position={[0, 0.11, 0]} scale={[0.88, 0.42, 0.86]}>
              <primitive object={plinthGeo} attach="geometry" />
              <meshStandardMaterial color="#e8dfd0" metalness={0.04} roughness={0.82} />
            </mesh>
            {([-0.2, 0.2] as const).map((fx) =>
              ([-0.34, 0.34] as const).map((fz) => (
                <mesh key={`${fx}-${fz}`} position={[fx, -0.24, fz]}>
                  <cylinderGeometry args={[0.068, 0.088, 0.08, 18]} />
                  <meshStandardMaterial color="#ba8934" metalness={0.56} roughness={0.34} />
                </mesh>
              )),
            )}
          </group>
        ))}

        {/* Solid Rear Structural Bridge Spine tying Left & Right Piers cleanly BEHIND the coin chute */}
        <mesh position={[0, -0.04, -0.44]}>
          <boxGeometry args={[1.42, 0.26, 0.2]} />
          <meshStandardMaterial color="#1c242d" metalness={0.26} roughness={0.56} />
        </mesh>

        {/* Sculpted Sloped Antique-Brass & Gunmetal Coin Return Slide Ramp sloping FORWARD (+Z) */}
        <group position={[0, -0.1, 0.14]} rotation={[0.38, 0, 0]}>
          {/* Matte Steel Chute Bed */}
          <mesh>
            <boxGeometry args={[1.22, 0.036, 0.98]} />
            <meshStandardMaterial color="#1d2631" metalness={0.44} roughness={0.42} />
          </mesh>
          {/* Raised Brass Side Guide Rails framing the rigid coin */}
          {([-0.61, 0.61] as const).map((rx) => (
            <mesh key={rx} position={[rx, 0.042, 0]}>
              <boxGeometry args={[0.048, 0.09, 1.0]} />
              <meshStandardMaterial color="#cfa046" metalness={0.6} roughness={0.3} />
            </mesh>
          ))}
          {/* Front Chamfered Brass Return Lip */}
          <mesh position={[0, -0.01, 0.5]}>
            <boxGeometry args={[1.26, 0.048, 0.04]} />
            <meshStandardMaterial color="#e0b252" metalness={0.62} roughness={0.28} />
          </mesh>
        </group>

        {/* Graduated Brass Counterweight Rack perched on Right Stone Pier Shoulder */}
        <group position={[0.98, 0.14, 0.1]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.42, 0.04, 0.18]} />
            <meshStandardMaterial color="#252e3a" metalness={0.3} roughness={0.48} />
          </mesh>
          {[
            { x: -0.135, r: 0.046, h: 0.12 },
            { x: -0.035, r: 0.038, h: 0.095 },
            { x: 0.055, r: 0.031, h: 0.075 },
            { x: 0.135, r: 0.025, h: 0.055 },
          ].map((wt, i) => (
            <group key={i} position={[wt.x, 0.02, 0]}>
              <mesh position={[0, wt.h * 0.5, 0]}>
                <cylinderGeometry args={[wt.r * 0.9, wt.r, wt.h, 16]} />
                <meshStandardMaterial color="#c9973f" metalness={0.58} roughness={0.32} />
              </mesh>
              <mesh position={[0, wt.h + 0.015, 0]}>
                <sphereGeometry args={[wt.r * 0.45, 10, 10]} />
                <meshStandardMaterial color="#ddb058" metalness={0.6} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Engraved Brass Trade-Off Plaque mounted cleanly on Left Stone Pier Front */}
        <mesh position={[-0.98, -0.05, 0.6]}>
          <boxGeometry args={[0.56, 0.14, 0.022]} />
          <meshStandardMaterial map={plaqueTex} metalness={0.42} roughness={0.38} />
        </mesh>
      </group>

      {/* Open Twin Curved Lyre Frame + Circular Brass Coin Aperture Ring (sized cleanly for rigid coin) */}
      <group>
        {/* Twin Bowed Gunmetal-Steel Arch Struts rooted firmly on Left/Right Stone Piers */}
        <mesh geometry={leftLyreGeo}>
          <meshStandardMaterial color="#252e3a" metalness={0.46} roughness={0.36} />
        </mesh>
        <mesh geometry={rightLyreGeo}>
          <meshStandardMaterial color="#252e3a" metalness={0.46} roughness={0.36} />
        </mesh>

        {/* Pier Mounting Flanges */}
        {([-0.74, 0.74] as const).map((fx) => (
          <mesh key={fx} position={[fx, -0.82, 0.24]}>
            <cylinderGeometry args={[0.11, 0.13, 0.08, 20]} />
            <meshStandardMaterial color="#ba8934" metalness={0.58} roughness={0.34} />
          </mesh>
        ))}

        {/* Circular Antique-Brass Coin Aperture Ring (r = 0.67 frames local rigid coin r = 0.522 cleanly!) */}
        <mesh position={[0, 0.04, 0.14]}>
          <torusGeometry args={[0.67, 0.042, 16, 48]} />
          <meshStandardMaterial
            ref={apertureMatRef}
            color="#c9973f"
            metalness={0.58}
            roughness={0.32}
            emissive="#7c2d12"
            emissiveIntensity={0.14}
          />
        </mesh>

        {/* Teal-Emerald Fulcrum Turret Collar (tucked cleanly behind beam & dial) & Crown Finial */}
        <mesh position={[0, 0.88, 0.34]}>
          <cylinderGeometry args={[0.16, 0.18, 0.18, 28]} />
          <meshPhysicalMaterial
            color="#14806e"
            metalness={0.18}
            roughness={0.28}
            clearcoat={0.68}
          />
        </mesh>
        <mesh position={[0, 1.18, 0.48]}>
          <cylinderGeometry args={[0.04, 0.085, 0.18, 18]} />
          <meshStandardMaterial color="#c9973f" metalness={0.58} roughness={0.32} />
        </mesh>
        <mesh ref={finialRef} position={[0, 1.32, 0.48]}>
          <sphereGeometry args={[0.09, 24, 24]} />
          <meshPhysicalMaterial
            color="#1ea88f"
            metalness={0.15}
            roughness={0.18}
            clearcoat={0.85}
          />
        </mesh>
      </group>

      {/* High-Contrast Dark Slate Degree Scale Arc Dial seated cleanly IN FRONT of Turret */}
      <group position={[0, 0.87, 0.64]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.31, 0.33, 0.048, 32]} />
          <meshStandardMaterial color="#bd8c36" metalness={0.58} roughness={0.32} />
        </mesh>
        <mesh position={[0, -0.02, 0.028]}>
          <planeGeometry args={[0.49, 0.28]} />
          <meshStandardMaterial map={dialTex} roughness={0.55} metalness={0.08} />
        </mesh>
      </group>

      {/* Two-Tone Gunmetal Steel & Antique Brass Balance Beam + Coral Needle */}
      <group ref={beamRef} position={[0, 0.97, 0.56]}>
        {/* Gunmetal Steel Left & Right Beam Truss Arms */}
        <mesh position={[-0.65, 0.015, 0]} rotation={[0, 0, -0.025]}>
          <boxGeometry args={[1.3, 0.086, 0.082]} />
          <meshStandardMaterial color="#252e3a" metalness={0.48} roughness={0.34} />
        </mesh>
        <mesh position={[0.65, 0.015, 0]} rotation={[0, 0, 0.025]}>
          <boxGeometry args={[1.3, 0.086, 0.082]} />
          <meshStandardMaterial color="#252e3a" metalness={0.48} roughness={0.34} />
        </mesh>

        {/* Warm Antique Brass Upper Trim Spine & End Saddles */}
        <mesh position={[0, 0.068, 0]}>
          <boxGeometry args={[1.76, 0.036, 0.068]} />
          <meshStandardMaterial color="#cfa046" metalness={0.58} roughness={0.32} />
        </mesh>

        {/* Center Steel Knife-Edge Fulcrum Hub + Bright Coral Pointer Needle */}
        <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.095, 0.095, 0.14, 24]} />
          <meshStandardMaterial color="#1e2732" metalness={0.5} roughness={0.36} />
        </mesh>
        <mesh position={[0, -0.17, 0.145]}>
          <coneGeometry args={[0.028, 0.34, 12]} />
          <meshStandardMaterial color="#ef4444" metalness={0.16} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0, 0.145]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.046, 0.046, 0.042, 20]} />
          <meshStandardMaterial color="#d4a54c" metalness={0.6} roughness={0.32} />
        </mesh>

        {/* LEFT HANGING PAN (THIS BUY): OPEN COLORFUL 3D STUDIO ULTRABOOK LAPTOP */}
        <group position={[-1.28, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.052, 0.016, 12, 24]} />
            <meshStandardMaterial color="#be8e39" metalness={0.58} roughness={0.34} />
          </mesh>

          <group ref={leftPanRef}>
            {/* Wide Curved Outer Side-Bail Arch (keeps front screen 100% open!) */}
            <mesh geometry={stirrupGeo}>
              <meshStandardMaterial color="#c9973f" metalness={0.58} roughness={0.32} />
            </mesh>
            {[-0.59, 0.59].map((rx) => (
              <mesh key={rx} position={[rx, -0.84, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.055, 14]} />
                <meshStandardMaterial color="#252e3a" metalness={0.48} roughness={0.38} />
              </mesh>
            ))}

            {/* Hammered Brass Pan + Dark Charcoal Felt Cushion Liner */}
            <mesh geometry={panGeo} position={[0, -0.96, 0]}>
              <meshStandardMaterial color="#c9973f" metalness={0.56} roughness={0.34} />
            </mesh>
            <mesh position={[0, -0.932, 0]}>
              <cylinderGeometry args={[0.47, 0.45, 0.018, 32]} />
              <meshStandardMaterial color="#1e242c" metalness={0.04} roughness={0.9} />
            </mesh>

            {/* Front Engraved Brass Rim Tag ("THIS BUY") */}
            <mesh position={[0, -0.88, 0.61]} rotation={[-0.22, 0, 0]}>
              <boxGeometry args={[0.38, 0.095, 0.016]} />
              <meshStandardMaterial map={leftTagTex} metalness={0.42} roughness={0.38} />
            </mesh>

            {/* Realistic Colorful 3D Laptop cleanly raised on Aluminum Riser Feet inside Felt Dish */}
            <group position={[0, -0.902, 0.02]} rotation={[0.07, 0.28, 0]} scale={1.06}>
              {/* 4 Corner Rubber/Aluminum Feet + Cobalt-Blue Anodized Metallic Unibody Base */}
              <mesh geometry={laptopDeckGeo} position={[0, 0.036, 0]}>
                <meshPhysicalMaterial
                  color="#1d4ed8"
                  metalness={0.42}
                  roughness={0.28}
                  clearcoat={0.58}
                />
              </mesh>

              {/* Subtle Right-Edge USB-C Metallic Port Rims */}
              {[-0.08, -0.02].map((pz) => (
                <mesh key={pz} position={[0.384, 0.024, pz]}>
                  <boxGeometry args={[0.01, 0.01, 0.034]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.28} />
                </mesh>
              ))}

              {/* Subtle Cyan Backlit Keyboard Perimeter + Sunken Charcoal Keyboard Deck */}
              <mesh position={[0, 0.042, -0.035]}>
                <boxGeometry args={[0.66, 0.005, 0.275]} />
                <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.28} />
              </mesh>
              <mesh position={[0, 0.045, -0.035]}>
                <boxGeometry args={[0.64, 0.008, 0.26]} />
                <meshStandardMaterial color="#141b24" metalness={0.18} roughness={0.72} />
              </mesh>

              {/* Tactile Keys + Colorful Coral Esc & Mint Return Keys */}
              {keyboardKeys.map((k, idx) => (
                <mesh key={idx} position={[k.x, 0.053, k.z]}>
                  <boxGeometry args={[k.width, 0.01, 0.037]} />
                  <meshStandardMaterial color={k.color} metalness={0.12} roughness={0.58} />
                </mesh>
              ))}

              {/* Precision Glass Trackpad with Chrome Rim */}
              <mesh position={[0, 0.044, 0.158]}>
                <boxGeometry args={[0.252, 0.005, 0.14]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.047, 0.158]}>
                <boxGeometry args={[0.238, 0.006, 0.128]} />
                <meshPhysicalMaterial
                  color="#2563eb"
                  metalness={0.22}
                  roughness={0.22}
                  clearcoat={0.78}
                />
              </mesh>

              {/* Hinge Cylinder */}
              <mesh position={[0, 0.048, -0.25]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.022, 0.022, 0.56, 16]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.62} roughness={0.34} />
              </mesh>

              {/* Open Display Lid with Brushed Silver Chamfer Rim + Glass Sheen */}
              <group position={[0, 0.05, -0.25]} rotation={[-0.24, 0, 0]}>
                <mesh position={[0, 0.265, -0.012]}>
                  <boxGeometry args={[0.78, 0.52, 0.024]} />
                  <meshPhysicalMaterial
                    color="#1e40af"
                    metalness={0.44}
                    roughness={0.26}
                    clearcoat={0.68}
                  />
                </mesh>
                {/* Brushed Silver Outer Screen Bezel Trim */}
                <mesh position={[0, 0.265, -0.001]}>
                  <boxGeometry args={[0.76, 0.5, 0.008]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.32} />
                </mesh>
                <mesh position={[0, 0.265, 0.004]}>
                  <boxGeometry args={[0.73, 0.47, 0.008]} />
                  <meshStandardMaterial color="#0b111c" metalness={0.22} roughness={0.42} />
                </mesh>
                <mesh position={[0, 0.265, 0.01]}>
                  <planeGeometry args={[0.685, 0.425]} />
                  <meshPhysicalMaterial
                    map={laptopTex}
                    emissiveMap={laptopTex}
                    emissive="#ffffff"
                    emissiveIntensity={0.64}
                    roughness={0.16}
                    metalness={0.04}
                    clearcoat={0.85}
                    clearcoatRoughness={0.18}
                  />
                </mesh>
                <mesh position={[0, 0.485, 0.011]}>
                  <sphereGeometry args={[0.009, 10, 10]} />
                  <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.6} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* RIGHT HANGING PAN (GOALS): COLORFUL 3D STUDIO HEADPHONES + DYNAMIC COIN COUNTERWEIGHTS */}
        <group position={[1.28, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.052, 0.016, 12, 24]} />
            <meshStandardMaterial color="#be8e39" metalness={0.58} roughness={0.34} />
          </mesh>

          <group ref={rightPanRef}>
            {/* Wide Curved Outer Side-Bail Arch */}
            <mesh geometry={stirrupGeo}>
              <meshStandardMaterial color="#c9973f" metalness={0.58} roughness={0.32} />
            </mesh>
            {[-0.59, 0.59].map((rx) => (
              <mesh key={rx} position={[rx, -0.84, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.055, 14]} />
                <meshStandardMaterial color="#252e3a" metalness={0.48} roughness={0.38} />
              </mesh>
            ))}

            {/* Hammered Brass Pan + Dark Charcoal Felt Cushion Liner */}
            <mesh geometry={panGeo} position={[0, -0.96, 0]}>
              <meshStandardMaterial color="#c9973f" metalness={0.56} roughness={0.34} />
            </mesh>
            <mesh position={[0, -0.932, 0]}>
              <cylinderGeometry args={[0.47, 0.45, 0.018, 32]} />
              <meshStandardMaterial color="#1e242c" metalness={0.04} roughness={0.9} />
            </mesh>

            {/* Front Engraved Brass Rim Tag ("GOALS") */}
            <mesh position={[0, -0.88, 0.61]} rotation={[-0.22, 0, 0]}>
              <boxGeometry args={[0.38, 0.095, 0.016]} />
              <meshStandardMaterial map={rightTagTex} metalness={0.42} roughness={0.38} />
            </mesh>

            {/* Dynamic Counterweight Gold Rupee Coin Stack (visible above brass dish lip) */}
            <group position={[0.35, -0.892, 0.14]}>
              {[0, 1, 2, 3, 4].map((coinIdx) => (
                <mesh
                  key={coinIdx}
                  ref={(el) => {
                    coinWeightRefs.current[coinIdx] = el;
                  }}
                  position={[
                    (coinIdx % 2 === 0 ? 1 : -1) * 0.005,
                    coinIdx * 0.032,
                    (coinIdx % 3) * 0.004,
                  ]}
                >
                  <cylinderGeometry args={[0.105, 0.105, 0.028, 22]} />
                  <meshStandardMaterial color="#ddb050" metalness={0.58} roughness={0.28} />
                </mesh>
              ))}
            </group>

            {/* Preset Accent Companion Prop (Goa Weekend Luggage Tag vs Concert VIP Pass) */}
            <group ref={tripTagRef} position={[-0.36, -0.83, 0.18]} rotation={[0.16, 0.32, -0.06]} visible={false}>
              <mesh>
                <boxGeometry args={[0.19, 0.13, 0.044]} />
                <meshPhysicalMaterial color="#16a38a" roughness={0.28} clearcoat={0.55} />
              </mesh>
              <mesh position={[0, 0.032, 0.024]}>
                <boxGeometry args={[0.14, 0.026, 0.006]} />
                <meshStandardMaterial color="#fef3c7" roughness={0.7} />
              </mesh>
            </group>
            <group ref={concertPassRef} position={[-0.36, -0.82, 0.18]} rotation={[0.18, 0.3, 0.08]} visible={false}>
              <mesh>
                <boxGeometry args={[0.16, 0.22, 0.018]} />
                <meshPhysicalMaterial color="#e11d48" roughness={0.28} clearcoat={0.6} />
              </mesh>
              <mesh position={[0, 0.06, 0.012]}>
                <boxGeometry args={[0.125, 0.042, 0.004]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.45} roughness={0.3} />
              </mesh>
            </group>

            {/* Detailed Colorful 3D Studio Over-Ear Headphones on Low Cushion Cradle */}
            <group position={[-0.03, -0.916, 0.0]} rotation={[0.06, -0.34, 0]} scale={1.16}>
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.2, 0.23, 0.04, 28]} />
                <meshStandardMaterial color="#252e3a" metalness={0.14} roughness={0.62} />
              </mesh>
              <mesh position={[0, 0.042, 0]}>
                <cylinderGeometry args={[0.16, 0.18, 0.014, 24]} />
                <meshStandardMaterial color="#be8f38" metalness={0.56} roughness={0.34} />
              </mesh>

              {/* Vibrant Coral-Vermilion Outer Headband Arch + Subtle Stitch Ribbing */}
              <mesh geometry={headbandGeo}>
                <meshPhysicalMaterial
                  color="#dc4628"
                  metalness={0.12}
                  roughness={0.26}
                  clearcoat={0.72}
                />
              </mesh>
              <mesh geometry={headbandPadGeo}>
                <meshStandardMaterial color="#efe2c8" metalness={0.04} roughness={0.78} />
              </mesh>

              {/* Teal Coiled Audio Cable + Gold 3.5mm Plug Tip */}
              <mesh geometry={cableGeo}>
                <meshStandardMaterial color="#0f766e" metalness={0.1} roughness={0.55} />
              </mesh>
              <mesh position={[0.235, 0.022, 0.185]} rotation={[0, -0.5, Math.PI / 2]}>
                <cylinderGeometry args={[0.012, 0.008, 0.045, 10]} />
                <meshStandardMaterial color="#e0b254" metalness={0.72} roughness={0.24} />
              </mesh>

              {/* Left & Right Earcup Assemblies with Perforated Grille & Micro Hinge Screws */}
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 0.245, 0.36, 0]} rotation={[0, 0, side * 0.08]}>
                  <mesh position={[0, -0.045, 0]}>
                    <boxGeometry args={[0.028, 0.22, 0.045]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.28} />
                  </mesh>
                  <mesh position={[0, -0.145, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.03, 0.03, 0.072, 14]} />
                    <meshStandardMaterial color="#ca973e" metalness={0.62} roughness={0.32} />
                  </mesh>
                  {/* Chrome Hinge Micro-Rivet */}
                  <mesh position={[0, -0.145, 0.038]}>
                    <sphereGeometry args={[0.012, 10, 10]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
                  </mesh>

                  <group position={[side * -0.015, -0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <mesh>
                      <cylinderGeometry args={[0.142, 0.12, 0.094, 28]} />
                      <meshPhysicalMaterial
                        color="#0f766e"
                        metalness={0.18}
                        roughness={0.28}
                        clearcoat={0.68}
                      />
                    </mesh>

                    {/* Outer Amber Ring & Coral Cap */}
                    <mesh position={[0, -side * 0.046, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.1, 0.014, 12, 28]} />
                      <meshStandardMaterial color="#d97706" metalness={0.56} roughness={0.32} />
                    </mesh>
                    <mesh position={[0, -side * 0.05, 0]}>
                      <cylinderGeometry args={[0.068, 0.068, 0.015, 24]} />
                      <meshPhysicalMaterial
                        color="#dc4628"
                        metalness={0.18}
                        roughness={0.28}
                        clearcoat={0.6}
                      />
                    </mesh>

                    {/* Perforated Inner Speaker Driver Grille Disc */}
                    <mesh position={[0, side * 0.045, 0]} rotation={[side > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0]}>
                      <circleGeometry args={[0.088, 24]} />
                      <meshStandardMaterial map={grilleTex} roughness={0.6} metalness={0.3} />
                    </mesh>

                    {/* Plush Charcoal Memory-Foam Ear Cushion */}
                    <mesh position={[0, side * 0.054, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.104, 0.042, 16, 28]} />
                      <meshStandardMaterial color="#1e242c" metalness={0.04} roughness={0.88} />
                    </mesh>
                  </group>
                </group>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
