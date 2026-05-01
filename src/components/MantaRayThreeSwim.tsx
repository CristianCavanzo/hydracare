"use client";

import { useEffect, useRef, useState } from "react";
import type { Mesh, Object3D } from "three";

// ─── Config ─────────────────────────────────────────────────────────────────
const ANIMATION_MS   = 10_500;   // 10.5 s
const MODEL_URL      = "/models/manta-ray.glb";
const NUM_SEGMENTS   = 5;
const NUM_BUBBLES    = 28;

type ThreeModule           = typeof import("three");
type GLTFLoaderConstructor = typeof import("three/examples/jsm/loaders/GLTFLoader.js").GLTFLoader;

type Pt  = { x: number; y: number };
type Seg = { start: Pt; control: Pt; end: Pt };

// ─── Helpers ─────────────────────────────────────────────────────────────────
function isThreeMesh(o: Object3D): o is Mesh { return (o as Mesh).isMesh === true; }
function rnd(a: number, b: number) { return a + Math.random() * (b - a); }

function bezierPt(s: Pt, c: Pt, e: Pt, t: number): Pt {
  const i = 1 - t;
  return { x: i*i*s.x + 2*i*t*c.x + t*t*e.x, y: i*i*s.y + 2*i*t*c.y + t*t*e.y };
}
function bezierDeriv(s: Pt, c: Pt, e: Pt, t: number): Pt {
  return { x: 2*(1-t)*(c.x-s.x)+2*t*(e.x-c.x), y: 2*(1-t)*(c.y-s.y)+2*t*(e.y-c.y) };
}
function easeInOut(t: number) { return t<0.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2; }

// ─── Multi-segment roaming path ──────────────────────────────────────────────
function buildPath(vw: number, vh: number): Seg[] {
  const mg = 2.0, hw = vw/2, hh = vh/2;

  const edge = (side: number): Pt => {
    if (side===0) return { x: -hw-mg, y: rnd(-hh*.8, hh*.8) };
    if (side===1) return { x: rnd(-hw*.8, hw*.8), y:  hh+mg };
    if (side===2) return { x:  hw+mg, y: rnd(-hh*.8, hh*.8) };
                  return { x: rnd(-hw*.8, hw*.8), y: -hh-mg };
  };

  const startSide = Math.floor(Math.random()*4);
  const endSide   = (startSide+2)%4;

  // Inner waypoints - guarantee screen coverage
  const inner: Pt[] = Array.from({ length: 4 }, () => ({
    x: rnd(-hw*.75, hw*.75),
    y: rnd(-hh*.75, hh*.75),
  }));

  // Optionally splice in a loop-back point so the manta "turns around"
  if (Math.random() > 0.35) {
    const pivot = inner[Math.floor(Math.random()*inner.length)];
    inner.push({
      x: pivot.x + rnd(-hw*.45, hw*.45),
      y: pivot.y + rnd(-hh*.45, hh*.45),
    });
  }

  const wpts: Pt[] = [edge(startSide), ...inner.slice(0, NUM_SEGMENTS-1), edge(endSide)];

  return wpts.slice(0,-1).map((pt, i) => {
    const nxt = wpts[i+1];
    return {
      start: pt,
      control: {
        x: (pt.x+nxt.x)/2 + rnd(-hw*.6, hw*.6),
        y: (pt.y+nxt.y)/2 + rnd(-hh*.6, hh*.6),
      },
      end: nxt,
    };
  });
}

// ─── Component ───────────────────────────────────────────────────────────────
export function MantaRayThreeSwim({ runId }: { runId: number }) {
  const mountRef    = useRef<HTMLDivElement|null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!runId) return;
    setActive(runId);
    const t = window.setTimeout(() => setActive(0), ANIMATION_MS+400);
    return () => window.clearTimeout(t);
  }, [runId]);

  useEffect(() => {
    if (!active || !mountRef.current) return;

    let frameId   = 0;
    let cancelled = false;
    let dispose: (()=>void)|null = null;

    async function run() {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      if (!mountRef.current) return;

      try {
        const THREE: ThreeModule = await import("three");
        const { GLTFLoader }: { GLTFLoader: GLTFLoaderConstructor } =
          await import("three/examples/jsm/loaders/GLTFLoader.js");
        if (cancelled || !mountRef.current) return;

        const host   = mountRef.current;
        const W      = window.innerWidth;
        const H      = window.innerHeight;
        const viewH  = 7;
        const viewW  = viewH * (W / Math.max(H, 1));

        // Scene / camera / renderer
        const scene    = new THREE.Scene();
        const camera   = new THREE.OrthographicCamera(-viewW/2, viewW/2, viewH/2, -viewH/2, 0.1, 50);
        camera.position.set(0,0,10);
        camera.lookAt(0,0,0);

        const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
        renderer.setSize(W, H);
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = "manta-three-canvas";
        host.replaceChildren(renderer.domElement);

        // Lighting
        scene.add(new THREE.AmbientLight(0xffffff, 2.2));
        const key = new THREE.DirectionalLight(0xffffff, 3.0);
        key.position.set(2.5, 4, 5);
        const rim = new THREE.DirectionalLight(0x91e9ff, 1.4);
        rim.position.set(-3, -2, 4);
        const fill = new THREE.DirectionalLight(0xF5A623, 0.6);
        fill.position.set(0, -3, 3);
        scene.add(key, rim, fill);

        // Load manta
        const loader = new GLTFLoader();
        const gltf   = await loader.loadAsync(MODEL_URL);
        if (cancelled) return;

        const mantaRoot = new THREE.Group();
        const model     = gltf.scene;
        model.traverse(child => {
          if (!isThreeMesh(child)) return;
          child.castShadow = child.receiveShadow = false;
        });

        const box  = new THREE.Box3().setFromObject(model);
        const sz   = new THREE.Vector3();
        const ctr  = new THREE.Vector3();
        box.getSize(sz); box.getCenter(ctr);
        model.position.sub(ctr);

        // ▶ 75% bigger than original (0.42 vs 0.24)
        const maxDim = Math.max(sz.x, sz.y, sz.z, 0.01);
        model.scale.setScalar(Math.min(viewW, viewH) * 0.42 / maxDim);
        model.rotation.x = Math.PI / 2;
        mantaRoot.add(model);
        scene.add(mantaRoot);

        // ── Bubble particles ─────────────────────────────────────────────
        type BubbleData = {
          mesh: THREE.Mesh;
          delay: number;
          riseSpeed: number;
          driftX: number;
          wobbleAmp: number;
          wobbleFreq: number;
          startY: number;
          startX: number;
        };

        const bubbleGroup = new THREE.Group();
        scene.add(bubbleGroup);
        const bubbles: BubbleData[] = [];

        for (let i = 0; i < NUM_BUBBLES; i++) {
          const r   = rnd(0.02, 0.13);
          const geo = new THREE.RingGeometry(r*0.65, r, 20);
          const mat = new THREE.MeshBasicMaterial({
            color:       new THREE.Color(rnd(0.5,0.85), rnd(0.82,1.0), rnd(0.88,1.0)),
            transparent: true,
            opacity:     rnd(0.3, 0.72),
            side:        THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(geo, mat);
          const startX = rnd(-viewW/2, viewW/2);
          const startY = rnd(-viewH/2 - 2.5, -viewH/2 + 0.8);
          mesh.position.set(startX, startY, rnd(-0.4, 0.4));
          mesh.rotation.set(rnd(-0.4,0.4), rnd(-0.4,0.4), rnd(0, Math.PI*2));
          bubbleGroup.add(mesh);
          bubbles.push({
            mesh,
            delay:      rnd(0, ANIMATION_MS * 0.00075),
            riseSpeed:  rnd(0.25, 1.0),
            driftX:     rnd(-0.1, 0.1),
            wobbleAmp:  rnd(0.04, 0.24),
            wobbleFreq: rnd(1.2, 4.5),
            startY,
            startX,
          });
        }

        // ── Path ────────────────────────────────────────────────────────
        const segs = buildPath(viewW, viewH);
        const nSeg = segs.length;
        const t0   = performance.now();

        function frame(now: number) {
          if (cancelled) return;

          const elapsed = now - t0;
          const rawT    = Math.min(elapsed / ANIMATION_MS, 1);

          // Segment selection
          const si  = Math.min(Math.floor(rawT * nSeg), nSeg-1);
          const st  = easeInOut(Math.min(rawT*nSeg - si, 1));
          const seg = segs[si];

          const pt  = bezierPt(seg.start, seg.control, seg.end, st);
          const dir = bezierDeriv(seg.start, seg.control, seg.end, st);

          // Oscillations – pronounced wing flap + body glide
          const wing  = Math.sin(rawT * Math.PI * 20);   // fast flap
          const glide = Math.sin(rawT * Math.PI * 8);    // slow glide
          const roll  = Math.cos(rawT * Math.PI * 5);    // banking roll

          const angle = Math.atan2(dir.y, dir.x);

          mantaRoot.position.set(pt.x, pt.y + wing*0.12, 0);
          mantaRoot.rotation.z = angle + Math.PI/2 + glide*0.14;
          mantaRoot.rotation.x = wing * 0.22;
          mantaRoot.rotation.y = roll * 0.32 + glide*0.16;
          mantaRoot.scale.setScalar(1 + wing*0.05 + Math.cos(rawT*Math.PI*14)*0.02);

          // Bubble physics
          const elSec = elapsed / 1000;
          for (const b of bubbles) {
            const age = elSec - b.delay;
            if (age < 0) { b.mesh.visible = false; continue; }
            b.mesh.visible = true;

            const wobX = Math.sin(age * b.wobbleFreq) * b.wobbleAmp;
            b.mesh.position.x = b.startX + b.driftX*age*60*0.016 + wobX;
            b.mesh.position.y = b.startY + age * b.riseSpeed;
            b.mesh.rotation.z += 0.012;

            // Fade out as bubble nears top
            const pct = (b.mesh.position.y - b.startY) / (viewH + 2.5);
            const mat = b.mesh.material as THREE.MeshBasicMaterial;
            mat.opacity = Math.max(0, rnd(0.3,0.72) * (1 - Math.pow(pct, 1.5)));
          }

          renderer.render(scene, camera);
          if (rawT < 1) frameId = window.requestAnimationFrame(frame);
        }

        frameId = window.requestAnimationFrame(frame);

        dispose = () => {
          window.cancelAnimationFrame(frameId);
          scene.traverse(obj => {
            if (!isThreeMesh(obj)) return;
            obj.geometry?.dispose?.();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach(m=>m.dispose?.());
            else mat?.dispose?.();
          });
          renderer.dispose();
          host.replaceChildren();
        };
      } catch { /* WebGL unavailable – silently skip */ }
    }

    void run();
    return () => { cancelled=true; window.cancelAnimationFrame(frameId); dispose?.(); };
  }, [active]);

  if (!active) return null;

  return (
    <div className="manta-three-layer" aria-hidden="true" key={active}>
      {/* Ambient glow orbs – 4 instead of 2 */}
      <span className="manta-three-glow glow-a" />
      <span className="manta-three-glow glow-b" />
      <span className="manta-three-glow glow-c" />
      <span className="manta-three-glow glow-d" />

      {/* CSS bubble particles – 12 bubbles */}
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
