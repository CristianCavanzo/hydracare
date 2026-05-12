"use client";

import { useEffect, useRef, useState } from "react";
import type { BufferGeometry, CatmullRomCurve3, Group, Material, Mesh, Object3D, Vector3 } from "three";

const ANIMATION_MS = 18_500;
const MODEL_URL = "/models/manta-ray.v1.glb";
const NUM_BUBBLES = 44;

type ThreeModule = typeof import("three");
type GLTFLoaderConstructor = typeof import("three/examples/jsm/loaders/GLTFLoader.js").GLTFLoader;
type MantaBehavior = "glide" | "spiral" | "dive" | "celebrate";

type MantaRig = {
  root: Group;
  body: Group;
  curve: CatmullRomCurve3;
  behavior: MantaBehavior;
  delay: number;
  duration: number;
  phase: number;
  smoothAngle: number;
  smoothRoll: number;
  smoothPitch: number;
  smoothBodyYaw: number;
  smoothBodyLift: number;
  smoothScaleX: number;
  smoothScaleY: number;
};

type BubbleData = {
  mesh: Mesh;
  delay: number;
  riseSpeed: number;
  driftX: number;
  wobbleAmp: number;
  wobbleFreq: number;
  startY: number;
  startX: number;
  opacityBase: number;
};

function isThreeMesh(o: Object3D): o is Mesh {
  return (o as Mesh).isMesh === true;
}

function rnd(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function choose<T>(items: T[]) {
  return items[Math.floor(Math.random() * items.length)];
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

function buildCurve(THREE: ThreeModule, viewW: number, viewH: number, lane: number, rightToLeft: boolean, behavior: MantaBehavior) {
  const halfW = viewW / 2;
  const startX = rightToLeft ? halfW + 1.1 : -halfW - 1.1;
  const endX = rightToLeft ? -halfW - 1.1 : halfW + 1.1;
  const yBase = lane * viewH * 0.34;
  const yLimit = Math.max(1.1, viewH * 0.34);
  const diveBias = behavior === "dive" ? -viewH * 0.18 : 0;

  const xAt = (t: number) => startX + (endX - startX) * t;
  const points = [
    new THREE.Vector3(xAt(0), yBase + rnd(-0.22, 0.22), 0),
    new THREE.Vector3(xAt(0.16), yBase + rnd(-yLimit * 0.72, yLimit * 0.58), 0),
    new THREE.Vector3(xAt(0.32), yBase + diveBias + rnd(-yLimit * 0.85, yLimit * 0.85), 0),
    new THREE.Vector3(xAt(0.52), yBase + rnd(-yLimit * 0.55, yLimit * 0.78), 0),
    new THREE.Vector3(xAt(0.72), yBase + diveBias + rnd(-yLimit * 0.9, yLimit * 0.58), 0),
    new THREE.Vector3(xAt(0.88), yBase + rnd(-yLimit * 0.52, yLimit * 0.42), 0),
    new THREE.Vector3(xAt(1), yBase + rnd(-0.18, 0.18), 0),
  ];

  return new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.48);
}

function prepareModel(THREE: ThreeModule, model: Object3D, viewW: number, viewH: number) {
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
  model.rotation.x = Math.PI / 2;

  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  return (Math.min(viewW, viewH) * 0.38) / maxDim;
}

function makeMantaRig(
  THREE: ThreeModule,
  sourceModel: Object3D,
  scene: import("three").Scene,
  baseScale: number,
  viewW: number,
  viewH: number,
  index: number,
  behavior: MantaBehavior,
) {
  const lanes = [0, -0.58, 0.48, -0.12];
  const scaleByIndex = [1, rnd(0.54, 0.68), rnd(0.44, 0.6), rnd(0.36, 0.5)];
  const rightToLeft = index === 0 ? Math.random() > 0.5 : Math.random() > 0.35;
  const root = new THREE.Group();
  const body = new THREE.Group();
  const clone = sourceModel.clone(true);

  clone.traverse((child) => {
    if (isThreeMesh(child)) child.frustumCulled = false;
  });

  clone.scale.setScalar(baseScale * (scaleByIndex[index] ?? rnd(0.38, 0.58)));
  body.add(clone);
  root.add(body);
  root.visible = index === 0;
  scene.add(root);

  const curve = buildCurve(THREE, viewW, viewH, lanes[index] ?? rnd(-0.55, 0.55), rightToLeft, behavior);
  const first = curve.getPointAt(0);
  const next = curve.getPointAt(0.02);
  const tangent = next.clone().sub(first).normalize();

  return {
    root,
    body,
    curve,
    behavior,
    delay: index === 0 ? 0 : rnd(900, 3_500),
    duration: index === 0 ? ANIMATION_MS - 1_500 : rnd(10_500, 15_500),
    phase: rnd(0, Math.PI * 2),
    smoothAngle: Math.atan2(tangent.y, tangent.x) + Math.PI / 2,
    smoothRoll: 0,
    smoothPitch: 0,
    smoothBodyYaw: 0,
    smoothBodyLift: 0,
    smoothScaleX: 1,
    smoothScaleY: 1,
  } satisfies MantaRig;
}

function updateMantaRig(
  THREE: ThreeModule,
  rig: MantaRig,
  elapsed: number,
  delta: number,
  scratch: { pos: Vector3; lead: Vector3; tangent: Vector3; side: Vector3; live: Vector3 },
) {
  const localElapsed = elapsed - rig.delay;
  if (localElapsed < 0 || localElapsed > rig.duration + 900) {
    rig.root.visible = false;
    return;
  }

  rig.root.visible = true;

  const rawT = THREE.MathUtils.clamp(localElapsed / rig.duration, 0, 1);
  const pathEnvelope = Math.sin(Math.PI * rawT);
  const baseT = easeInOutSine(rawT);
  const elapsedSec = elapsed / 1000;
  const driftT = Math.sin(elapsedSec * 0.7 + rig.phase) * 0.008 * pathEnvelope;
  const curveT = THREE.MathUtils.clamp(baseT + driftT, 0, 1);

  rig.curve.getPointAt(curveT, scratch.pos);
  rig.curve.getPointAt(Math.min(curveT + 0.02, 1), scratch.lead);
  scratch.tangent.copy(scratch.lead).sub(scratch.pos).normalize();
  scratch.side.set(-scratch.tangent.y, scratch.tangent.x, 0).normalize();

  const swim = Math.sin(elapsedSec * 2.35 + rig.phase);
  const secondarySwim = Math.sin(elapsedSec * 4.6 + rig.phase * 0.6);
  const glide = Math.sin(elapsedSec * 0.72 + rig.phase);
  let lateralDrift = (glide * 0.18 + Math.sin(elapsedSec * 1.55 + rig.phase) * 0.06) * pathEnvelope;
  let verticalBob = Math.sin(elapsedSec * 1.18 + rig.phase) * 0.11 + Math.sin(elapsedSec * 2.55 + 0.5) * 0.035;
  let actionRoll = 0;
  let actionPitch = 0;
  let actionYaw = 0;

  if (rig.behavior === "spiral") {
    const spin = rawT * Math.PI * 3.2;
    lateralDrift += Math.cos(spin) * 0.22 * pathEnvelope;
    verticalBob += Math.sin(spin) * 0.48 * pathEnvelope;
    actionRoll += Math.sin(spin) * 0.55 * pathEnvelope;
    actionYaw += Math.cos(spin) * 0.18 * pathEnvelope;
  }

  if (rig.behavior === "dive") {
    verticalBob -= Math.sin(Math.PI * rawT) * 0.82;
    actionPitch -= Math.sin(Math.PI * rawT) * 0.18;
    actionRoll += Math.sin(rawT * Math.PI * 2) * 0.18 * pathEnvelope;
  }

  if (rig.behavior === "celebrate") {
    verticalBob += Math.sin(elapsedSec * 5.2 + rig.phase) * 0.12 * pathEnvelope;
    actionRoll += Math.sin(elapsedSec * 3.4 + rig.phase) * 0.28 * pathEnvelope;
    actionYaw += Math.sin(elapsedSec * 4.2 + rig.phase) * 0.14 * pathEnvelope;
  }

  scratch.live.copy(scratch.pos).addScaledVector(scratch.side, lateralDrift);
  scratch.live.y += verticalBob;

  const targetAngle = Math.atan2(scratch.tangent.y, scratch.tangent.x) + Math.PI / 2;
  const targetRoll = THREE.MathUtils.clamp(-scratch.tangent.y * 0.22 + glide * 0.07 + actionRoll, -0.75, 0.75);
  const targetPitch = swim * 0.06 + secondarySwim * 0.018 + actionPitch;
  const targetBodyYaw = glide * 0.1 + secondarySwim * 0.035 + actionYaw;
  const targetBodyLift = swim * 0.06;
  const targetScaleX = 1 + swim * 0.024 + secondarySwim * 0.008;
  const targetScaleY = 1 - swim * 0.014 + Math.cos(elapsedSec * 2.35 + rig.phase) * 0.006;

  rig.smoothAngle = lerpAngle(rig.smoothAngle, targetAngle, 4.2, delta);
  rig.smoothRoll = damp(rig.smoothRoll, targetRoll, 3.2, delta);
  rig.smoothPitch = damp(rig.smoothPitch, targetPitch, 3.8, delta);
  rig.smoothBodyYaw = damp(rig.smoothBodyYaw, targetBodyYaw, 4.5, delta);
  rig.smoothBodyLift = damp(rig.smoothBodyLift, targetBodyLift, 4.4, delta);
  rig.smoothScaleX = damp(rig.smoothScaleX, targetScaleX, 5.2, delta);
  rig.smoothScaleY = damp(rig.smoothScaleY, targetScaleY, 5.2, delta);

  rig.root.position.set(scratch.live.x, scratch.live.y, 0);
  rig.root.rotation.z = rig.smoothAngle;
  rig.root.rotation.y = rig.smoothRoll;
  rig.root.rotation.x = rig.smoothPitch;

  rig.body.rotation.y = rig.smoothBodyYaw;
  rig.body.rotation.x = rig.smoothBodyLift;
  rig.body.position.y = Math.sin(elapsedSec * 2.35 + rig.phase + 1.1) * 0.04;
  rig.body.scale.set(rig.smoothScaleX, rig.smoothScaleY, 1);
}

export function MantaRayThreeSwim({ runId, message }: { runId: number; message?: string | null }) {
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

        scene.add(new THREE.AmbientLight(0xffffff, 2.4));
        const key = new THREE.DirectionalLight(0xffffff, 3.2);
        key.position.set(2.5, 4, 5);
        const rim = new THREE.DirectionalLight(0x91e9ff, 1.6);
        rim.position.set(-3, -2, 4);
        const fill = new THREE.DirectionalLight(0xf5a623, 0.7);
        fill.position.set(0, -3, 3);
        scene.add(key, rim, fill);

        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(MODEL_URL);
        if (cancelled) return;

        const baseScale = prepareModel(THREE, gltf.scene, viewW, viewH);
        const mainBehavior = choose<MantaBehavior>(["glide", "spiral", "dive", "celebrate"]);
        const behaviors: MantaBehavior[] = [mainBehavior, "glide", choose<MantaBehavior>(["spiral", "dive"]), "celebrate"];
        const mantaCount = W < 640 ? 3 : 4;
        const rigs = Array.from({ length: mantaCount }, (_, index) =>
          makeMantaRig(THREE, gltf.scene, scene, baseScale, viewW, viewH, index, behaviors[index] ?? "glide"),
        );

        const bubbleGroup = new THREE.Group();
        scene.add(bubbleGroup);
        const bubbles: BubbleData[] = [];

        for (let i = 0; i < NUM_BUBBLES; i += 1) {
          const radius = rnd(0.02, 0.13);
          const geo = new THREE.RingGeometry(radius * 0.65, radius, 20);
          const opacityBase = rnd(0.24, 0.68);
          const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(rnd(0.5, 0.85), rnd(0.82, 1), rnd(0.88, 1)),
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
            delay: rnd(0, 7.5),
            riseSpeed: rnd(0.25, 0.9),
            driftX: rnd(-0.08, 0.08),
            wobbleAmp: rnd(0.04, 0.2),
            wobbleFreq: rnd(1.2, 4.2),
            startY,
            startX,
            opacityBase,
          });
        }

        const scratch = {
          pos: new THREE.Vector3(),
          lead: new THREE.Vector3(),
          tangent: new THREE.Vector3(),
          side: new THREE.Vector3(),
          live: new THREE.Vector3(),
        };

        let previousNow = performance.now();
        const t0 = performance.now();

        function frame(now: number) {
          if (cancelled) return;

          const delta = Math.min((now - previousNow) / 1000, 0.05);
          previousNow = now;

          const elapsed = now - t0;
          const elapsedSec = elapsed / 1000;

          for (const rig of rigs) updateMantaRig(THREE, rig, elapsed, delta, scratch);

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

          if (elapsed < ANIMATION_MS) {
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
          const geometries = new Set<BufferGeometry>();
          const materials = new Set<Material>();
          scene.traverse((obj) => {
            if (!isThreeMesh(obj)) return;
            if (obj.geometry) geometries.add(obj.geometry);
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
            else if (mat) materials.add(mat);
          });
          geometries.forEach((geometry) => geometry.dispose());
          materials.forEach((material) => material.dispose());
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

      {message ? (
        <div className="manta-three-message">
          <span>HydraCare</span>
          <strong>{message}</strong>
        </div>
      ) : null}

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
