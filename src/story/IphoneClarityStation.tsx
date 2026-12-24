import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CHAPTER4_PHONE_9_16_SPECS, stationMetrics } from "./journey";
import type { JourneyLayout } from "./useHomepageJourney";

const VIDEO_SRC = "/assets/aistudio/gemini_generated_video_12fa0b4f_da623e45.mp4";

function createRoundedBoxGeometry(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevel = 0.022,
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Builds a rounded-rectangle display geometry with normalized 0..1 UVs so the
 * 9:16 video (720x1280) maps edge-to-edge upright without stretching or cropping.
 */
function createRoundedScreenGeometry(
  width: number,
  height: number,
  radius: number,
): THREE.ShapeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 24);
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvAttr.setXY(i, (x + hw) / width, (y + hh) / height);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

function createScreenFallbackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 640);
    bg.addColorStop(0, "#eef5f2");
    bg.addColorStop(1, "#ffffff");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = "#10211d";
    ctx.fillRect(22, 64, 316, 128);
    ctx.fillStyle = "#38bca6";
    ctx.fillRect(22, 64, 316, 6);

    ctx.fillStyle = "#82dac5";
    ctx.font = "600 16px system-ui, -apple-system, sans-serif";
    ctx.fillText("Smart Cash Vault", 42, 102);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px system-ui, -apple-system, sans-serif";
    ctx.fillText("₹6,34,950.00", 42, 152);

    ctx.fillStyle = "#16211e";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.fillText("Fintellec · Monthly Clarity", 24, 240);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Chapter 4 (#why-fintellec): Standalone sculpted 3D Space-Black Titanium iPhone
 * playing the looping Fintellec mobile app screen recording cleanly at 9:16.
 * The Hero Rupee Coin passes cleanly behind the solid phone chassis along -Z
 * so it visibly enters above the top edge, glides unobstructed behind the phone,
 * and emerges cleanly below the bottom bezel without intersecting glass or screen.
 */
export function IphoneClarityStation({
  layout,
}: {
  layout: MutableRefObject<JourneyLayout>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const phoneGroupRef = useRef<THREE.Group>(null);
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const screenGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const backGlowRef = useRef<THREE.PointLight>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoTextureReadyRef = useRef(false);

  // Strict 9:16 smartphone chassis, bezel, and display matching the 720x1280 9:16 video
  const { screen, bezel, frame, sideRailX } = CHAPTER4_PHONE_9_16_SPECS;
  const silverFrameGeo = useMemo(
    () =>
      createRoundedBoxGeometry(
        frame.innerWidth,
        frame.innerHeight,
        frame.radius,
        frame.depth,
        frame.bevel,
      ),
    [frame.bevel, frame.depth, frame.innerHeight, frame.innerWidth, frame.radius],
  );
  const blackBezelGeo = useMemo(
    () =>
      createRoundedBoxGeometry(
        bezel.innerWidth,
        bezel.innerHeight,
        bezel.radius,
        bezel.depth,
        bezel.bevel,
      ),
    [bezel.bevel, bezel.depth, bezel.innerHeight, bezel.innerWidth, bezel.radius],
  );
  const screenGeo = useMemo(
    () => createRoundedScreenGeometry(screen.width, screen.height, screen.radius),
    [screen.height, screen.radius, screen.width],
  );
  const dynamicIslandGeo = useMemo(() => createRoundedScreenGeometry(0.18, 0.028, 0.014), []);
  const homeBarGeo = useMemo(() => createRoundedScreenGeometry(0.36, 0.012, 0.006), []);
  const sideBtnGeo = useMemo(() => createRoundedBoxGeometry(0.012, 0.13, 0.005, 0.018, 0.003), []);
  const powerBtnGeo = useMemo(() => createRoundedBoxGeometry(0.012, 0.19, 0.005, 0.018, 0.003), []);
  const fallbackTex = useMemo(() => createScreenFallbackTexture(), []);

  const videoTextureRef = useRef<THREE.VideoTexture | null>(null);

  useEffect(() => {
    const video = document.createElement("video");
    video.src = VIDEO_SRC;
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("autoplay", "");
    video.style.display = "none";
    videoRef.current = video;

    const vTex = new THREE.VideoTexture(video);
    vTex.colorSpace = THREE.SRGBColorSpace;
    vTex.minFilter = THREE.LinearFilter;
    vTex.magFilter = THREE.LinearFilter;
    vTex.generateMipmaps = false;
    videoTextureRef.current = vTex;

    const activateVideoTexture = () => {
      if (video.readyState >= 2 && !videoTextureReadyRef.current) {
        videoTextureReadyRef.current = true;
        if (screenMatRef.current) {
          screenMatRef.current.map = vTex;
          screenMatRef.current.needsUpdate = true;
        }
        vTex.needsUpdate = true;
        invalidate();
      }
    };

    const tryPlay = () => {
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {
          // Will retry on interaction/scroll if browser blocked initial muted play
        });
      }
    };

    video.addEventListener("loadeddata", activateVideoTexture);
    video.addEventListener("canplay", () => {
      activateVideoTexture();
      tryPlay();
    });
    video.addEventListener("playing", activateVideoTexture);

    let rvfcId = 0;
    const hasRvfc =
      typeof (video as HTMLVideoElement & { requestVideoFrameCallback?: unknown })
        .requestVideoFrameCallback === "function";

    const scheduleFrameInvalidation = () => {
      const ch = layout.current.chapter;
      if (ch >= 3.05 && ch <= 4.95 && video.readyState >= 2) {
        vTex.needsUpdate = true;
        invalidate();
      }
      if (hasRvfc) {
        rvfcId = (
          video as HTMLVideoElement & {
            requestVideoFrameCallback: (cb: () => void) => number;
          }
        ).requestVideoFrameCallback(scheduleFrameInvalidation);
      }
    };

    let timerId = 0;
    if (hasRvfc) {
      rvfcId = (
        video as HTMLVideoElement & {
          requestVideoFrameCallback: (cb: () => void) => number;
        }
      ).requestVideoFrameCallback(scheduleFrameInvalidation);
    } else {
      timerId = window.setInterval(() => {
        const ch = layout.current.chapter;
        if (ch >= 3.05 && ch <= 4.95 && video.readyState >= 2 && !video.paused) {
          vTex.needsUpdate = true;
          invalidate();
        }
      }, 42);
    }

    const onUserInteract = () => {
      if (video.paused) tryPlay();
    };
    window.addEventListener("scroll", onUserInteract, { passive: true });
    window.addEventListener("pointerdown", onUserInteract, { passive: true });

    tryPlay();

    return () => {
      if (timerId) window.clearInterval(timerId);
      if (hasRvfc && rvfcId) {
        (
          video as HTMLVideoElement & {
            cancelVideoFrameCallback?: (id: number) => void;
          }
        ).cancelVideoFrameCallback?.(rvfcId);
      }
      window.removeEventListener("scroll", onUserInteract);
      window.removeEventListener("pointerdown", onUserInteract);
      video.pause();
      video.removeAttribute("src");
      video.load();
      vTex.dispose();
      videoTextureRef.current = null;
      videoRef.current = null;
      videoTextureReadyRef.current = false;
    };
  }, [invalidate, layout]);

  useEffect(() => {
    return () => {
      silverFrameGeo.dispose();
      blackBezelGeo.dispose();
      screenGeo.dispose();
      dynamicIslandGeo.dispose();
      homeBarGeo.dispose();
      sideBtnGeo.dispose();
      powerBtnGeo.dispose();
      fallbackTex.dispose();
    };
  }, [blackBezelGeo, dynamicIslandGeo, fallbackTex, homeBarGeo, powerBtnGeo, screenGeo, sideBtnGeo, silverFrameGeo]);

  useFrame(() => {
    const { chapter } = layout.current;
    const { entryGate, chamberPulse, exitGate } = stationMetrics(chapter, 4);
    const activeGlow = entryGate + chamberPulse * 1.4 + exitGate * 0.7;

    const video = videoRef.current;
    if (video && chapter >= 2.85 && chapter <= 4.95) {
      if (video.paused && video.readyState >= 2) {
        video.play().catch(() => {});
      }
      if (video.readyState >= 2 && videoTextureRef.current) {
        if (!videoTextureReadyRef.current && screenMatRef.current) {
          videoTextureReadyRef.current = true;
          screenMatRef.current.map = videoTextureRef.current;
          screenMatRef.current.needsUpdate = true;
        }
        videoTextureRef.current.needsUpdate = true;
      }
    }

    if (backGlowRef.current) {
      backGlowRef.current.intensity = 0.65 + activeGlow * 1.2;
    }
    if (screenGlowMatRef.current) {
      screenGlowMatRef.current.opacity = 0;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Soft mint rim aura behind the phone when the Hero Coin passes behind */}
      <pointLight
        ref={backGlowRef}
        position={[0, 0.08, -0.46]}
        distance={3.8}
        decay={2}
        color="#66e5cb"
        intensity={0.8}
      />

      {/* CLEAN STATIC FRONT-FACING 3D SMARTPHONE SILHOUETTE + 9:16 LOOPING VIDEO */}
      <group ref={phoneGroupRef} position={[0, 0.02, 0.16]} rotation={[0, 0, 0]}>
        {/* Razor-Thin Graphite-Titanium Outer Contour (front face z = +0.040) */}
        <mesh geometry={silverFrameGeo}>
          <meshPhysicalMaterial
            color="#6f7782"
            metalness={0.78}
            roughness={0.28}
            clearcoat={0.3}
            clearcoatRoughness={0.25}
          />
        </mesh>

        {/* Subtle Ultra-Slim Hardware Side Buttons */}
        <mesh geometry={sideBtnGeo} position={[-sideRailX, 0.44, 0]}>
          <meshStandardMaterial color="#596069" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh geometry={sideBtnGeo} position={[-sideRailX, 0.25, 0]}>
          <meshStandardMaterial color="#596069" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh geometry={powerBtnGeo} position={[sideRailX, 0.34, 0]}>
          <meshStandardMaterial color="#596069" metalness={0.75} roughness={0.3} />
        </mesh>

        {/* Ultra-Slim Matte-Black Front Screen Bezel (front face z = +0.059) */}
        <mesh geometry={blackBezelGeo} position={[0, 0, 0.046]}>
          <meshStandardMaterial color="#050608" metalness={0.05} roughness={0.36} />
        </mesh>

        {/* Full 9:16 Edge-to-Edge Video Display (+0.072, zero z-fighting, zero clipping) */}
        <mesh geometry={screenGeo} position={[0, screen.offsetY, 0.072]}>
          <meshBasicMaterial ref={screenMatRef} map={fallbackTex} toneMapped={false} />
        </mesh>

        {/* Compact Top Bezel Speaker/Sensor Pill above the video (+0.076) */}
        <mesh geometry={dynamicIslandGeo} position={[0, 1.29, 0.076]}>
          <meshBasicMaterial color="#181c22" />
        </mesh>

        {/* Hidden glow ref retained cleanly */}
        <mesh geometry={screenGeo} position={[0, screen.offsetY, 0.074]} visible={false}>
          <meshBasicMaterial ref={screenGlowMatRef} transparent opacity={0} />
        </mesh>

        {/* Clean Bottom Bezel Indicator Bar below the video (+0.076) */}
        <mesh geometry={homeBarGeo} position={[0, -1.306, 0.076]}>
          <meshBasicMaterial color="#2a2f37" />
        </mesh>
      </group>
    </group>
  );
}
