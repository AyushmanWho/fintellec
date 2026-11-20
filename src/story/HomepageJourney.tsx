import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import {
  Component,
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
  smoothstep,
  type StationCenterIndex,
  stationAnchor,
  stationScrollWorldY,
  subscribeStoryInteractiveState,
} from "./journey";
import { StoryEnvironment } from "./StoryEnvironment";
import { type JourneyLayout, useHomepageJourney } from "./useHomepageJourney";

const CENTER = 5;
type ArcCoin = (typeof arcCoins)[number];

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
  const chuteOffset = mobile ? 1.15 : tablet ? 1.35 : 1.72;
  const piggyTopOffset = mobile ? 1.05 : tablet ? 1.22 : 1.52;
  const piggySettledY = mobile ? 0.28 : tablet ? 0.34 : 0.42;

  // Segment 0: Hero arch center -> Top intake slot of Station 1
  if (clamped < 0.64) {
    const { heroScale, anchorWorldY } = computeHeroFrame(layout);
    const heroStartY = anchorWorldY + 0.77 * heroScale;
    const heroStartZ = 1.25 * heroScale;

    const s1 = stationAnchor(1, mobile, tablet);
    const entryScrollY =
      stops.length > 1 ? THREE.MathUtils.lerp(stops[0], stops[1], 0.64) : undefined;
    const s1TopAtEntry =
      stationScrollWorldY(1, 0.64, mobile, tablet, entryScrollY, stops, height) + chuteOffset;
    const t = smoothstep(0, 0.64, clamped);
    out.set(
      THREE.MathUtils.lerp(0, s1[0], t),
      THREE.MathUtils.lerp(heroStartY, s1TopAtEntry, t),
      THREE.MathUtils.lerp(heroStartZ, s1[2], t),
    );
    return;
  }

  // Stations 1..4 pass-through (enter from top slot -> inside solid body -> leave out bottom slot)
  // and inter-station diagonal travel from bottom of station `c` to top of station `c + 1`
  for (const c of [1, 2, 3, 4] as const) {
    const entryStart = c - 0.36;
    const centerIn = c - 0.06;
    const centerOut = c + 0.06;
    const exitEnd = c + 0.36;
    const sc = stationAnchor(c, mobile, tablet);

    if (clamped <= exitEnd) {
      let localY = 0;
      if (clamped < centerIn) {
        const enterT = smoothstep(entryStart, centerIn, clamped);
        localY = THREE.MathUtils.lerp(chuteOffset, 0, enterT);
      } else if (clamped > centerOut) {
        const exitT = smoothstep(centerOut, exitEnd, clamped);
        localY = THREE.MathUtils.lerp(0, -chuteOffset, exitT);
      }
      const stationY = stationScrollWorldY(c, clamped, mobile, tablet, scrollY, stops, height);
      out.set(sc[0], stationY + localY, sc[2]);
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

      const fromY =
        stationScrollWorldY(c, exitEnd, mobile, tablet, exitScrollY, stops, height) - chuteOffset;
      const nextOffset = nextC === 5 ? piggyTopOffset : chuteOffset;
      const toY =
        stationScrollWorldY(nextC, nextEntryStart, mobile, tablet, nextEntryScrollY, stops, height) +
        nextOffset;
      const travelT = smoothstep(exitEnd, nextEntryStart, clamped);
      out.set(
        THREE.MathUtils.lerp(sc[0], sNext[0], travelT),
        THREE.MathUtils.lerp(fromY, toY, travelT),
        THREE.MathUtils.lerp(sc[2], sNext[2], travelT),
      );
      return;
    }
  }

  // Station 5 (Solid Grey Piggy Bank): enter through top slot and tuck inside the piggy bank
  const s5 = stationAnchor(5, mobile, tablet);
  const s5Y = stationScrollWorldY(5, clamped, mobile, tablet, scrollY, stops, height);
  const insertT = smoothstep(4.64, 4.98, clamped);
  const localY = THREE.MathUtils.lerp(piggyTopOffset, piggySettledY, insertT);
  out.set(s5[0], s5Y + localY, s5[2]);
}

function JourneyCoin({
  coin,
  index,
  layout,
  playIntro,
  reducedMotion,
}: {
  coin: ArcCoin;
  index: number;
  layout: MutableRefObject<JourneyLayout>;
  playIntro: boolean;
  reducedMotion: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  const roll = useMemo(() => new THREE.Quaternion(), []);
  const faceNormal = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const center = index === CENTER;
  const rotation = coin.rotation ?? [Math.PI / 2, 0, 0];
  const scale = coin.scale ?? 1;

  useFrame(() => {
    if (!group.current) return;
    if (born.current === null) born.current = performance.now();
    const elapsed = (performance.now() - born.current) / 1000;
    const currentLayout = layout.current;
    const { chapter, scrollY, mobile, width } = currentLayout;
    const tablet = !mobile && width <= 900;
    const { heroScale, anchorWorldY } = computeHeroFrame(currentLayout);
    const completed = reducedMotion || !playIntro || scrollY > 60;
    const order = center ? 0 : index < CENTER ? index + 1 : index;
    const assembly = completed
      ? 1
      : smoothstep(center ? 0 : 0.3 + order * 0.045, center ? 0.72 : 1.02 + order * 0.045, elapsed);
    const departure = smoothstep(0, 0.58, chapter);

    // Non-center hero coins stay in the Hero arch and scroll UP naturally with the Hero section
    // so they never fall down into the "Student life is full of moving parts" section.
    group.current.visible = center || anchorWorldY < 6.5;

    if (center && chapter > 0 && !reducedMotion) {
      sampleProtagonistPosition(currentLayout, tablet, target);
      group.current.position.copy(target);

      const slotAlignment = smoothstep(0, 0.45, chapter);
      group.current.rotation.set(
        THREE.MathUtils.lerp(rotation[0], Math.PI / 2, slotAlignment),
        THREE.MathUtils.lerp(rotation[1], 0, slotAlignment),
        THREE.MathUtils.lerp(rotation[2], 0, slotAlignment),
      );
      group.current.quaternion.multiply(
        roll.setFromAxisAngle(faceNormal, coinRollAtChapter(chapter)),
      );
      const baseChapterScale = THREE.MathUtils.lerp(
        scale * heroScale,
        mobile ? 0.68 : tablet ? 0.76 : 1.04,
        departure,
      );
      group.current.scale.setScalar(coinChamberScale(chapter, baseChapterScale));
    } else if (center && reducedMotion && chapter >= 0.5) {
      const staticLayout = { ...currentLayout, chapter: Math.round(chapter) };
      sampleProtagonistPosition(staticLayout, tablet, target);
      group.current.position.copy(target);
      group.current.rotation.set(Math.PI / 2, 0, -0.04);
      const baseChapterScale = mobile ? 0.68 : tablet ? 0.76 : 1.04;
      group.current.scale.setScalar(coinChamberScale(staticLayout.chapter, baseChapterScale));
    } else {
      const [x, y, z] = coin.position;
      const startY = center ? y + 2.2 : -4.7 - index * 0.1;
      const localX = THREE.MathUtils.lerp(center ? 0 : x * 0.72, x, assembly);
      const localY = THREE.MathUtils.lerp(startY, y - 0.3, assembly);
      const localZ = THREE.MathUtils.lerp(center ? 2.1 : z - 3.6, z, assembly);

      group.current.position.set(
        localX * heroScale,
        anchorWorldY + localY * heroScale,
        localZ * heroScale,
      );
      group.current.rotation.set(
        rotation[0],
        rotation[1] + (center ? (1 - assembly) * 0.75 : 0),
        rotation[2] + (center ? (1 - assembly) * -0.25 : 0),
      );
      group.current.scale.setScalar(
        scale * heroScale * THREE.MathUtils.lerp(center ? 0.92 : 0.28, 1, assembly),
      );
    }
  });

  return (
    <group
      ref={group}
      name={center ? "fintellec-protagonist" : `fintellec-arch-${index}`}
      position={[coin.position[0], coin.position[1] - 0.3, coin.position[2]]}
      rotation={rotation}
      scale={scale}
    >
      <CoinArtwork />
    </group>
  );
}

function SceneRig({
  layout,
  root,
  reducedMotion,
}: {
  layout: MutableRefObject<JourneyLayout>;
  root: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
}) {
  const { camera, invalidate } = useThree();
  const shadow = useRef<THREE.Mesh>(null);
  const pedestal = useRef<THREE.Mesh>(null);
  const sweep = useRef<THREE.PointLight>(null);
  const sweepStart = useRef<number | null>(null);
  const shadowPoint = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const page = root.current;
    const update = () => invalidate();
    page?.addEventListener("journeychange", update);
    const unsubscribe = subscribeStoryInteractiveState(() => {
      invalidate();
    });
    return () => {
      page?.removeEventListener("journeychange", update);
      unsubscribe();
    };
  }, [invalidate, root]);

  useFrame(({ scene, gl }) => {
    const view = camera as THREE.PerspectiveCamera;
    const { chapter, height, width, scrollY, stops, mobile } = layout.current;
    const blend = reducedMotion ? (chapter < 0.5 ? 0 : 1) : smoothstep(0, 1, chapter);

    // Keep camera FOV and projection rock-solid at 38° across the entire page so Station 1
    // sits completely still inside #student-life without any FOV zoom or projection jump.
    view.fov = 38;
    view.aspect = width / Math.max(1, height);
    view.position.set(0, 0, 12.5);
    view.rotation.set(0, 0, 0);
    view.updateProjectionMatrix();

    const protagonist = scene.getObjectByName("fintellec-protagonist");
    if (protagonist && !reducedMotion) {
      view.position.x = protagonist.position.x * 0.02 * blend;
    }
    if (protagonist && shadow.current) {
      shadowPoint.copy(protagonist.position);
      shadow.current.position.set(shadowPoint.x + 0.13, shadowPoint.y - 1.15, shadowPoint.z - 0.75);
      shadow.current.scale.set(1.25, 0.18, 1);
      shadow.current.visible = chapter > 0.15;
    }
    if (pedestal.current) {
      const tablet = !mobile && width <= 900;
      const s5Y = stationScrollWorldY(5, chapter, mobile, tablet, scrollY, stops, height);
      pedestal.current.visible = true;
      pedestal.current.scale.setScalar(mobile ? 0.68 : 0.85);
      pedestal.current.position.set(0, s5Y - (mobile ? 0.7 : 0.96), 0.8);
    }
    if (sweep.current) {
      if (sweepStart.current === null) sweepStart.current = performance.now();
      const openingTime = (performance.now() - sweepStart.current) / 1000;
      const phase =
        chapter === 0 ? Math.min(1, Math.max(0, (openingTime - 0.8) / 1.4)) : chapter / 5;
      sweep.current.position.x = THREE.MathUtils.lerp(-6, 6, phase);
      sweep.current.intensity = reducedMotion ? 12 : 22 + Math.sin(phase * Math.PI) * 14;
    }
    gl.render(scene, camera);
  }, 1);

  return (
    <>
      <pointLight ref={sweep} position={[-6, 2, 5]} color="#baffed" intensity={24} />
      <mesh ref={shadow} visible={false}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#116f68" transparent opacity={0.1} depthWrite={false} />
      </mesh>
      <mesh ref={pedestal} visible={false}>
        <cylinderGeometry args={[1.55, 1.65, 0.12, 64]} />
        <meshPhysicalMaterial color="#6e757a" metalness={0.48} roughness={0.34} />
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

function OpeningReady({ ready }: { ready: () => void }) {
  useEffect(ready, [ready]);
  return null;
}

export function HomepageJourney({
  root,
  playIntro,
}: {
  root: RefObject<HTMLElement | null>;
  playIntro: boolean;
}) {
  const layout = useHomepageJourney(root);
  const { reducedMotion } = useMotionPreferences();
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const markReady = useMemo(() => () => setReady(true), []);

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
          dpr={[1, window.innerWidth <= 600 ? 1.15 : 1.65]}
          camera={{ position: [0, 0, 12.5], fov: 38 }}
          frameloop={!active ? "never" : reducedMotion ? "demand" : "always"}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
          fallback={<div className="journey-fallback">Follow the Fintellec story below.</div>}
        >
          <ambientLight intensity={0.62} color="#f8fafc" />
          <directionalLight position={[-6.5, 8, 8]} intensity={4.8} color="#fffbeb" />
          <spotLight
            position={[6, 7, 6]}
            intensity={130}
            angle={0.4}
            penumbra={0.82}
            color="#ffffff"
          />
          <pointLight position={[-5, -1.5, 4]} intensity={24} color="#38bdf8" />
          <pointLight position={[5, 2, 4]} intensity={22} color="#f59e0b" />
          <pointLight position={[0, -3, 3]} intensity={20} color="#39bfa9" />
          <Suspense fallback={null}>
            <OpeningReady ready={markReady} />
            {arcCoins.map((coin, index) => (
              <JourneyCoin
                key={index}
                coin={coin}
                index={index}
                layout={layout}
                playIntro={playIntro}
                reducedMotion={reducedMotion}
              />
            ))}
            <StoryEnvironment layout={layout} reducedMotion={reducedMotion} />
            <Environment files="/environments/studio_small_03_1k.hdr" environmentIntensity={0.78} />
          </Suspense>
          <SceneRig layout={layout} root={root} reducedMotion={reducedMotion} />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
