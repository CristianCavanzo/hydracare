"use client";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
};

const palette = ["#7c9cff", "#67e8f9", "#8b5cf6", "#ffffff", "#84cc16", "#fbbf24"];

function createCanvas() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "fixed";
  canvas.style.inset = "0";
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "9999";
  document.body.appendChild(canvas);
  return canvas;
}

function burst(count: number, power = 1, colors = palette) {
  if (typeof window === "undefined") return;

  const canvas = createCanvas();
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const originX = width / 2;
  const originY = height * 0.72;

  const particles: Particle[] = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
    const velocity = (8 + Math.random() * 12) * power;
    const maxLife = 80 + Math.random() * 40;

    return {
      x: originX + (Math.random() - 0.5) * 80,
      y: originY + (Math.random() - 0.5) * 16,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.28,
      size: 5 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
      maxLife,
    };
  });

  let frameId = 0;

  function draw() {
    ctx.clearRect(0, 0, width, height);

    particles.forEach((particle) => {
      particle.life += 1;
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.22;
      particle.vx *= 0.985;
      particle.rotation += particle.rotationSpeed;

      const alpha = Math.max(0, 1 - particle.life / particle.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.66);
      ctx.restore();
    });

    if (particles.some((particle) => particle.life < particle.maxLife)) {
      frameId = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frameId);
      canvas.remove();
    }
  }

  frameId = requestAnimationFrame(draw);
}

export function rewardGoalReached() {
  burst(170, 1.15, ["#7c9cff", "#67e8f9", "#8b5cf6", "#ffffff"]);
}

export function rewardHealthyAction() {
  burst(72, 0.82, ["#7c9cff", "#67e8f9", "#ffffff"]);
}

export function rewardStreakMilestone() {
  burst(190, 1.2, ["#fbbf24", "#8b5cf6", "#7c9cff", "#ffffff"]);
}
