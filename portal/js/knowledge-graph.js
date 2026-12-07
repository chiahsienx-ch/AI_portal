/* ============================================================================
   knowledge-graph.js — 3D Real-Data Knowledge Torus (大道至簡)
   - ~1,800 additive-bloom 3D particles rotating smoothly at 0.0042 rad/frame
   - Orange / Blue particle distribution strictly proportional to real clusters
   - Radial filament spikes strictly scaled by real cross-link & action flux
   - Interactive mouse 3D tilt + clickable cluster callouts + proportion bar
   ============================================================================ */
(function () {
  const canvas = document.getElementById("torus-canvas");
  const calloutsEl = document.getElementById("torus-callouts");
  const readoutEl = document.getElementById("torus-readout");
  const summaryEl = document.getElementById("torus-summary");
  const propBarEl = document.getElementById("nebula-proportion-bar");
  const legendEl = document.getElementById("nebula-legend");

  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 320;
  let height = 320;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let calmMode = false;

  let mode = "thread"; // "thread" | "source"
  let activeKey = "all";
  let clusters = [];
  let totalItems = 0;
  let totalFlux = 0; // real open tasks + unread/action + cross-links

  let particles = [];
  let filaments = [];
  let rotY = 0.45;
  let rotX = 0.52;
  let targetTiltX = 0;
  let targetTiltY = 0;
  let curTiltX = 0;
  let curTiltY = 0;
  let isPointerInside = false;
  let onClusterSelect = null;
  let onClusterHover = null;
  let rafId = null;

  const PARTICLE_COUNT = 1800;

  function seededRandom(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildGeometry() {
    particles = [];
    filaments = [];
    if (!clusters.length) return;

    const totalWeight = clusters.reduce((s, c) => s + Math.max(c.count, 1), 0);
    let cursor = 0;
    const ranges = clusters.map((c) => {
      const start = cursor;
      const share = Math.max(c.count, 1) / totalWeight;
      cursor += share * Math.PI * 2;
      return { cluster: c, start, end: cursor, mid: (start + cursor) * 0.5 };
    });

    // Generate torus surface + volumetric halo particles proportional to real shares
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r1 = seededRandom(i + 1);
      const r2 = seededRandom(i + 1009);
      const r3 = seededRandom(i + 2027);
      const r4 = seededRandom(i + 3049);

      const u = (i / PARTICLE_COUNT) * Math.PI * 2 + (r1 - 0.5) * 0.06;
      const v = r2 * Math.PI * 2;

      let owner = ranges[ranges.length - 1];
      for (let k = 0; k < ranges.length; k++) {
        if (u >= ranges[k].start && u <= ranges[k].end) {
          owner = ranges[k];
          break;
        }
      }

      // Slight organic tube variation around the torus minor radius
      const tubeOffset = 0.34 + (r3 - 0.5) * 0.14;
      const majorR = 1.0;

      const x = (majorR + tubeOffset * Math.cos(v)) * Math.cos(u);
      const y = (majorR + tubeOffset * Math.cos(v)) * Math.sin(u);
      const z = tubeOffset * Math.sin(v);

      particles.push({
        x, y, z,
        size: 0.75 + r4 * 1.35,
        alpha: 0.24 + r3 * 0.52,
        clusterKey: owner.cluster.key,
        accent: owner.cluster.accent
      });
    }

    // Real-data-driven radial filaments (count strictly reflects real totalFlux, capped cleanly)
    const filamentCount = Math.min(72, Math.max(8, totalFlux * 3));
    for (let i = 0; i < filamentCount; i++) {
      const seg = ranges[i % ranges.length];
      const frac = seededRandom(i * 17 + 5);
      const u = seg.start + frac * (seg.end - seg.start);
      const v = (seededRandom(i * 31 + 11) - 0.5) * 1.4;
      const innerR = 1.0 + 0.36 * Math.cos(v);
      const spikeLen = 0.16 + Math.min(0.32, (seg.cluster.flux || 1) * 0.045);

      filaments.push({
        x0: innerR * Math.cos(u),
        y0: innerR * Math.sin(u),
        z0: 0.36 * Math.sin(v),
        x1: (innerR + spikeLen) * Math.cos(u),
        y1: (innerR + spikeLen) * Math.sin(u),
        z1: (0.36 + spikeLen * 0.45) * Math.sin(v),
        clusterKey: seg.cluster.key,
        accent: seg.cluster.accent
      });
    }

    // Store mid-angle for callout projection
    ranges.forEach((r) => {
      r.cluster._midAngle = r.mid;
    });
  }

  function projectPoint(x, y, z, cosY, sinY, cosX, sinX, scale, cx, cy) {
    // Rotate around Y
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    // Rotate around X
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const perspective = 3.6 / (3.6 - z2);
    return {
      sx: cx + x1 * scale * perspective,
      sy: cy + y2 * scale * perspective,
      depth: z2,
      p: perspective
    };
  }

  function renderProportionUI() {
    if (!propBarEl || !legendEl) return;
    propBarEl.innerHTML = "";
    legendEl.innerHTML = "";

    const sum = clusters.reduce((s, c) => s + c.count, 0) || 1;
    clusters.forEach((c) => {
      const pct = Math.round((c.count / sum) * 100);
      const isDim = activeKey !== "all" && activeKey !== c.key;

      const seg = document.createElement("div");
      seg.className = `prop-seg ${c.accent === "orange" ? "is-orange" : "is-blue"}${isDim ? " is-dimmed" : ""}`;
      seg.style.width = `${Math.max(pct, 6)}%`;
      seg.title = `${c.label}：${c.count} 筆 (${pct}%)`;
      seg.addEventListener("click", () => selectCluster(c.key));
      propBarEl.appendChild(seg);

      const leg = document.createElement("span");
      leg.className = `legend-item${isDim ? " is-dimmed" : ""}`;
      leg.innerHTML = `<span class="legend-dot ${c.accent === "orange" ? "is-orange" : "is-blue"}"></span>${escapeHtml(c.label)} <strong>${pct}%</strong>`;
      leg.addEventListener("click", () => selectCluster(c.key));
      leg.addEventListener("mouseenter", () => {
        if (onClusterHover) onClusterHover(c);
      });
      leg.addEventListener("mouseleave", () => {
        if (onClusterHover) onClusterHover(null);
      });
      legendEl.appendChild(leg);
    });

    if (summaryEl) {
      summaryEl.textContent = `${clusters.length} 群組 · ${totalItems} 筆`;
    }
    if (readoutEl) {
      const activeCluster = clusters.find((c) => c.key === activeKey);
      readoutEl.textContent = activeCluster
        ? `聚焦：${activeCluster.label}（${activeCluster.count} 筆 · 待辦/關聯 ${activeCluster.flux}）`
        : `全工作區 · ${totalItems} 筆真實資料 · ${totalFlux} 項活動脈衝`;
    }
  }

  function renderCalloutNodes() {
    if (!calloutsEl) return;
    calloutsEl.innerHTML = "";
    const sum = clusters.reduce((s, c) => s + c.count, 0) || 1;

    clusters.forEach((c) => {
      const pct = Math.round((c.count / sum) * 100);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `torus-callout${activeKey === c.key ? " is-active" : ""}`;
      btn.dataset.clusterKey = c.key;
      btn.dataset.accent = c.accent;
      btn.innerHTML = `<span class="callout-dot"></span><span>${escapeHtml(c.label)}</span><span class="callout-pct">${pct}%</span>`;
      btn.addEventListener("click", () => selectCluster(c.key));
      btn.addEventListener("mouseenter", () => {
        if (onClusterHover) onClusterHover(c);
      });
      btn.addEventListener("mouseleave", () => {
        if (onClusterHover) onClusterHover(null);
      });
      calloutsEl.appendChild(btn);
      c._el = btn;
    });
  }

  function selectCluster(key) {
    const next = activeKey === key ? "all" : key;
    activeKey = next;
    renderProportionUI();
    updateCalloutActiveClass();
    if (onClusterSelect) onClusterSelect(next, mode);
    if (calmMode) draw();
  }

  function updateCalloutActiveClass() {
    clusters.forEach((c) => {
      if (c._el) c._el.classList.toggle("is-active", activeKey === c.key);
    });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    if (!particles.length) return;

    const cx = width * 0.5;
    const cy = height * 0.5;
    const scale = Math.min(width, height) * 0.285;

    if (!calmMode) {
      rotY += 0.0042;
    }
    curTiltX += (targetTiltX - curTiltX) * 0.06;
    curTiltY += (targetTiltY - curTiltY) * 0.06;

    const ay = rotY + curTiltY;
    const ax = rotX + curTiltX;
    const cosY = Math.cos(ay);
    const sinY = Math.sin(ay);
    const cosX = Math.cos(ax);
    const sinX = Math.sin(ax);

    // Soft core aura behind torus
    const aura = ctx.createRadialGradient(cx, cy, scale * 0.12, cx, cy, scale * 1.45);
    aura.addColorStop(0, "rgba(79, 142, 247, 0.14)");
    aura.addColorStop(0.55, "rgba(232, 115, 42, 0.06)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Draw real-data filaments first
    for (let i = 0; i < filaments.length; i++) {
      const f = filaments[i];
      const isFocused = activeKey === "all" || activeKey === f.clusterKey;
      const p0 = projectPoint(f.x0, f.y0, f.z0, cosY, sinY, cosX, sinX, scale, cx, cy);
      const p1 = projectPoint(f.x1, f.y1, f.z1, cosY, sinY, cosX, sinX, scale, cx, cy);
      const alpha = (isFocused ? 0.36 : 0.08) * Math.max(0.35, (p0.depth + 1.5) / 2.6);

      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.strokeStyle = f.accent === "orange"
        ? `rgba(251, 146, 60, ${alpha.toFixed(3)})`
        : `rgba(96, 165, 250, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Tiny tip node
      ctx.beginPath();
      ctx.arc(p1.sx, p1.sy, isFocused ? 1.4 : 0.8, 0, Math.PI * 2);
      ctx.fillStyle = f.accent === "orange"
        ? `rgba(255, 190, 140, ${(alpha * 1.35).toFixed(3)})`
        : `rgba(170, 210, 255, ${(alpha * 1.35).toFixed(3)})`;
      ctx.fill();
    }

    // Draw 3D Torus Particles
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const pr = projectPoint(pt.x, pt.y, pt.z, cosY, sinY, cosX, sinX, scale, cx, cy);
      const depthNorm = Math.max(0.18, Math.min(1, (pr.depth + 1.45) / 2.65));
      const isFocused = activeKey === "all" || activeKey === pt.clusterKey;
      const alpha = pt.alpha * depthNorm * (isFocused ? 0.92 : 0.18);
      const radius = pt.size * pr.p * (isFocused ? 0.95 : 0.72);

      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.accent === "orange"
        ? `rgba(244, 134, 66, ${alpha.toFixed(3)})`
        : `rgba(92, 158, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    ctx.restore();

    // Update floating cluster callouts positions smoothly along the outer orbit
    clusters.forEach((c) => {
      if (!c._el) return;
      const ang = c._midAngle || 0;
      const pr = projectPoint(
        Math.cos(ang) * 1.24,
        Math.sin(ang) * 1.24,
        0.18,
        cosY, sinY, cosX, sinX, scale, cx, cy
      );
      const clampedX = Math.max(66, Math.min(width - 66, pr.sx));
      const clampedY = Math.max(26, Math.min(height - 38, pr.sy));
      c._el.style.left = `${clampedX.toFixed(1)}px`;
      c._el.style.top = `${clampedY.toFixed(1)}px`;
      c._el.style.opacity = activeKey === "all" || activeKey === c.key ? "0.96" : "0.45";
    });
  }

  function loop() {
    draw();
    if (!calmMode) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(240, Math.floor(rect.width));
    height = Math.max(220, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function setData(newClusters, stats) {
    clusters = (newClusters || []).map((c) => ({ ...c }));
    totalItems = stats && typeof stats.totalItems === "number"
      ? stats.totalItems
      : clusters.reduce((s, c) => s + c.count, 0);
    totalFlux = stats && typeof stats.totalFlux === "number"
      ? stats.totalFlux
      : clusters.reduce((s, c) => s + (c.flux || 0), 0);

    buildGeometry();
    renderCalloutNodes();
    renderProportionUI();
    draw();
  }

  function setMode(nextMode) {
    mode = nextMode === "source" ? "source" : "thread";
  }

  function setActiveCluster(key) {
    activeKey = key || "all";
    renderProportionUI();
    updateCalloutActiveClass();
    if (calmMode) draw();
  }

  function setCalmMode(enabled) {
    calmMode = Boolean(enabled);
    if (calmMode) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      draw();
    } else if (!rafId) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Smooth mouse tilt on torus viewport
  const viewport = canvas.parentElement;
  if (viewport) {
    viewport.addEventListener("mousemove", (e) => {
      if (calmMode) return;
      const rect = viewport.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      targetTiltY = nx * 0.55;
      targetTiltX = ny * 0.42;
      isPointerInside = true;
    });
    viewport.addEventListener("mouseleave", () => {
      targetTiltX = 0;
      targetTiltY = 0;
      isPointerInside = false;
    });
  }

  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas.parentElement);
  }
  window.addEventListener("resize", resize);

  resize();
  rafId = requestAnimationFrame(loop);

  window.KnowledgeGraph = {
    setData,
    setMode,
    setActiveCluster,
    setCalmMode,
    getActiveCluster: () => activeKey,
    onSelect: (fn) => { onClusterSelect = fn; },
    onHover: (fn) => { onClusterHover = fn; }
  };
})();
