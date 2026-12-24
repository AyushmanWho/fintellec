import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import {
  Component,
  memo,
  Suspense,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { arcCoins, CoinArtwork } from "../components/CoinScene";
import { useMotionPreferences } from "../motion/CinematicMotion";
import {
  coinChamberScale,
  coinRollAtChapter,
  computeLightAtmosphere,
  computeStationCoinOffset,
  getStoryInteractiveState,
  rigidJourneyCoinScale,
  smoothstep,
  type StationCenterIndex,
  stationAnchor,
  stationScale,
  stationScrollWorldY,
  subscribeStoryInteractiveState,
} from "./journey";
import {
  HERO_SCENE_READY_EVENT,
  computeArchHandoffOffsets,
  computeCoinArchIntroPose,
  computeCoinIdleFloat,
} from "../lib/heroIntro";
import { StoryEnvironment } from "./StoryEnvironment";
import { type JourneyLayout, useHomepageJourney } from "./useHomepageJourney";

const CENTER = 5;
type ArcCoin = (typeof arcCoins)[number];

type IntroClockState = {
  ready: boolean;
  elapsed: number;
  warmupFrames: number;
  compiled: boolean;
};

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    return false;
  }
}

function computeHeroFrame(layout: JourneyLayout) {
  const { height, heroTop, heroHeight, scrollY } = layout;
  const safeHeight = Math.max(1, height);
  const vHeight0 = 2 * 12.5 * Math.tan(THREE.MathUtils.degToRad(38 / 2));
  const heroScale =
    (heroHeight / safeHeight) *
    (Math.tan(THREE.MathUtils.degToRad(38 / 2)) / Math.tan(THREE.MathUtils.degToRad(34 / 2)));
  const anchorCenterPx = heroTop - scrollY + heroHeight / 2;
  const anchorWorldY = ((safeHeight / 2 - anchorCenterPx) / safeHeight) * vHeight0;
  return { heroScale, anchorWorldY };
}

function sampleProtagonistPosition(
  layout: JourneyLayout,
  tablet: boolean,
  out: THREE.Vector3,
) {
  const { chapter, mobile, scrollY, stops, height } = layout;
  const clamped = Math.max(0, Math.min(5, chapter));
  const s5Scale = stationScale(5, mobile, tablet);
  const piggyTopOffset = s5Scale * 1.92;
  const piggySettledY = s5Scale * 0.54;

  // Chapters 0..0.64: Hero Arch Center -> Top Intake Funnel of Station 1 ("MONTHLY POOL" Cart Gate)
  if (clamped < 0.64) {
    const { heroScale, anchorWorldY } = computeHeroFrame(layout);
    const heroStartY = anchorWorldY + 0.77 * heroScale;
    const heroStartZ = 1.25 * heroScale;
    const s1 = stationAnchor(1, mobile, tablet);
    const s1EntryScrollY =
      stops.length > 1 ? THREE.MathUtils.lerp(stops[0], stops[1], 0.64) : undefined;
    const [inX, inY, inZ] = computeStationCoinOffset(1, 0.64, mobile, tablet);
    const s1TopAtEntry =
      stationScrollWorldY(1, 0.64, mobile, tablet, s1EntryScrollY, stops, height) + inY;
    const t = smoothstep(0, 0.64, clamped);
    out.set(
      THREE.MathUtils.lerp(0, s1[0] + inX, t),
      THREE.MathUtils.lerp(heroStartY, s1TopAtEntry, t),
      THREE.MathUtils.lerp(heroStartZ, s1[2] + inZ, t),
    );
    return;
  }

  // Stations 1..4 pass-through using physically believable non-clipping entry/exit chutes
  for (const c of [1, 2, 3, 4] as const) {
    const exitEnd = c + 0.36;
    const sc = stationAnchor(c, mobile, tablet);

    if (clamped <= exitEnd) {
      const [dx, dy, dz] = computeStationCoinOffset(c, clamped, mobile, tablet);
      const stationY = stationScrollWorldY(c, clamped, mobile, tablet, scrollY, stops, height);
      out.set(sc[0] + dx, stationY + dy, sc[2] + dz);
      return;
    }

    const nextC = (c + 1) as StationCenterIndex;
    const nextEntryStart = nextC - 0.36;
    if (clamped < nextEntryStart) {
      const sNext = stationAnchor(nextC, mobile, tablet);
      const exitScrollY =
        stops.length > nextC ? THREE.MathUtils.lerp(stops[c], stops[nextC], 0.36) : undefined;
      const nextEntryScrollY =
        stops.length > nextC ? THREE.MathUtils.lerp(stops[c], stops[nextC], 0.64) : undefined;

      const [exX, exY, exZ] = computeStationCoinOffset(c, exitEnd, mobile, tablet);
      const fromY =
        stationScrollWorldY(c, exitEnd, mobile, tablet, exitScrollY, stops, height) + exY;
      const [nxX, nxY, nxZ] =
        nextC === 5
          ? [0, piggyTopOffset, 0]
          : computeStationCoinOffset(nextC as 1 | 2 | 3 | 4, nextEntryStart, mobile, tablet);
      const toY =
        stationScrollWorldY(nextC, nextEntryStart, mobile, tablet, nextEntryScrollY, stops, height) +
        nxY;
      const travelT = smoothstep(exitEnd, nextEntryStart, clamped);
      out.set(
        THREE.MathUtils.lerp(sc[0] + exX, sNext[0] + nxX, travelT),
        THREE.MathUtils.lerp(fromY, toY, travelT),
        THREE.MathUtils.lerp(sc[2] + exZ, sNext[2] + nxZ, travelT),
      );
      return;
    }
  }

  // Station 5 (Terracotta Gullak): enter cleanly through top basalt slot and seat rim inside slot
  const s5 = stationAnchor(5, mobile, tablet);
  const s5Y = stationScrollWorldY(5, clamped, mobile, tablet, scrollY, stops, height);
  const insertT = smoothstep(4.64, 4.98, clamped);
  const localY = THREE.MathUtils.lerp(
    piggyTopOffset,
    piggySettledY + 0.26 * (s5Scale / 0.78),
    insertT,
  );
  out.set(s5[0], s5Y + localY, s5[2]);
}

function JourneyCoin({
  coin,
  index,
  layout,
  introClock,
  playIntro,
  reducedMotion,
}: {
  coin: ArcCoin;
  index: number;
  layout: MutableRefObject<JourneyLayout>;
  introClock: MutableRefObject<IntroClockState>;
  playIntro: boolean;
  reducedMotion: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  const roll = useMemo(() => new THREE.Quaternion(), []);
  const faceNormal = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const smoothPos = useRef<THREE.Vector3 | null>(null);
  const smoothRot = useRef<THREE.Vector3 | null>(null);
  const smoothScale = useRef<number | null>(null);
  const smoothBiasRef = useRef(0);
  const center = index === CENTER;
  const rotation = coin.rotation ?? [Math.PI / 2, 0, 0];
  const scale = coin.scale ?? 1;

  const initialPose = useMemo(
    () =>
      computeCoinArchIntroPose(
        index,
        CENTER,
        coin.position,
        rotation,
        scale,
        0,
        reducedMotion || !playIntro,
      ),
    [coin.position, index, playIntro, reducedMotion, rotation, scale],
  );

  useFrame((state, rawDelta) => {
    if (!group.current) return;
    // Clamp frame delta so brief main-thread work never causes visual jumps
    const dt = Math.min(rawDelta, 1 / 30);
    const elapsed = introClock.current.elapsed;
    const currentLayout = layout.current;
    const { chapter, scrollY, mobile, width } = currentLayout;
    const tablet = !mobile && width <= 900;
    const { heroScale, anchorWorldY } = computeHeroFrame(currentLayout);
    const completed = reducedMotion || !playIntro || scrollY > 40;
    const departure = smoothstep(0, 0.78, chapter);

    // Non-center hero coins stay in the Hero arch and scroll UP naturally with the Hero section.
    // The Hero Rupee Coin remains visible through all 3D stations (Ch1..Ch5), never hiding behind DOM cards.
    group.current.visible = center ? true : chapter < 0.72 && anchorWorldY < 6.5;

    if (center && chapter > 0 && !reducedMotion) {
      sampleProtagonistPosition(currentLayout, tablet, target);
      const handoff = computeArchHandoffOffsets(index, CENTER, chapter);
      const { utilizationPct, coinBias } = getStoryInteractiveState();

      // Inside Chapter 2's brass aperture ring, the Hero Coin acts as the live flywheel weight:
      // shifting gently left/right inside the 0.67 ring and rotating with the balance pull.
      const apertureWindow =
        smoothstep(1.68, 1.9, chapter) * (1 - smoothstep(2.1, 2.32, chapter));
      const biasAlpha = 1 - Math.exp(-8 * dt);
      smoothBiasRef.current = THREE.MathUtils.lerp(
        smoothBiasRef.current,
        coinBias * apertureWindow,
        biasAlpha,
      );
      if (apertureWindow > 0.02 && Math.abs(coinBias * apertureWindow - smoothBiasRef.current) > 0.004) {
        state.invalidate();
      }
      const apertureShiftX = smoothBiasRef.current * 0.075;
      const apertureDipY = -Math.abs(smoothBiasRef.current) * 0.018;

      group.current.position.set(
        target.x + handoff.offsetX + apertureShiftX,
        target.y + handoff.offsetY + apertureDipY,
        target.z + handoff.offsetZ,
      );

      const budgetLoad = smoothstep(0.6, 1.35, chapter) * (1 - smoothstep(1.45, 2.0, chapter));
      const loadLean = budgetLoad * (utilizationPct / 100) * 0.14;

      const slotAlignment = smoothstep(0, 0.45, chapter);
      group.current.rotation.set(
        THREE.MathUtils.lerp(rotation[0], Math.PI / 2, slotAlignment) + loadLean,
        THREE.MathUtils.lerp(rotation[1], 0, slotAlignment) + handoff.rotYOffset,
        THREE.MathUtils.lerp(rotation[2], 0, slotAlignment) + handoff.rotZOffset,
      );
      group.current.quaternion.multiply(
        roll.setFromAxisAngle(faceNormal, coinRollAtChapter(chapter) + smoothBiasRef.current * 0.72),
      );
      // Transition ONCE smoothly out of the Hero section to a single rigid coin size across Chapters 1..5
      const rigidScale = rigidJourneyCoinScale(mobile, tablet);
      const baseChapterScale = THREE.MathUtils.lerp(scale * heroScale, rigidScale, departure);
      group.current.scale.setScalar(
        coinChamberScale(chapter, baseChapterScale) * handoff.scaleMultiplier,
      );
      smoothPos.current = null;
      smoothRot.current = null;
      smoothScale.current = null;
    } else if (center && reducedMotion && chapter >= 0.5) {
      const staticLayout = { ...currentLayout, chapter: Math.round(chapter) };
      sampleProtagonistPosition(staticLayout, tablet, target);
      group.current.position.copy(target);
      group.current.rotation.set(Math.PI / 2, 0, -0.04);
      const rigidScale = rigidJourneyCoinScale(mobile, tablet);
      group.current.scale.setScalar(coinChamberScale(staticLayout.chapter, rigidScale));
    } else {
      const pose = computeCoinArchIntroPose(
        index,
        CENTER,
        coin.position,
        rotation,
        scale,
        elapsed,
        completed,
      );
      const idleFloat = reducedMotion
        ? 0
        : computeCoinIdleFloat(elapsed, pose.settleEndSec, index);
      const handoff =
        !reducedMotion && chapter > 0
          ? computeArchHandoffOffsets(index, CENTER, chapter)
          : {
              offsetX: 0,
              offsetY: 0,
              offsetZ: 0,
              rotYOffset: 0,
              rotZOffset: 0,
              scaleMultiplier: 1,
            };

      const targetX = (pose.position[0] + handoff.offsetX) * heroScale;
      const targetY = anchorWorldY + (pose.position[1] + idleFloat + handoff.offsetY) * heroScale;
      const targetZ = (pose.position[2] + handoff.offsetZ) * heroScale;
      const targetRotX = pose.rotation[0];
      const targetRotY = pose.rotation[1] + handoff.rotYOffset;
      const targetRotZ = pose.rotation[2] + handoff.rotZOffset;
      const targetScale = pose.scale * heroScale * handoff.scaleMultiplier;

      // Apply subtle exponential micro-jitter smoothing during active hero flight
      // while staying locked tightly to scroll position if the user scrolls.
      if (completed || scrollY > 2 || smoothPos.current === null || smoothRot.current === null || smoothScale.current === null) {
        if (!smoothPos.current) smoothPos.current = new THREE.Vector3(targetX, targetY, targetZ);
        else smoothPos.current.set(targetX, targetY, targetZ);
        if (!smoothRot.current)
          smoothRot.current = new THREE.Vector3(targetRotX, targetRotY, targetRotZ);
        else smoothRot.current.set(targetRotX, targetRotY, targetRotZ);
        smoothScale.current = targetScale;
      } else {
        const smoothAlpha = 1 - Math.exp(-26 * dt);
        smoothPos.current.x = THREE.MathUtils.lerp(smoothPos.current.x, targetX, smoothAlpha);
        smoothPos.current.y = THREE.MathUtils.lerp(smoothPos.current.y, targetY, smoothAlpha);
        smoothPos.current.z = THREE.MathUtils.lerp(smoothPos.current.z, targetZ, smoothAlpha);
        smoothRot.current.x = THREE.MathUtils.lerp(smoothRot.current.x, targetRotX, smoothAlpha);
        smoothRot.current.y = THREE.MathUtils.lerp(smoothRot.current.y, targetRotY, smoothAlpha);
        smoothRot.current.z = THREE.MathUtils.lerp(smoothRot.current.z, targetRotZ, smoothAlpha);
        smoothScale.current = THREE.MathUtils.lerp(smoothScale.current, targetScale, smoothAlpha);
      }

      group.current.position.copy(smoothPos.current);
      group.current.rotation.set(smoothRot.current.x, smoothRot.current.y, smoothRot.current.z);
      group.current.scale.setScalar(smoothScale.current);
      if (smoothScale.current < 0.004) {
        group.current.visible = false;
      }
    }
  });

  return (
    <group
      ref={group}
      name={center ? "fintellec-protagonist" : `fintellec-arch-${index}`}
      position={initialPose.position}
      rotation={initialPose.rotation}
      scale={initialPose.scale}
      visible={initialPose.scale >= 0.004}
    >
      <CoinArtwork />
    </group>
  );
}

function IntroClockDriver({
  introClock,
  ready,
  reducedMotion,
}: {
  introClock: MutableRefObject<IntroClockState>;
  ready: () => void;
  reducedMotion: boolean;
}) {
  const readyDispatched = useRef(false);

  useFrame(({ gl, scene, camera }, rawDelta) => {
    const clock = introClock.current;

    if (!clock.compiled) {
      clock.compiled = true;
      gl.compile(scene, camera);
      return;
    }

    // Wait 2 rendered frames after shader/PMREM compile so first-paint work finishes
    // completely before the coins start gliding from 0.000s (eliminates launch hitch).
    if (!clock.ready) {
      clock.warmupFrames += 1;
      if (clock.warmupFrames >= 2 || reducedMotion) {
        clock.ready = true;
        if (!readyDispatched.current) {
          readyDispatched.current = true;
          ready();
          window.dispatchEvent(new CustomEvent(HERO_SCENE_READY_EVENT));
        }
      }
      return;
    }

    // Clamp spikes while keeping real-time cadence aligned with the typing choreography
    clock.elapsed += Math.min(rawDelta, 1 / 15);
  });

  return null;
}

function SceneRig({
  layout,
  introClock,
  root,
  reducedMotion,
}: {
  layout: MutableRefObject<JourneyLayout>;
  introClock: MutableRefObject<IntroClockState>;
  root: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
}) {
  const { camera, invalidate } = useThree();
  const shadow = useRef<THREE.Mesh>(null);
  const pedestal = useRef<THREE.Mesh>(null);
  const sweep = useRef<THREE.PointLight>(null);
  const obsidianRim = useRef<THREE.PointLight>(null);
  const terracottaGlow = useRef<THREE.PointLight>(null);
  const protagonistRef = useRef<THREE.Object3D | null>(null);
  const lastAspect = useRef(0);
  const lastSweepHex = useRef("#f8f6f2");
  const shadowPoint = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const page = root.current;
    const invalidateOnly = () => invalidate();
    window.addEventListener("resize", invalidateOnly, { passive: true });
    page?.addEventListener("journeychange", invalidateOnly);
    const unsubscribe = subscribeStoryInteractiveState(() => {
      invalidate();
    });
    return () => {
      window.removeEventListener("resize", invalidateOnly);
      page?.removeEventListener("journeychange", invalidateOnly);
      unsubscribe();
    };
  }, [invalidate, root]);

  useFrame(({ scene, gl }) => {
    const view = camera as THREE.PerspectiveCamera;
    const { chapter, height, width, scrollY, stops, mobile } = layout.current;
    const blend = reducedMotion ? (chapter < 0.5 ? 0 : 1) : smoothstep(0, 1, chapter);
    const nextAspect = width / Math.max(1, height);

    // Keep camera FOV and projection rock-solid at 38° across the entire page and
    // only recompute the projection matrix when viewport aspect actually changes.
    if (view.fov !== 38 || Math.abs(lastAspect.current - nextAspect) > 0.0001) {
      view.fov = 38;
      view.aspect = nextAspect;
      lastAspect.current = nextAspect;
      view.updateProjectionMatrix();
    }
    view.position.set(0, 0, 12.5);
    view.rotation.set(0, 0, 0);

    if (!protagonistRef.current) {
      protagonistRef.current = scene.getObjectByName("fintellec-protagonist") ?? null;
    }
    const protagonist = protagonistRef.current;
    if (protagonist && !reducedMotion) {
      view.position.x = protagonist.position.x * 0.02 * blend;
    }
    if (protagonist && shadow.current) {
      shadowPoint.copy(protagonist.position);
      shadow.current.position.set(shadowPoint.x + 0.08, shadowPoint.y - 0.72, shadowPoint.z - 0.55);
      shadow.current.scale.set(0.62, 0.11, 1);
      const chapter1ShadowFade =
        smoothstep(0.66, 0.84, chapter) * (1 - smoothstep(1.36, 1.54, chapter));
      const chapter2ShadowFade =
        smoothstep(1.66, 1.84, chapter) * (1 - smoothstep(2.26, 2.44, chapter));
      const chapter3ShadowFade =
        smoothstep(2.66, 2.84, chapter) * (1 - smoothstep(3.38, 3.54, chapter));
      const chapter4ShadowFade =
        smoothstep(3.66, 3.84, chapter) * (1 - smoothstep(4.26, 4.44, chapter));
      shadow.current.visible =
        chapter > 0.15 &&
        chapter1ShadowFade < 0.85 &&
        chapter2ShadowFade < 0.85 &&
        chapter3ShadowFade < 0.85 &&
        chapter4ShadowFade < 0.85 &&
        chapter < 4.58;
    }
    if (pedestal.current) {
      const tablet = !mobile && width <= 900;
      const s5Y = stationScrollWorldY(5, chapter, mobile, tablet, scrollY, stops, height);
      pedestal.current.visible = true;
      pedestal.current.scale.setScalar(mobile ? 0.68 : 0.85);
      pedestal.current.position.set(0, s5Y - (mobile ? 0.7 : 0.96), 0.8);
    }
    const atmo = computeLightAtmosphere(chapter);
    if (sweep.current) {
      const openingTime = introClock.current.elapsed;
      const phase =
        chapter === 0 ? Math.min(1, Math.max(0, (openingTime - 0.65) / 1.85)) : chapter / 5;
      sweep.current.position.x = THREE.MathUtils.lerp(-6, 6, phase);
      sweep.current.position.y = 3.6;
      sweep.current.position.z = 7.6;
      sweep.current.intensity = reducedMotion ? 5 : 6 + Math.sin(phase * Math.PI) * 4.5;
      if (lastSweepHex.current !== atmo.sweepHex) {
        lastSweepHex.current = atmo.sweepHex;
        sweep.current.color.set(atmo.sweepHex);
      }
    }
    if (obsidianRim.current) {
      obsidianRim.current.intensity = atmo.obsidianRimIntensity;
    }
    if (terracottaGlow.current) {
      terracottaGlow.current.intensity = atmo.terracottaGlowIntensity;
    }
    gl.render(scene, camera);
  }, 1);

  return (
    <>
      <pointLight ref={sweep} position={[-6, 3.6, 7.6]} color="#f8f6f2" intensity={6} />
      <pointLight ref={obsidianRim} position={[-5.2, 1.4, 3.8]} color="#9be6d5" intensity={0} />
      <pointLight ref={terracottaGlow} position={[2.2, -0.5, 4.5]} color="#ffdcb8" intensity={0} />
      <mesh ref={shadow} visible={false}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#1c1a18" transparent opacity={0.11} depthWrite={false} />
      </mesh>
      <mesh ref={pedestal} visible={false}>
        <cylinderGeometry args={[1.55, 1.65, 0.12, 64]} />
        <meshStandardMaterial color="#c8bfb0" metalness={0.04} roughness={0.86} />
      </mesh>
    </>
  );
}

class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return <div className="journey-fallback">Fintellec — every rupee has a place to go.</div>;
    return this.props.children;
  }
}

export const HomepageJourney = memo(function HomepageJourney({
  root,
  playIntro,
}: {
  root: RefObject<HTMLElement | null>;
  playIntro: boolean;
}) {
  const layout = useHomepageJourney(root);
  const { reducedMotion } = useMotionPreferences();
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const markReady = useMemo(() => () => setReady(true), []);
  const introClock = useRef<IntroClockState>({
    ready: false,
    elapsed: 0,
    warmupFrames: 0,
    compiled: false,
  });

  useEffect(() => {
    const page = root.current;
    if (!page) return;
    let inView = true;
    const sync = () => setActive(inView && document.visibilityState !== "hidden");
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(page);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [root]);

  const maxDpr = isSoftwareGl
    ? 1
    : typeof window !== "undefined" && window.innerWidth <= 600
      ? 1.1
      : 1.5;

  return (
    <div
      className="homepage-journey"
      role="img"
      aria-label="The original Fintellec center coin rolls out of its arch, enters and exits each thematic 3D chapter station as you scroll, and locks into the final pedestal."
    >
      {!ready && (
        <div className="journey-loading" role="status">
          <span className="journey-loading-rule" />
          Preparing your journey
        </div>
      )}
      <CanvasBoundary>
        <Canvas
          dpr={[1, maxDpr]}
          camera={{ position: [0, 0, 12.5], fov: 38 }}
          frameloop={!active ? "never" : reducedMotion || (isSoftwareGl && ready) ? "demand" : "always"}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
          fallback={<div className="journey-fallback">Follow the Fintellec story below.</div>}
        >
          <ambientLight intensity={0.58} color="#f6f4f0" />
          <directionalLight position={[-6.5, 8, 8]} intensity={1.95} color="#fffaf2" />
          <spotLight
            position={[6, 7, 6]}
            intensity={40}
            angle={0.48}
            penumbra={0.9}
            color="#ffffff"
          />
          <pointLight position={[-6, -1.5, 6.5]} intensity={5.5} color="#f1ede6" />
          <pointLight position={[8, 4.5, 8.5]} intensity={5.5} color="#fff7ec" />
          <Suspense fallback={null}>
            <IntroClockDriver
              introClock={introClock}
              ready={markReady}
              reducedMotion={reducedMotion}
            />
            {arcCoins.map((coin, index) => (
              <JourneyCoin
                key={index}
                coin={coin}
                index={index}
                layout={layout}
                introClock={introClock}
                playIntro={playIntro}
                reducedMotion={reducedMotion}
              />
            ))}
            <StoryEnvironment layout={layout} reducedMotion={reducedMotion} />
            <Environment files="/environments/studio_small_03_1k.hdr" environmentIntensity={0.62} />
          </Suspense>
          <SceneRig
            layout={layout}
            introClock={introClock}
            root={root}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
});
