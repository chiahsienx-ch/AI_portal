/* ============================================================================
   space-canvas.js — Serene Deep-Space Starfield (Zero Comets, Zero Noise)
   3-layer subtle parallax stars + gentle sync/interaction ripple
   ============================================================================ */
(function () {
  const canvas = document.getElementById("space-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let calmMode = false;
  let stars = [];
  let ripples = [];
  let mouseX = 0;
  let mouseY = 0;
  let targetMouseX = 0;
  let targetMouseY = 0;
  let rafId = null;

  function buildStars() {
    const area = width * height;
    const count = Math.max(70, Math.min(180, Math.floor(area / 12000)));
    stars = [];
    for (let i = 0; i < count; i++) {
      const layer = i % 3; // 0: far, 1: mid, 2: near
      const isWarm = i % 9 === 0;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer === 0 ? 0.65 : layer === 1 ? 1.05 : 1.45,
        depth: layer === 0 ? 0.25 : layer === 1 ? 0.55 : 0.9,
        baseAlpha: layer === 0 ? 0.22 : layer === 1 ? 0.36 : 0.52,
        phase: Math.random() * Math.PI * 2,
        speed: 0.004 + Math.random() * 0.007,
        color: isWarm ? "248, 178, 128" : "165, 198, 255"
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
    if (calmMode) drawFrame(performance.now());
  }

  function triggerRipple(x, y, accent) {
    if (calmMode) return;
    ripples.push({
      x: typeof x === "number" ? x : width * 0.5,
      y: typeof y === "number" ? y : height * 0.5,
      radius: 10,
      maxRadius: Math.min(width, height) * 0.42,
      alpha: 0.32,
      color: accent === "orange" ? "232, 115, 42" : "79, 142, 247"
    });
  }

  function drawFrame(now) {
    ctx.clearRect(0, 0, width, height);

    // Subtle deep-space radial atmospheric glow
    const grad = ctx.createRadialGradient(
      width * 0.32, height * 0.46, 10,
      width * 0.32, height * 0.46, Math.max(width, height) * 0.55
    );
    grad.addColorStop(0, "rgba(22, 46, 94, 0.18)");
    grad.addColorStop(0.55, "rgba(10, 20, 44, 0.06)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    mouseX += (targetMouseX - mouseX) * 0.04;
    mouseY += (targetMouseY - mouseY) * 0.04;

    const t = now * 0.06;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = calmMode ? 1 : (0.76 + 0.24 * Math.sin(t * s.speed + s.phase));
      const px = (s.x + mouseX * s.depth * 14 + width) % width;
      const py = (s.y + mouseY * s.depth * 10 + height) % height;

      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.color}, ${(s.baseAlpha * twinkle).toFixed(3)})`;
      ctx.fill();
    }

    // Gentle ripples (e.g., on manual sync or cluster focus)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.radius += (rp.maxRadius - rp.radius) * 0.045 + 1.8;
      rp.alpha *= 0.94;
      if (rp.alpha < 0.01) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  function loop(now) {
    drawFrame(now);
    if (!calmMode) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function setCalmMode(enabled) {
    calmMode = Boolean(enabled);
    if (calmMode) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      ripples = [];
      drawFrame(performance.now());
    } else if (!rafId) {
      rafId = requestAnimationFrame(loop);
    }
  }

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => {
    if (calmMode) return;
    targetMouseX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
    targetMouseY = (e.clientY / Math.max(height, 1) - 0.5) * 2;
  }, { passive: true });

  resize();
  rafId = requestAnimationFrame(loop);

  window.SpaceCanvas = {
    triggerRipple,
    setCalmMode,
    isCalmMode: () => calmMode
  };
})();
