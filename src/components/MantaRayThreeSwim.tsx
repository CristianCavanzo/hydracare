"use client";

import { useEffect, useRef, useState } from "react";
import type { Mesh, Object3D } from "three";

// ─── Config ─────────────────────────────────────────────────────────────────
const ANIMATION_MS = 21_500;
const MODEL_URL = "/models/manta-ray.v1.glb";
const NUM_BUBBLES = 28;

type ThreeModule = typeof import("three");
type GLTFLoaderConstructor = typeof import("three/examples/jsm/loaders/GLTFLoader.js").GLTFLoader;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function isThreeMesh(o: Object3D): o is Mesh {
  return (o as Mesh).isMesh === true;
}

function rnd(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function damp(current: number, target: number, lambda: number, delta: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * delta));
}

function lerpAngle(current: number, target: number, lambda: number, delta: number) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * delta));
}

function easeInOutSine(t: number) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function buildLivingSwimCurve(THREE: ThreeModule, viewW: number, viewH: number) {
  const insetX = Math.max(0.8, viewW * 0.07);
  const halfW = viewW / 2;
  const yLimit = Math.max(1.25, viewH * 0.28);
  const rightToLeft = Math.random() > 0.5;

  const startX = -halfW + insetX;
  const endX = halfW - insetX;

  const points = [
    new THREE.Vector3(startX, rnd(-yLimit * 0.3, yLimit * 0.15), 0),
    new THREE.Vector3(-viewW * 0.38, rnd(-yLimit * 0.65, yLimit * 0.6), 0),
    new THREE.Vector3(-viewW * 0.18, rnd(-yLimit * 0.85, yLimit * 0.85), 0),
    new THREE.Vector3(viewW * 0.04, rnd(-yLimit * 0.5, yLimit * 0.75), 0),
    new THREE.Vector3(viewW * 0.24, rnd(-yLimit * 0.9, yLimit * 0.78), 0),
    new THREE.Vector3(viewW * 0.44, rnd(-yLimit * 0.62, yLimit * 0.55), 0),
    new THREE.Vector3(endX, rnd(-yLimit * 0.25, yLimit * 0.18), 0),
  ];

  if (rightToLeft) points.reverse();

  return new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5);
}

// ─── Component ───────────────────────────────────────────────────────────────
export function MantaRayThreeSwim({ runId }: { runId: number }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!runId) return;
    setActive(runId);
  }, [runId]);

  useEffect(() => {
    if (!active || !mountRef.current) return;

    let frameId = 0;
    let cancelled = false;
    let dispose: (() => void) | null = null;

    async function run() {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setActive(0);
        return;
      }

      if (!mountRef.current) return;

      try {
        const THREE: ThreeModule = await import("three");
        const { GLTFLoader }: { GLTFLoader: GLTFLoaderConstructor } = await import(
          "three/examples/jsm/loaders/GLTFLoader.js"
        );

        if (cancelled || !mountRef.current) return;

        const host = mountRef.current;
        const W = window.innerWidth;
        const H = window.innerHeight;
        const viewH = 7;
        const viewW = viewH * (W / Math.max(H, 1));

        // Scene / camera / renderer
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-viewW / 2, viewW / 2, viewH / 2, -viewH / 2, 0.1, 60);
        camera.position.set(0, 0, 10);
        camera.lookAt(0, 0, 0);

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(W, H);
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = "manta-three-canvas";
        host.replaceChildren(renderer.domElement);

        // Lighting
        scene.add(new THREE.AmbientLight(0xffffff, 2.4));
        const key = new THREE.DirectionalLight(0xffffff, 3.2);
        key.position.set(2.5, 4, 5);
        const rim = new THREE.DirectionalLight(0x91e9ff, 1.6);
        rim.position.set(-3, -2, 4);
        const fill = new THREE.DirectionalLight(0xf5a623, 0.7);
        fill.position.set(0, -3, 3);
        scene.add(key, rim, fill);

        // Load manta. The animation clock starts AFTER this finishes, so a slow GLB
        // download on Vercel cannot consume the whole reward animation.
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(MODEL_URL);
        if (cancelled) return;

        const mantaRoot = new THREE.Group();
        const bodyRig = new THREE.Group();
        const model = gltf.scene;

        model.traverse((child) => {
          if (!isThreeMesh(child)) return;
          child.frustumCulled = false;
          child.castShadow = false;
          child.receiveShadow = false;
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        model.position.sub(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        model.scale.setScalar((Math.min(viewW, viewH) * 0.38) / maxDim);
        model.rotation.x = Math.PI / 2;

        bodyRig.add(model);
        mantaRoot.add(bodyRig);
        scene.add(mantaRoot);

        // ── Bubble particles ─────────────────────────────────────────────
        type BubbleData = {
          mesh: import("three").Mesh;
          delay: number;
          riseSpeed: number;
          driftX: number;
          wobbleAmp: number;
          wobbleFreq: number;
          startY: number;
          startX: number;
          opacityBase: number;
        };

        const bubbleGroup = new THREE.Group();
        scene.add(bubbleGroup);
        const bubbles: BubbleData[] = [];

        for (let i = 0; i < NUM_BUBBLES; i++) {
          const radius = rnd(0.02, 0.13);
          const geo = new THREE.RingGeometry(radius * 0.65, radius, 20);
          const opacityBase = rnd(0.28, 0.7);
          const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(rnd(0.5, 0.85), rnd(0.82, 1.0), rnd(0.88, 1.0)),
            transparent: true,
            opacity: opacityBase,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(geo, mat);
          const startX = rnd(-viewW / 2, viewW / 2);
          const startY = rnd(-viewH / 2 - 2.5, -viewH / 2 + 0.8);
          mesh.position.set(startX, startY, rnd(-0.4, 0.4));
          mesh.rotation.set(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(0, Math.PI * 2));
          bubbleGroup.add(mesh);
          bubbles.push({
            mesh,
            delay: rnd(0, 6.5),
            riseSpeed: rnd(0.25, 0.9),
            driftX: rnd(-0.08, 0.08),
            wobbleAmp: rnd(0.04, 0.2),
            wobbleFreq: rnd(1.2, 4.2),
            startY,
            startX,
            opacityBase,
          });
        }

        // ── Natural path ─────────────────────────────────────────────────
        const curve = buildLivingSwimCurve(THREE, viewW, viewH);
        const pos = new THREE.Vector3();
        const leadPos = new THREE.Vector3();
        const tangent = new THREE.Vector3();
        const side = new THREE.Vector3();
        const livePos = new THREE.Vector3();

        curve.getPointAt(0, pos);
        curve.getPointAt(0.02, leadPos);
        tangent.copy(leadPos).sub(pos).normalize();

        let smoothAngle = Math.atan2(tangent.y, tangent.x) + Math.PI / 2;
        let smoothRoll = 0;
        let smoothPitch = 0;
        let smoothBodyYaw = 0;
        let smoothBodyLift = 0;
        let smoothScaleX = 1;
        let smoothScaleY = 1;
        let previousNow = performance.now();
        const t0 = performance.now();

        function frame(now: number) {
          if (cancelled) return;

          const delta = Math.min((now - previousNow) / 1000, 0.05);
          previousNow = now;

          const elapsed = now - t0;
          const rawT = Math.min(elapsed / ANIMATION_MS, 1);
          const pathEnvelope = Math.sin(Math.PI * rawT);
          const baseT = easeInOutSine(rawT);
          const driftT = Math.sin(elapsed / 1600) * 0.007 * pathEnvelope;
          const curveT = THREE.MathUtils.clamp(baseT + driftT, 0, 1);
          const elapsedSec = elapsed / 1000;

          curve.getPointAt(curveT, pos);
          curve.getPointAt(Math.min(curveT + 0.02, 1), leadPos);
          tangent.copy(leadPos).sub(pos).normalize();
          side.set(-tangent.y, tangent.x, 0).normalize();

          const swim = Math.sin(elapsedSec * 2.35);
          const secondarySwim = Math.sin(elapsedSec * 4.6 + 0.75);
          const glide = Math.sin(elapsedSec * 0.72 + 0.3);
          const lateralDrift = (glide * 0.22 + Math.sin(elapsedSec * 1.55 + 0.8) * 0.07) * pathEnvelope;
          const verticalBob = Math.sin(elapsedSec * 1.18) * 0.12 + Math.sin(elapsedSec * 2.55 + 0.5) * 0.035;

          livePos.copy(pos).addScaledVector(side, lateralDrift);
          livePos.y += verticalBob;

          const targetAngle = Math.atan2(tangent.y, tangent.x) + Math.PI / 2;
          const targetRoll = THREE.MathUtils.clamp(-tangent.y * 0.24 + glide * 0.07, -0.28, 0.28);
          const targetPitch = swim * 0.06 + secondarySwim * 0.018;
          const targetBodyYaw = glide * 0.1 + secondarySwim * 0.035;
          const targetBodyLift = swim * 0.06;
          const targetScaleX = 1 + swim * 0.024 + secondarySwim * 0.008;
          const targetScaleY = 1 - swim * 0.014 + Math.cos(elapsedSec * 2.35 + 0.4) * 0.006;

          smoothAngle = lerpAngle(smoothAngle, targetAngle, 4.2, delta);
          smoothRoll = damp(smoothRoll, targetRoll, 3.2, delta);
          smoothPitch = damp(smoothPitch, targetPitch, 3.8, delta);
          smoothBodyYaw = damp(smoothBodyYaw, targetBodyYaw, 4.5, delta);
          smoothBodyLift = damp(smoothBodyLift, targetBodyLift, 4.4, delta);
          smoothScaleX = damp(smoothScaleX, targetScaleX, 5.2, delta);
          smoothScaleY = damp(smoothScaleY, targetScaleY, 5.2, delta);

          mantaRoot.position.set(livePos.x, livePos.y, 0);
          mantaRoot.rotation.z = smoothAngle;
          mantaRoot.rotation.y = smoothRoll;
          mantaRoot.rotation.x = smoothPitch;

          bodyRig.rotation.y = smoothBodyYaw;
          bodyRig.rotation.x = smoothBodyLift;
          bodyRig.position.y = Math.sin(elapsedSec * 2.35 + 1.1) * 0.04;
          bodyRig.scale.set(smoothScaleX, smoothScaleY, 1);

          // Bubble physics
          for (const bubble of bubbles) {
            const age = elapsedSec - bubble.delay;
            if (age < 0) {
              bubble.mesh.visible = false;
              continue;
            }

            bubble.mesh.visible = true;
            const wobbleX = Math.sin(age * bubble.wobbleFreq) * bubble.wobbleAmp;
            bubble.mesh.position.x = bubble.startX + bubble.driftX * age + wobbleX;
            bubble.mesh.position.y = bubble.startY + age * bubble.riseSpeed;
            bubble.mesh.rotation.z += 0.012;

            const pct = (bubble.mesh.position.y - bubble.startY) / (viewH + 2.5);
            const mat = bubble.mesh.material as import("three").MeshBasicMaterial;
            mat.opacity = Math.max(0, bubble.opacityBase * (1 - Math.pow(Math.min(pct, 1), 1.5)));
          }

          renderer.render(scene, camera);

          if (rawT < 1) {
            frameId = window.requestAnimationFrame(frame);
          } else {
            window.setTimeout(() => {
              if (!cancelled) setActive(0);
            }, 250);
          }
        }

        frameId = window.requestAnimationFrame(frame);

        dispose = () => {
          window.cancelAnimationFrame(frameId);
          scene.traverse((obj) => {
            if (!isThreeMesh(obj)) return;
            obj.geometry?.dispose?.();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose?.());
            else mat?.dispose?.();
          });
          renderer.dispose();
          host.replaceChildren();
        };
      } catch (error) {
        console.error("Manta ray animation failed", error);
        if (!cancelled) setActive(0);
      }
    }

    void run();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      dispose?.();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="manta-three-layer" aria-hidden="true" key={active}>
      <span className="manta-three-glow glow-a" />
      <span className="manta-three-glow glow-b" />
      <span className="manta-three-glow glow-c" />
      <span className="manta-three-glow glow-d" />

      <span className="manta-three-bubble bubble-a" />
      <span className="manta-three-bubble bubble-b" />
      <span className="manta-three-bubble bubble-c" />
      <span className="manta-three-bubble bubble-d" />
      <span className="manta-three-bubble bubble-e" />
      <span className="manta-three-bubble bubble-f" />
      <span className="manta-three-bubble bubble-g" />
      <span className="manta-three-bubble bubble-h" />
      <span className="manta-three-bubble bubble-i" />
      <span className="manta-three-bubble bubble-j" />
      <span className="manta-three-bubble bubble-k" />
      <span className="manta-three-bubble bubble-l" />

      <div className="manta-three-host" ref={mountRef} />
    </div>
  );
}
