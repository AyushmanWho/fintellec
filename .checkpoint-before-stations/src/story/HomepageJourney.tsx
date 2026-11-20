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
import { coinRollAtChapter, smoothstep } from "./journey";
import { StoryEnvironment } from "./StoryEnvironment";
import { type JourneyLayout, useHomepageJourney } from "./useHomepageJourney";

const CENTER = 5;
type ArcCoin = (typeof arcCoins)[number];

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
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 0.77, 1.25),
          new THREE.Vector3(3.55, 0.75, 1.5),
          new THREE.Vector3(-3.45, -0.1, 1.9),
          new THREE.Vector3(3.5, 0.7, 1.2),
          new THREE.Vector3(-3.3, 0.1, 1.3),
          new THREE.Vector3(0, 1.65, 0.8),
        ],
        false,
        "catmullrom",
        0.1,
      ),
    [],
  );
  const mobileCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 0.77, 1.25),
          new THREE.Vector3(0.55, 2.55, 1.0),
          new THREE.Vector3(-0.55, 2.45, 1.3),
          new THREE.Vector3(0.5, 2.6, 0.9),
          new THREE.Vector3(-0.4, 2.5, 0.8),
          new THREE.Vector3(0, 2.5, 0.7),
        ],
        false,
        "catmullrom",
        0.1,
      ),
    [],
  );

  useFrame(() => {
    if (!group.current) return;
    if (born.current === null) born.current = performance.now();
    const elapsed = (performance.now() - born.current) / 1000;
    const { chapter, scrollY, mobile, width } = layout.current;
    const tablet = !mobile && width <= 900;
    const completed = reducedMotion || !playIntro || scrollY > 60;
    // Center first; all remaining coins keep their approved final coordinates.
    const order = center ? 0 : index < CENTER ? index + 1 : index;
    const assembly = completed
      ? 1
      : smoothstep(center ? 0 : 0.3 + order * 0.045, center ? 0.72 : 1.02 + order * 0.045, elapsed);
    const departure = smoothstep(0, 1, chapter);
    group.current.visible = center || chapter < 1.08;
    if (center && chapter > 0 && !reducedMotion) {
      // getPoint writes into one reused vector; the mesh never changes identity.
      (mobile ? mobileCurve : curve).getPoint(Math.min(1, chapter / 5), target);
      if (tablet) target.x *= 0.55;
      group.current.position.copy(target);
      const settle = smoothstep(4.25, 5, chapter);
      const spin = Math.sin(chapter * Math.PI * 0.8) * 0.38 * (1 - settle);
      group.current.rotation.set(
        THREE.MathUtils.lerp(rotation[0] + spin, Math.PI / 2, settle),
        THREE.MathUtils.lerp(
          rotation[1],
          Math.sin(chapter * Math.PI * 0.7) * 0.65 * (1 - settle),
          departure,
        ),
        THREE.MathUtils.lerp(
          rotation[2],
          Math.sin(chapter * Math.PI * 1.1) * 0.22 * (1 - settle),
          departure,
        ),
      );
      group.current.quaternion.multiply(
        roll.setFromAxisAngle(faceNormal, coinRollAtChapter(chapter)),
      );
      group.current.scale.setScalar(
        THREE.MathUtils.lerp(scale, mobile ? 0.73 : tablet ? 0.8 : 1.12, departure),
      );
    } else if (center && reducedMotion && chapter >= 0.5) {
      const staticChapter = Math.round(chapter);
      (mobile ? mobileCurve : curve).getPoint(Math.min(1, staticChapter / 5), target);
      if (tablet) target.x *= 0.55;
      group.current.position.copy(target);
      group.current.rotation.set(Math.PI / 2, 0, -0.04);
      group.current.scale.setScalar(mobile ? 0.73 : tablet ? 0.8 : 1.12);
    } else {
      const [x, y, z] = coin.position;
      const startY = center ? y + 2.2 : -4.7 - index * 0.1;
      group.current.position.set(
        THREE.MathUtils.lerp(center ? 0 : x * 0.72, x, assembly),
        THREE.MathUtils.lerp(startY, y - 0.3, assembly) - (center ? 0 : departure * 5),
        THREE.MathUtils.lerp(center ? 2.1 : z - 3.6, z, assembly),
      );
      group.current.rotation.set(
        rotation[0],
        rotation[1] + (center ? (1 - assembly) * 0.75 : 0),
        rotation[2] + (center ? (1 - assembly) * -0.25 : 0),
      );
      group.current.scale.setScalar(
        scale * THREE.MathUtils.lerp(center ? 0.92 : 0.28, 1, assembly),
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
    return () => page?.removeEventListener("journeychange", update);
  }, [invalidate, root]);

  useFrame(({ scene, gl }) => {
    const view = camera as THREE.PerspectiveCamera;
    const { chapter, height, width, heroTop, heroHeight, scrollY, mobile } = layout.current;
    const blend = reducedMotion ? (chapter < 0.5 ? 0 : 1) : smoothstep(0, 1, chapter);
    // Reproduce the original hero's small viewport projection in a full-screen Canvas.
    // At chapter 0 this is the same FOV, aspect, center and physical coin coordinates.
    const heroFov =
      2 *
      Math.atan((Math.tan(THREE.MathUtils.degToRad(34 / 2)) * height) / Math.max(1, heroHeight));
    view.fov = THREE.MathUtils.lerp(THREE.MathUtils.radToDeg(heroFov), 38, blend);
    view.aspect = width / height;
    view.position.set(0, 0.1 * (1 - blend), 12.5);
    view.rotation.set(0, 0, 0);
    view.updateProjectionMatrix();
    const originalCenter = heroTop - scrollY + heroHeight / 2;
    view.projectionMatrix.elements[9] = ((originalCenter / height) * 2 - 1) * (1 - blend);
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();

    const protagonist = scene.getObjectByName("fintellec-protagonist");
    if (protagonist && !reducedMotion) {
      view.position.x = protagonist.position.x * 0.025 * blend;
      view.position.y += Math.sin(chapter * Math.PI * 0.4) * 0.035 * blend;
    }
    if (protagonist && shadow.current) {
      shadowPoint.copy(protagonist.position);
      shadow.current.position.set(shadowPoint.x + 0.13, shadowPoint.y - 1.15, shadowPoint.z - 0.75);
      shadow.current.scale.set(1.25, 0.18, 1);
      shadow.current.visible = chapter > 0.15;
    }
    if (pedestal.current) {
      const reveal = reducedMotion
        ? Math.round(chapter) === 5
          ? 1
          : 0
        : smoothstep(4.3, 5, chapter);
      pedestal.current.visible = reveal > 0;
      pedestal.current.scale.setScalar(reveal * (mobile ? 0.75 : 1));
      pedestal.current.position.set(0, mobile ? 1.73 : 0.46, 0.8);
    }
    if (sweep.current) {
      if (sweepStart.current === null) sweepStart.current = performance.now();
      const openingTime = (performance.now() - sweepStart.current) / 1000;
      const phase =
        chapter === 0 ? Math.min(1, Math.max(0, (openingTime - 0.8) / 1.4)) : chapter / 5;
      sweep.current.position.x = THREE.MathUtils.lerp(-6, 6, phase);
      sweep.current.intensity = reducedMotion ? 12 : 22 + Math.sin(phase * Math.PI) * 14;
    }
    // Run after the coin transforms, so camera and contact shadow use this exact frame.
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
        <meshPhysicalMaterial color="#8fe3ce" metalness={0.88} roughness={0.28} />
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

function OpeningReady({ finish, ready }: { finish: () => void; ready: () => void }) {
  const start = useRef<number | null>(null);
  const finished = useRef(false);
  useEffect(ready, [ready]);
  useFrame(() => {
    if (start.current === null) start.current = performance.now();
    if (!finished.current && performance.now() - start.current > 2450) {
      finished.current = true;
      finish();
    }
  });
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
  const [opening, setOpening] = useState(playIntro && !reducedMotion);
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
      aria-label="The original Fintellec center coin rolls out of its arch, travels through student life as you scroll, and settles at the final chapter."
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
          camera={{ position: [0, 0.1, 12.5], fov: 34 }}
          frameloop={!active ? "never" : opening ? "always" : "demand"}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
          fallback={<div className="journey-fallback">Follow the Fintellec story below.</div>}
        >
          <ambientLight intensity={0.56} color="#defff7" />
          <directionalLight position={[-6.5, 8, 8]} intensity={4.6} color="#f5fffc" />
          <spotLight
            position={[6, 7, 6]}
            intensity={125}
            angle={0.38}
            penumbra={0.82}
            color="#ffffff"
          />
          <pointLight position={[-5, -1.5, 4]} intensity={25} color="#39bfa9" />
          <pointLight position={[5, -2, 3]} intensity={20} color="#116f68" />
          <Suspense fallback={null}>
            <OpeningReady finish={() => setOpening(false)} ready={markReady} />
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
            <Environment files="/environments/studio_small_03_1k.hdr" environmentIntensity={0.72} />
          </Suspense>
          <SceneRig layout={layout} root={root} reducedMotion={reducedMotion} />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
