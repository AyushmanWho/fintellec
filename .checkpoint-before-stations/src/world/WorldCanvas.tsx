import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useMotionPreferences } from "../motion/CinematicMotion";

function CameraJourney({ reducedMotion, focusX }: { reducedMotion: boolean; focusX?: number }) {
  const target = useRef(new THREE.Vector3());
  const worldElement = useRef<HTMLElement | null>(null);
  const background = useRef(new THREE.Color("#f7f7f5"));
  const colorA = useRef(new THREE.Color());
  const colorB = useRef(new THREE.Color());

  useFrame(({ camera }, delta) => {
    const world =
      worldElement.current ??
      (worldElement.current = document.querySelector<HTMLElement>(".living-world"));
    if (!world && focusX === undefined) return;
    let progress = 0;
    if (world && focusX === undefined) {
      const sections = Array.from(world.querySelectorAll<HTMLElement>(".world-scene-section"));
      const worldTop = world.getBoundingClientRect().top + window.scrollY;
      const position = window.scrollY - worldTop + window.innerHeight * 0.5;
      const centers = sections.map((section) => section.offsetTop + section.offsetHeight * 0.5);
      let scenePosition = 0;
      for (let index = 0; index < centers.length - 1; index += 1) {
        if (position < centers[index + 1]) {
          scenePosition =
            index +
            THREE.MathUtils.clamp(
              (position - centers[index]) / Math.max(1, centers[index + 1] - centers[index]),
              0,
              1,
            );
          break;
        }
        scenePosition = index + 1;
      }
      progress = THREE.MathUtils.clamp(scenePosition / Math.max(1, centers.length - 1), 0, 1);
    }
    const x = focusX ?? progress * 42;

    const y = focusX === undefined ? 1.3 + Math.sin(progress * Math.PI) * 0.7 : 1.3;
    camera.position.x = reducedMotion ? x : THREE.MathUtils.damp(camera.position.x, x, 4.2, delta);
    camera.position.y = reducedMotion ? y : THREE.MathUtils.damp(camera.position.y, y, 4.2, delta);
    target.current.set(x, 0, 0);
    camera.lookAt(target.current);

    if (world && focusX === undefined) {
      const stops = ["#f7f7f5", "#eef9f5", "#f4f7f4", "#102e2b"];
      const scaled = progress * 3;
      const segment = Math.min(2, Math.floor(scaled));
      const local = scaled - segment;
      colorA.current.set(stops[segment]);
      colorB.current.set(stops[segment + 1]);
      background.current.lerpColors(colorA.current, colorB.current, local);
      world.style.backgroundColor = `#${background.current.getHexString()}`;
    }
  });

  return null;
}

export function WorldCanvas({ children, focusX }: { children: React.ReactNode; focusX?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const { reducedMotion } = useMotionPreferences();
  const maxDpr = window.innerWidth < 700 ? 1.15 : 1.5;

  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: "180px 0px",
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="world-canvas" ref={container} aria-label="Interactive financial world">
      <Canvas
        dpr={[1, maxDpr]}
        camera={{ position: [focusX ?? 0, 1.3, 10], fov: 38 }}
        frameloop={visible ? "always" : "never"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        fallback={<div className="world-canvas-fallback" aria-hidden="true" />}
        shadows
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.7} color="#eafff8" />
          <directionalLight position={[-5, 8, 7]} intensity={4.2} color="#ffffff" castShadow />
          <pointLight position={[6, 2, 5]} intensity={28} color="#39bfa9" />
          {children}
          <Environment files="/environments/studio_small_03_1k.hdr" environmentIntensity={0.68} />
          <CameraJourney reducedMotion={reducedMotion} focusX={focusX} />
        </Suspense>
      </Canvas>
    </div>
  );
}
