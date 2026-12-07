/* ============================================================================
   knowledge-graph.js — Auto-Expanding 3D Multi-Color Supernova Knowledge Nebula
   - Harmonious 7-color deep-space nebula palette (auto-assigned as clusters grow!)
   - Supports 4 Obsidian-friendly real-data grouping modes:
       thread (脈絡) | folder (Obsidian 分組) | tag (#標籤) | source (來源)
   - Dynamic 3D Fibonacci spherical expansion: automatically scales orbit radius,
     camera distance, and dust density as new Obsidian folders/tags are added
   - Every real item rendered as an interactive 3D star (◆ Note, ● Email, ◎ Teams)
     connected by real cross-link & multi-tag constellation bridges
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

  let tooltipEl = document.getElementById("bh-node-tooltip");
  if (!tooltipEl && canvas.parentElement) {
    tooltipEl = document.createElement("div");
    tooltipEl.id = "bh-node-tooltip";
    tooltipEl.className = "bh-tooltip is-hidden";
    canvas.parentElement.appendChild(tooltipEl);
  }

  // 7-Color Deep-Space Harmonious Astronomical Palette (JWST-inspired, zero cheap neon)
  const PALETTE_ORDER = ["orange", "blue", "teal", "amber", "indigo", "coral", "cyan"];
  const NEBULA_PALETTE = {
    orange: {
      hex: "#fb923c",
      gradStart: "#c9581a",
      gradEnd: "#fb923c",
      core: [255, 224, 180],
      mid: [244, 134, 66],
      deep: [130, 56, 30]
    },
    blue: {
      hex: "#60a5fa",
      gradStart: "#2f6ce0",
      gradEnd: "#7cb3ff",
      core: [210, 232, 255],
      mid: [92, 158, 255],
      deep: [34, 72, 160]
    },
    teal: {
      hex: "#2dd4bf",
      gradStart: "#0f9b8e",
      gradEnd: "#5eead4",
      core: [204, 250, 244],
      mid: [45, 212, 191],
      deep: [18, 98, 102]
    },
    amber: {
      hex: "#f5c156",
      gradStart: "#c88a1e",
      gradEnd: "#fcd34d",
      core: [255, 244, 206],
      mid: [245, 193, 86],
      deep: [128, 86, 22]
    },
    indigo: {
      hex: "#a78bfa",
      gradStart: "#6d48d6",
      gradEnd: "#c4b5fd",
      core: [232, 220, 255],
      mid: [158, 128, 250],
      deep: [66, 44, 146]
    },
    coral: {
      hex: "#f47288",
      gradStart: "#c03e5a",
      gradEnd: "#fb8ea2",
      core: [255, 218, 226],
      mid: [242, 114, 138],
      deep: [124, 38, 62]
    },
    cyan: {
      hex: "#38bdf8",
      gradStart: "#1284c2",
      gradEnd: "#7dd3fc",
      core: [212, 244, 255],
      mid: [56, 189, 248],
      deep: [22, 84, 136]
    }
  };

  function resolvePalette(accent, fallbackIdx) {
    if (accent && NEBULA_PALETTE[accent]) return NEBULA_PALETTE[accent];
    const key = PALETTE_ORDER[(fallbackIdx || 0) % PALETTE_ORDER.length];
    return NEBULA_PALETTE[key];
  }

  function rgbStr(rgb, a) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;
  }

  function lerpRgb(c1, c2, t) {
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t)
    ];
  }

  let width = 320;
  let height = 320;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let calmMode = false;

  let mode = "thread"; // "thread" | "folder" | "tag" | "source"
  let activeKey = "all";
  let selectedItemKey = null;
  let clusters = [];
  let rawItems = [];

  let lobes = [];
  let nebulaDust = [];
  let radialRays = [];
  let starNodes = [];
  let constEdges = [];
  let totalItems = 0;
  let totalFlux = 0;
  let dynamicCameraDist = 3.8;

  let rotY = 0.42;
  let rotX = 0.24;
  let targetTiltX = 0;
  let targetTiltY = 0;
  let curTiltX = 0;
  let curTiltY = 0;
  let simTime = 0;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = false;

  let pointerX = -9999;
  let pointerY = -9999;
  let isPointerInside = false;
  let hoveredNode = null;
  let hoveredLobeKey = null;
  let externalHoverKey = null;
  let frontmostLobeKey = null;

  let onClusterSelect = null;
  let onClusterHover = null;
  let onNodeSelect = null;
  let rafId = null;

  function seededRandom(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function gaussianRand(seed) {
    const u1 = Math.max(0.0001, seededRandom(seed));
    const u2 = seededRandom(seed + 7919);
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  function areNodesRelated(a, b) {
    if (!a || !b || a.key === b.key) return false;
    const titleA = (a.title || "").toLowerCase();
    const titleB = (b.title || "").toLowerCase();
    if (a.wikiLinks.some((w) => w && titleB.includes(w))) return true;
    if (b.wikiLinks.some((w) => w && titleA.includes(w))) return true;
    if (a.tags.some((tg) => b.tags.includes(tg))) return true;
    if ((mode === "source" || mode === "folder") && a.thread && b.thread && a.thread === b.thread) return true;
    return false;
  }

  function buildGeometry() {
    lobes = [];
    nebulaDust = [];
    radialRays = [];
    starNodes = [];
    constEdges = [];
    if (!clusters.length) return;

    const nClusters = clusters.length;
    const totalWeight = clusters.reduce((s, c) => s + Math.max(c.count, 1), 0);

    // Auto-Expand 3D Galaxy Space & Camera Distance as cluster count grows!
    const distFromCenter = nClusters <= 1
      ? 0
      : nClusters <= 3
        ? 0.62
        : Math.min(1.18, 0.64 + (nClusters - 3) * 0.085);
    dynamicCameraDist = nClusters <= 3 ? 3.8 : Math.min(5.6, 3.85 + (nClusters - 3) * 0.24);
    const totalDustBudget = Math.min(2400, 1500 + nClusters * 110);

    // 1. Place each cluster organically in 3D Fibonacci spherical space
    clusters.forEach((c, idx) => {
      const share = Math.max(c.count, 1) / totalWeight;
      const pal = resolvePalette(c.accent, idx);
      c.colorHex = pal.hex;
      c._palette = pal;

      let cx = 0;
      let cy = 0;
      let cz = 0;
      if (nClusters > 1) {
        if (nClusters <= 3) {
          const phi = (idx / nClusters) * Math.PI * 2 + 0.45;
          const elev = (idx % 2 === 0 ? 1 : -1) * 0.34 + (idx === 0 ? 0.06 : 0);
          cx = Math.cos(phi) * Math.cos(elev) * distFromCenter;
          cy = Math.sin(elev) * distFromCenter * 0.9;
          cz = Math.sin(phi) * Math.cos(elev) * distFromCenter;
        } else {
          // 3D Golden-Angle Fibonacci Sphere guarantees balanced expansion for 4..12+ clusters
          const yNorm = 1 - ((idx + 0.5) / nClusters) * 2;
          const ringR = Math.sqrt(Math.max(0.06, 1 - yNorm * yNorm));
          const phi = idx * 2.3999632 + 0.4;
          cx = Math.cos(phi) * ringR * distFromCenter;
          cy = yNorm * distFromCenter * 0.78;
          cz = Math.sin(phi) * ringR * distFromCenter;
        }
      }

      // Auto-scale individual cloud radius so large vaults stay breathable & non-overlapping
      const baseScale = nClusters <= 3 ? 1 : Math.max(0.68, 1 - (nClusters - 3) * 0.045);
      const lobeRadius = (0.38 + share * 0.48) * baseScale;

      const lobe = {
        cluster: c,
        share,
        x: cx,
        y: cy,
        z: cz,
        radius: lobeRadius,
        key: c.key,
        pal,
        puffs: []
      };

      for (let p = 0; p < 5; p++) {
        const s = idx * 100 + p * 17 + 3;
        lobe.puffs.push({
          dx: gaussianRand(s) * lobeRadius * 0.32,
          dy: gaussianRand(s + 11) * lobeRadius * 0.32,
          dz: gaussianRand(s + 23) * lobeRadius * 0.32,
          r: lobeRadius * (0.50 + seededRandom(s + 37) * 0.46),
          alpha: (0.072 + share * 0.062) * (nClusters > 5 ? 0.88 : 1)
        });
      }

      lobes.push(lobe);
    });

    // 2. Supernova Radial Light Tendrils & Filamentous Nebula Micro-Star Dust
    let seed = 31;
    lobes.forEach((lb, lIdx) => {
      const rayCount = Math.min(22, Math.max(8, Math.round(7 + (lb.cluster.flux || 1) * 1.15)));
      const rayDirs = [];

      for (let r = 0; r < rayCount; r++) {
        const y = 1 - ((r + 0.5) / rayCount) * 2;
        const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = r * 2.3999632 + lIdx * 1.4;
        const dx = Math.cos(theta) * radAtY;
        const dz = Math.sin(theta) * radAtY;
        const dy = y;

        const len = lb.radius * (0.68 + seededRandom(seed++) * 0.82);
        const bend = 0.13 + seededRandom(seed++) * 0.17;
        const ray = {
          x0: lb.x,
          y0: lb.y,
          z0: lb.z,
          cx: lb.x + dx * len * 0.52 - dz * bend,
          cy: lb.y + dy * len * 0.52 + (seededRandom(seed++) - 0.5) * 0.2,
          cz: lb.z + dz * len * 0.52 + dx * bend,
          x1: lb.x + dx * len,
          y1: lb.y + dy * len,
          z1: lb.z + dz * len,
          alpha: 0.18 + seededRandom(seed++) * 0.22,
          width: 0.72 + seededRandom(seed++) * 1.05,
          pulsePhase: seededRandom(seed++) * Math.PI * 2,
          clusterKey: lb.key,
          pal: lb.pal
        };
        radialRays.push(ray);
        rayDirs.push(ray);
      }

      const pCount = Math.max(110, Math.round(totalDustBudget * lb.share));
      for (let i = 0; i < pCount; i++) {
        const s1 = seededRandom(seed++);
        const s2 = seededRandom(seed++);
        const s3 = seededRandom(seed++);
        const s4 = seededRandom(seed++);

        let px, py, pz, coreProximity;
        if (s4 < 0.72 && rayDirs.length) {
          const ray = rayDirs[i % rayDirs.length];
          const t = Math.pow(s1, 0.72);
          const omt = 1 - t;
          const bx = omt * omt * ray.x0 + 2 * omt * t * ray.cx + t * t * ray.x1;
          const by = omt * omt * ray.y0 + 2 * omt * t * ray.cy + t * t * ray.y1;
          const bz = omt * omt * ray.z0 + 2 * omt * t * ray.cz + t * t * ray.z1;
          const spread = (0.04 + t * 0.16) * lb.radius;
          px = bx + gaussianRand(seed++) * spread * 0.55;
          py = by + gaussianRand(seed++) * spread * 0.55;
          pz = bz + gaussianRand(seed++) * spread * 0.55;
          coreProximity = 1 - t;
        } else {
          const rad = lb.radius * (0.24 + Math.pow(s1, 0.65) * 1.02);
          const u = s2 * Math.PI * 2;
          const v = Math.acos(2 * s3 - 1);
          px = lb.x + rad * Math.sin(v) * Math.cos(u);
          py = lb.y + rad * Math.cos(v);
          pz = lb.z + rad * Math.sin(v) * Math.sin(u);
          coreProximity = Math.max(0, 1 - rad / (lb.radius * 1.3));
        }

        nebulaDust.push({
          x: px,
          y: py,
          z: pz,
          size: 0.55 + s3 * 1.3 + coreProximity * 0.42,
          alpha: 0.16 + coreProximity * 0.50 + s2 * 0.16,
          heat: coreProximity,
          twinklePhase: s1 * Math.PI * 2,
          clusterKey: lb.key,
          pal: lb.pal
        });
      }
    });

    // 3. Embed EVERY real item into its matched 3D nebula lobe (deduplicated per item key in tag mode)
    const placedItemKeys = new Set();
    lobes.forEach((lb, lIdx) => {
      const clusterItemKeys = lb.cluster.itemKeys ? new Set(lb.cluster.itemKeys) : null;
      const itemsInLobe = rawItems.filter((it) => {
        if (placedItemKeys.has(it.key)) return false;
        if (clusterItemKeys) return clusterItemKeys.has(it.key);
        if (mode === "source") return it.source === lb.key;
        if (mode === "folder") return it.source === "obsidian" && (it.folder === lb.key || (it.folder || "").startsWith(lb.key + "/"));
        if (mode === "tag") return (it.tags || []).some((tg) => String(tg).toLowerCase() === String(lb.key).toLowerCase());
        return it.thread === lb.key;
      });

      const n = itemsInLobe.length;
      if (!n) return;

      const sorted = itemsInLobe.slice().sort((a, b) => Number(Boolean(b.actionNeeded)) - Number(Boolean(a.actionNeeded)));
      sorted.forEach((it, idx) => {
        placedItemKeys.add(it.key);
        const y = n === 1 ? 0.12 : (1 - ((idx + 0.5) / n) * 2) * 0.82;
        const radAtY = Math.sqrt(Math.max(0.08, 1 - y * y));
        const theta = idx * 2.3999632 + lIdx * 1.9 + 0.5;
        const radialDist = lb.radius * (it.actionNeeded ? (0.28 + (idx % 2) * 0.14) : (0.52 + (idx % 3) * 0.16));

        starNodes.push({
          key: it.key,
          id: it.id,
          source: it.source,
          sourceLabel: it.sourceLabel || it.source,
          title: it.title || "",
          summary: it.summary || "",
          thread: it.thread || "",
          folder: it.folder || "",
          tags: (it.tags || []).map((t) => String(t).toLowerCase()),
          wikiLinks: (it.wikiLinks || []).map((w) => String(w).toLowerCase()),
          actionNeeded: Boolean(it.actionNeeded),
          actionLabel: it.actionLabel || "",
          clusterKey: lb.key,
          clusterLabel: lb.cluster.label,
          pal: lb.pal,
          x: lb.x + Math.cos(theta) * radAtY * radialDist,
          y: lb.y + y * radialDist,
          z: lb.z + Math.sin(theta) * radAtY * radialDist,
          sx: 0,
          sy: 0,
          depth: 0,
          p: 1
        });
      });
    });

    // 4. Real Cross-Link & Multi-Tag Constellation Bridges
    for (let i = 0; i < starNodes.length; i++) {
      for (let j = i + 1; j < starNodes.length; j++) {
        if (areNodesRelated(starNodes[i], starNodes[j])) {
          constEdges.push({
            a: starNodes[i],
            b: starNodes[j],
            crossLobe: starNodes[i].clusterKey !== starNodes[j].clusterKey,
            phase: seededRandom(i * 31 + j * 17)
          });
        }
      }
    }
  }

  function project3D(x, y, z, cosY, sinY, cosX, sinX, scale, cx, cy) {
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const p = dynamicCameraDist / Math.max(1.2, dynamicCameraDist - z2);
    return {
      sx: cx + x1 * scale * p,
      sy: cy + y2 * scale * p,
      depth: z2,
      p
    };
  }

  function updateNodeTooltip() {
    if (!tooltipEl) return;
    if (!hoveredNode) {
      tooltipEl.classList.add("is-hidden");
      return;
    }
    const nd = hoveredNode;
    tooltipEl.classList.remove("is-hidden");
    tooltipEl.style.setProperty("--cluster-color", nd.pal.hex);
    tooltipEl.innerHTML = `
      <div class="bh-tip-top">
        <span class="bh-tip-src">${escapeHtml(nd.sourceLabel)}</span>
        <span class="bh-tip-cluster">${escapeHtml(nd.clusterLabel)}</span>
        ${nd.actionLabel ? `<span class="bh-tip-flag">${escapeHtml(nd.actionLabel)}</span>` : ""}
      </div>
      <div class="bh-tip-title">${escapeHtml(nd.title)}</div>
      <div class="bh-tip-hint">點擊檢視詳情與真實脈絡連線</div>
    `;
    const left = Math.max(12, Math.min(width - 225, nd.sx + 14));
    const top = Math.max(12, Math.min(height - 78, nd.sy - 26));
    tooltipEl.style.left = `${left.toFixed(0)}px`;
    tooltipEl.style.top = `${top.toFixed(0)}px`;
  }

  function resolveCalloutPositions(positions) {
    // Gentle 2-pass repulsion so multi-cluster labels (5..8+ tags/folders) never collide
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          const a = positions[i];
          const b = positions[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minX = 92;
          const minY = 26;
          if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
            const pushY = (minY - Math.abs(dy)) * 0.55 * (dy >= 0 ? 1 : -1);
            a.y -= pushY;
            b.y += pushY;
          }
        }
      }
    }
    positions.forEach((p) => {
      p.x = Math.max(66, Math.min(width - 66, p.x));
      p.y = Math.max(22, Math.min(height - 38, p.y));
    });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    if (!lobes.length) return;

    const cx = width * 0.5;
    const cy = height * 0.5;
    // Scale adapts cleanly to expanded 3D universe when many folders/tags exist
    const scaleFactor = lobes.length <= 3 ? 0.34 : Math.max(0.24, 0.34 - (lobes.length - 3) * 0.016);
    const scale = Math.min(width, height) * scaleFactor;

    if (!calmMode && !hoveredNode && !isDragging) {
      rotY += 0.0026;
      simTime += 1;
    } else if (!calmMode) {
      simTime += 0.35;
    }
    curTiltX += (targetTiltX - curTiltX) * 0.06;
    curTiltY += (targetTiltY - curTiltY) * 0.06;

    const ay = rotY + curTiltY;
    const ax = rotX + curTiltX;
    const cosY = Math.cos(ay);
    const sinY = Math.sin(ay);
    const cosX = Math.cos(ax);
    const sinX = Math.sin(ax);

    // Project real-data stars for hit-testing & depth sorting
    let nearest = null;
    let nearestDist = 18;
    for (let i = 0; i < starNodes.length; i++) {
      const nd = starNodes[i];
      const pr = project3D(nd.x, nd.y, nd.z, cosY, sinY, cosX, sinX, scale, cx, cy);
      nd.sx = pr.sx;
      nd.sy = pr.sy;
      nd.depth = pr.depth;
      nd.p = pr.p;
      if (isPointerInside && !isDragging) {
        const d = Math.hypot(pointerX - nd.sx, pointerY - nd.sy);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = nd;
        }
      }
    }
    hoveredNode = nearest;
    if (canvas.parentElement) {
      canvas.parentElement.style.cursor = hoveredNode ? "pointer" : (isDragging ? "grabbing" : "grab");
    }
    updateNodeTooltip();

    const focusNode = hoveredNode || starNodes.find((n) => n.key === selectedItemKey) || null;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Layer 1: Volumetric Multi-Color 3D Nebula Clouds
    lobes.forEach((lb) => {
      const isFocused = activeKey === "all" || activeKey === lb.key;
      const focusMul = isFocused ? 1 : 0.14;
      const coreP = project3D(lb.x, lb.y, lb.z, cosY, sinY, cosX, sinX, scale, cx, cy);
      lb._proj = coreP;

      lb.puffs.forEach((pf) => {
        const pr = project3D(lb.x + pf.dx, lb.y + pf.dy, lb.z + pf.dz, cosY, sinY, cosX, sinX, scale, cx, cy);
        const radPx = pf.r * scale * pr.p;
        const a = pf.alpha * focusMul;
        const grad = ctx.createRadialGradient(pr.sx, pr.sy, radPx * 0.05, pr.sx, pr.sy, radPx);
        grad.addColorStop(0.0, rgbStr(lb.pal.core, a * 1.4));
        grad.addColorStop(0.38, rgbStr(lb.pal.mid, a * 0.92));
        grad.addColorStop(0.75, rgbStr(lb.pal.deep, a * 0.36));
        grad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, radPx, 0, Math.PI * 2);
        ctx.fill();
      });

      const heartR = (8.5 + lb.share * 14) * coreP.p;
      const heartGrad = ctx.createRadialGradient(coreP.sx, coreP.sy, 0.5, coreP.sx, coreP.sy, heartR * 2.1);
      const ha = 0.54 * focusMul;
      heartGrad.addColorStop(0.0, rgbStr(lb.pal.core, ha));
      heartGrad.addColorStop(0.3, rgbStr(lb.pal.mid, ha * 0.72));
      heartGrad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = heartGrad;
      ctx.beginPath();
      ctx.arc(coreP.sx, coreP.sy, heartR * 2.1, 0, Math.PI * 2);
      ctx.fill();
    });

    // Layer 2: Organic Radial Supernova Tendrils
    for (let i = 0; i < radialRays.length; i++) {
      const ray = radialRays[i];
      const isFocused = activeKey === "all" || activeKey === ray.clusterKey;
      const p0 = project3D(ray.x0, ray.y0, ray.z0, cosY, sinY, cosX, sinX, scale, cx, cy);
      const pc = project3D(ray.cx, ray.cy, ray.cz, cosY, sinY, cosX, sinX, scale, cx, cy);
      const p1 = project3D(ray.x1, ray.y1, ray.z1, cosY, sinY, cosX, sinX, scale, cx, cy);

      const breathe = calmMode ? 1 : (0.82 + 0.18 * Math.sin(simTime * 0.025 + ray.pulsePhase));
      const depthFade = Math.max(0.32, Math.min(1, (p1.depth + 1.8) / 3.0));
      const a = ray.alpha * breathe * depthFade * (isFocused ? 0.90 : 0.11);

      const grad = ctx.createLinearGradient(p0.sx, p0.sy, p1.sx, p1.sy);
      grad.addColorStop(0.0, rgbStr(ray.pal.core, a * 1.12));
      grad.addColorStop(0.45, rgbStr(ray.pal.mid, a * 0.78));
      grad.addColorStop(1.0, rgbStr(ray.pal.deep, 0));

      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.quadraticCurveTo(pc.sx, pc.sy, p1.sx, p1.sy);
      ctx.strokeStyle = grad;
      ctx.lineWidth = ray.width * p0.p * (isFocused ? 1 : 0.65);
      ctx.stroke();
    }

    // Layer 3: Filamentous Micro-Star Nebula Dust
    for (let i = 0; i < nebulaDust.length; i++) {
      const pt = nebulaDust[i];
      const pr = project3D(pt.x, pt.y, pt.z, cosY, sinY, cosX, sinX, scale, cx, cy);
      const isFocused = activeKey === "all" || activeKey === pt.clusterKey;
      const depthNorm = Math.max(0.22, Math.min(1, (pr.depth + 1.8) / 3.0));
      const twinkle = calmMode ? 1 : (0.80 + 0.20 * Math.sin(simTime * 0.04 + pt.twinklePhase));
      const a = pt.alpha * depthNorm * twinkle * (isFocused ? 0.90 : 0.12);
      const r = pt.size * pr.p * (isFocused ? 0.90 : 0.65);
      const col = lerpRgb(pt.pal.mid, pt.pal.core, Math.min(1, pt.heat * 0.85));

      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = rgbStr(col, a);
      ctx.fill();
    }

    // Layer 4: Real Cross-Link & Multi-Tag Constellation Bridges
    for (let i = 0; i < constEdges.length; i++) {
      const edge = constEdges[i];
      const a = edge.a;
      const b = edge.b;
      const touchesFocus = focusNode && (a.key === focusNode.key || b.key === focusNode.key);
      const clusterOk = activeKey === "all" || a.clusterKey === activeKey || b.clusterKey === activeKey;

      let alpha = edge.crossLobe ? 0.22 : 0.14;
      if (focusNode) alpha = touchesFocus ? 0.80 : 0.04;
      else if (!clusterOk) alpha = 0.04;

      const mx = (a.sx + b.sx) * 0.5;
      const my = (a.sy + b.sy) * 0.5;
      const cpx = mx + (cx - mx) * 0.18;
      const cpy = my + (cy - my) * 0.18;

      const grad = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy);
      grad.addColorStop(0, rgbStr(a.pal.mid, alpha));
      grad.addColorStop(0.5, `rgba(240, 246, 255, ${(alpha * 0.82).toFixed(3)})`);
      grad.addColorStop(1, rgbStr(b.pal.mid, alpha));

      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.quadraticCurveTo(cpx, cpy, b.sx, b.sy);
      ctx.strokeStyle = grad;
      ctx.lineWidth = touchesFocus ? 1.35 : (edge.crossLobe ? 0.9 : 0.7);
      ctx.stroke();

      if (!calmMode && (touchesFocus || (edge.crossLobe && !focusNode && clusterOk))) {
        const t = ((simTime * 0.0045 + edge.phase) % 1);
        const omt = 1 - t;
        const px = omt * omt * a.sx + 2 * omt * t * cpx + t * t * b.sx;
        const py = omt * omt * a.sy + 2 * omt * t * cpy + t * t * b.sy;
        ctx.beginPath();
        ctx.arc(px, py, touchesFocus ? 2.1 : 1.4, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(a.pal.core, touchesFocus ? 0.92 : 0.56);
        ctx.fill();
      }
    }

    ctx.restore();

    // Layer 5: Interactive Real-Data Stars
    const sortedStars = starNodes.slice().sort((a, b) => a.depth - b.depth);
    const pulseWave = calmMode ? 0.5 : (0.5 + 0.5 * Math.sin(simTime * 0.06));

    for (let i = 0; i < sortedStars.length; i++) {
      const nd = sortedStars[i];
      const isClusterFocused = activeKey === "all" || activeKey === nd.clusterKey;
      const isHovered = hoveredNode && hoveredNode.key === nd.key;
      const isSelected = selectedItemKey && selectedItemKey === nd.key;
      const isRelated = focusNode && areNodesRelated(focusNode, nd);
      const dimmed = !isClusterFocused || (focusNode && !isHovered && !isSelected && !isRelated);

      const depthAlpha = Math.max(0.55, Math.min(1, (nd.depth + 1.6) / 2.4));
      const alpha = dimmed ? 0.22 : depthAlpha;
      const baseSize = (nd.actionNeeded ? 4.3 : 3.3) * Math.max(0.82, Math.min(1.16, nd.p));
      const sz = (isHovered || isSelected) ? baseSize + 1.8 : baseSize;

      const coreCol = rgbStr(nd.pal.core, alpha);
      const ringCol = rgbStr(nd.pal.mid, alpha);

      ctx.save();
      ctx.translate(nd.sx, nd.sy);

      if ((nd.actionNeeded || isHovered || isSelected) && !dimmed) {
        const flareLen = sz * (isHovered || isSelected ? 3.4 : 2.3);
        ctx.strokeStyle = rgbStr(nd.pal.core, alpha * 0.55);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-flareLen, 0);
        ctx.lineTo(flareLen, 0);
        ctx.moveTo(0, -flareLen);
        ctx.lineTo(0, flareLen);
        ctx.stroke();
      }

      if (nd.actionNeeded && !dimmed) {
        ctx.beginPath();
        ctx.arc(0, 0, sz + 3.0 + pulseWave * 2.4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 146, 60, ${(0.56 - pulseWave * 0.26).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }

      if (isHovered || isSelected) {
        ctx.beginPath();
        ctx.arc(0, 0, sz + 5.4, 0, Math.PI * 2);
        ctx.strokeStyle = rgbStr(nd.pal.core, 0.92);
        ctx.lineWidth = 1.15;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(0, 0, sz + 1.1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(2, 5, 14, ${(alpha * 0.82).toFixed(3)})`;
      ctx.fill();

      if (nd.source === "obsidian") {
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.15);
        ctx.lineTo(sz * 1.15, 0);
        ctx.lineTo(0, sz * 1.15);
        ctx.lineTo(-sz * 1.15, 0);
        ctx.closePath();
        ctx.fillStyle = coreCol;
        ctx.fill();
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (nd.source === "teams") {
        ctx.beginPath();
        ctx.arc(0, 0, sz * 1.05, 0, Math.PI * 2);
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.46, 0, Math.PI * 2);
        ctx.fillStyle = coreCol;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.92, 0, Math.PI * 2);
        ctx.fillStyle = coreCol;
        ctx.fill();
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      ctx.restore();
    }

    // Layer 6: Show ONLY ONE floating cluster label at a time (大道至簡!)
    // Priority: none while star tooltip is open > hovered legend/lobe > locked cluster > frontmost 3D lobe
    hoveredLobeKey = null;
    if (isPointerInside && !isDragging && !hoveredNode) {
      let bestD = 76;
      lobes.forEach((lb) => {
        if (!lb._proj) return;
        const d = Math.hypot(pointerX - lb._proj.sx, pointerY - lb._proj.sy);
        if (d < bestD) {
          bestD = d;
          hoveredLobeKey = lb.key;
        }
      });
    }

    // Track frontmost lobe with subtle depth hysteresis so the single ambient label transitions smoothly
    let bestFront = lobes[0] || null;
    let currentFront = lobes.find((l) => l.key === frontmostLobeKey) || null;
    lobes.forEach((lb) => {
      if (lb._proj && (!bestFront || !bestFront._proj || lb._proj.depth > bestFront._proj.depth)) {
        bestFront = lb;
      }
    });
    if (bestFront && bestFront._proj) {
      if (!currentFront || !currentFront._proj || bestFront._proj.depth > currentFront._proj.depth + 0.14) {
        frontmostLobeKey = bestFront.key;
      }
    }

    let visibleLabelKey = null;
    if (!hoveredNode) {
      if (externalHoverKey) visibleLabelKey = externalHoverKey;
      else if (hoveredLobeKey) visibleLabelKey = hoveredLobeKey;
      else if (activeKey !== "all") visibleLabelKey = activeKey;
      else visibleLabelKey = frontmostLobeKey;
    }

    lobes.forEach((lb) => {
      const btn = lb.cluster._el;
      if (!btn || !lb._proj) return;
      const isShown = lb.key === visibleLabelKey;
      btn.classList.toggle("is-callout-hidden", !isShown);
      if (!isShown) return;

      const vx = lb._proj.sx - cx;
      const vy = lb._proj.sy - cy;
      const dist = Math.hypot(vx, vy) || 1;
      const x = Math.max(70, Math.min(width - 70, lb._proj.sx + (vx / dist) * 28));
      const y = Math.max(24, Math.min(height - 38, lb._proj.sy + (vy / dist) * 22));
      btn.style.left = `${x.toFixed(1)}px`;
      btn.style.top = `${y.toFixed(1)}px`;
    });
  }

  function renderProportionUI() {
    if (!propBarEl || !legendEl) return;
    propBarEl.innerHTML = "";
    legendEl.innerHTML = "";

    const sum = clusters.reduce((s, c) => s + c.count, 0) || 1;
    clusters.forEach((c, idx) => {
      const pct = Math.round((c.count / sum) * 100);
      const isDim = activeKey !== "all" && activeKey !== c.key;
      const pal = c._palette || resolvePalette(c.accent, idx);

      const seg = document.createElement("div");
      seg.className = `prop-seg${isDim ? " is-dimmed" : ""}`;
      seg.style.width = `${Math.max(pct, 5)}%`;
      seg.style.background = `linear-gradient(90deg, ${pal.gradStart}, ${pal.gradEnd})`;
      seg.title = `${c.label}：${c.count} 筆 (${pct}%)`;
      seg.addEventListener("click", () => selectCluster(c.key));
      propBarEl.appendChild(seg);

      const leg = document.createElement("span");
      leg.className = `legend-item${isDim ? " is-dimmed" : ""}`;
      leg.innerHTML = `<span class="legend-dot" style="background:${pal.hex};box-shadow:0 0 6px ${pal.hex}66;"></span>${escapeHtml(c.label)} <strong>${pct}%</strong>`;
      leg.addEventListener("click", () => selectCluster(c.key));
      leg.addEventListener("mouseenter", () => {
        externalHoverKey = c.key;
        if (onClusterHover) onClusterHover(c);
        if (calmMode) draw();
      });
      leg.addEventListener("mouseleave", () => {
        externalHoverKey = null;
        if (onClusterHover) onClusterHover(null);
        if (calmMode) draw();
      });
      legendEl.appendChild(leg);
    });

    const modeLabels = {
      thread: "脈絡星雲",
      folder: "Obsidian 分組",
      tag: "屬性標籤",
      source: "來源星雲"
    };
    if (summaryEl) {
      summaryEl.textContent = `${clusters.length} ${modeLabels[mode] || "星雲"} · ${totalItems} 星點`;
    }
    if (readoutEl) {
      const activeCluster = clusters.find((c) => c.key === activeKey);
      readoutEl.textContent = activeCluster
        ? `聚焦：${activeCluster.label}（${activeCluster.count} 筆） · 拖曳旋轉 3D 視角`
        : `◆ 筆記  ● 信件  ◎ Teams · 拖曳旋轉 · 點擊星點檢視詳情`;
    }
  }

  function renderCalloutNodes() {
    if (!calloutsEl) return;
    calloutsEl.innerHTML = "";
    const sum = clusters.reduce((s, c) => s + c.count, 0) || 1;

    clusters.forEach((c, idx) => {
      const pct = Math.round((c.count / sum) * 100);
      const pal = c._palette || resolvePalette(c.accent, idx);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `torus-callout${activeKey === c.key ? " is-active" : ""}`;
      btn.dataset.clusterKey = c.key;
      btn.style.setProperty("--cluster-color", pal.hex);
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
    clusters = (newClusters || []).map((c, idx) => {
      const pal = resolvePalette(c.accent, idx);
      return { ...c, colorHex: pal.hex, _palette: pal };
    });
    rawItems = (stats && Array.isArray(stats.items)) ? stats.items.slice() : [];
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
    if (["thread", "folder", "tag", "source"].includes(nextMode)) {
      mode = nextMode;
    } else {
      mode = "thread";
    }
  }

  function setActiveCluster(key) {
    activeKey = key || "all";
    renderProportionUI();
    updateCalloutActiveClass();
    if (calmMode) draw();
  }

  function setSelectedItem(itemKey) {
    selectedItemKey = itemKey || null;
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

  const viewport = canvas.parentElement;
  if (viewport) {
    canvas.addEventListener("mousedown", (e) => {
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });

    window.addEventListener("mousemove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) dragMoved = true;
      rotY += dx * 0.008;
      rotX = Math.max(-1.1, Math.min(1.1, rotX + dy * 0.008));
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      if (calmMode) draw();
    });

    window.addEventListener("mouseup", () => {
      isDragging = false;
    });

    viewport.addEventListener("mousemove", (e) => {
      const rect = viewport.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
      isPointerInside = true;

      if (!calmMode && !isDragging) {
        const nx = pointerX / Math.max(rect.width, 1) - 0.5;
        const ny = pointerY / Math.max(rect.height, 1) - 0.5;
        targetTiltY = nx * 0.32;
        targetTiltX = ny * 0.24;
      } else if (calmMode) {
        draw();
      }
    });

    viewport.addEventListener("mouseleave", () => {
      isPointerInside = false;
      hoveredNode = null;
      hoveredLobeKey = null;
      targetTiltX = 0;
      targetTiltY = 0;
      updateNodeTooltip();
      if (calmMode) draw();
    });

    canvas.addEventListener("click", () => {
      if (!dragMoved && hoveredNode && onNodeSelect) {
        onNodeSelect(hoveredNode.key);
      }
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
    setSelectedItem,
    setCalmMode,
    getActiveCluster: () => activeKey,
    onSelect: (fn) => { onClusterSelect = fn; },
    onHover: (fn) => { onClusterHover = fn; },
    onNodeSelect: (fn) => { onNodeSelect = fn; }
  };
})();
