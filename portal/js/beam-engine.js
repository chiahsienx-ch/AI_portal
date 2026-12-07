/* ============================================================================
   beam-engine.js — Understated 45° PCB Circuit-Board Connection Engine
   - Strictly real-data-matched edges only (shared thread, shared tags, or exact source)
   - Never draws arbitrary fallback lines when no genuine match exists
   - Orthogonal + 45° chamfered routing with slow traveling sparks (calcMode="linear")
   ============================================================================ */
(function () {
  const svg = document.getElementById("beam-svg");
  if (!svg) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  let calmMode = false;
  let pinnedTarget = null;
  let currentHover = null;
  let allLinkTiles = [];
  let allCards = [];

  function clearSvg() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    }
    return el;
  }

  function ensureDefs() {
    const defs = createSvgEl("defs");

    const filter = createSvgEl("filter", {
      id: "pcb-glow",
      x: "-20%", y: "-20%", width: "140%", height: "140%"
    });
    filter.appendChild(createSvgEl("feGaussianBlur", { stdDeviation: "2.2", result: "blur" }));
    const merge = createSvgEl("feMerge");
    merge.appendChild(createSvgEl("feMergeNode", { in: "blur" }));
    merge.appendChild(createSvgEl("feMergeNode", { in: "SourceGraphic" }));
    filter.appendChild(merge);
    defs.appendChild(filter);
    svg.appendChild(defs);
  }

  function getEdgePoint(el, side) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    if (side === "left") return { x: r.left, y: r.top + r.height * 0.5 };
    if (side === "right") return { x: r.right, y: r.top + r.height * 0.5 };
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
  }

  /**
   * Builds a clean orthogonal + 45-degree chamfered PCB trace between two points.
   */
  function buildPcbPath(x1, y1, x2, y2, laneOffset) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dirX = dx >= 0 ? 1 : -1;
    const dirY = dy >= 0 ? 1 : -1;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (absDy < 6) {
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }

    const chamfer = Math.min(absDy, Math.max(10, absDx * 0.38), 26);
    const midX = x1 + dx * 0.5 + (laneOffset || 0);
    const turn1X = midX - dirX * (chamfer * 0.5);
    const turn2X = midX + dirX * (chamfer * 0.5);
    const cornerY = y1 + dirY * Math.min(absDy, chamfer);

    if (absDy <= chamfer + 2) {
      return [
        `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
        `L ${turn1X.toFixed(1)} ${y1.toFixed(1)}`,
        `L ${turn2X.toFixed(1)} ${y2.toFixed(1)}`,
        `L ${x2.toFixed(1)} ${y2.toFixed(1)}`
      ].join(" ");
    }

    return [
      `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
      `L ${turn1X.toFixed(1)} ${y1.toFixed(1)}`,
      `L ${midX.toFixed(1)} ${cornerY.toFixed(1)}`,
      `L ${midX.toFixed(1)} ${(y2 - dirY * chamfer * 0.5).toFixed(1)}`,
      `L ${turn2X.toFixed(1)} ${y2.toFixed(1)}`,
      `L ${x2.toFixed(1)} ${y2.toFixed(1)}`
    ].join(" ");
  }

  function resolveTraceColors(accent) {
    if (accent && String(accent).startsWith("#")) {
      return { color: accent, glowColor: accent, sparkColor: "#eef6ff" };
    }
    if (accent === "orange") {
      return { color: "#fb923c", glowColor: "#e8732a", sparkColor: "#ffd8b8" };
    }
    return { color: "#60a5fa", glowColor: "#4f8ef7", sparkColor: "#d4e7ff" };
  }

  function drawTrace(x1, y1, x2, y2, accent, opts) {
    const { color, glowColor, sparkColor } = resolveTraceColors(accent);
    const laneOffset = (opts && opts.laneOffset) || 0;
    const d = buildPcbPath(x1, y1, x2, y2, laneOffset);
    const pathId = `pcb-p-${Math.random().toString(36).slice(2, 9)}`;

    // Soft halo trace
    svg.appendChild(createSvgEl("path", {
      d,
      class: "pcb-trace-glow",
      stroke: glowColor,
      "stroke-width": "3.4",
      filter: "url(#pcb-glow)"
    }));

    // Crisp hairline core
    svg.appendChild(createSvgEl("path", {
      id: pathId,
      d,
      class: "pcb-trace-core",
      stroke: color,
      "stroke-width": "1.25",
      "stroke-dasharray": opts && opts.dashed ? "4 4" : "none"
    }));

    // Endpoint via pads
    [
      { x: x1, y: y1 },
      { x: x2, y: y2 }
    ].forEach((pt) => {
      svg.appendChild(createSvgEl("circle", {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: "3.2",
        class: "pcb-via-outer",
        stroke: color
      }));
      svg.appendChild(createSvgEl("circle", {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: "1.3",
        class: "pcb-via-inner",
        fill: color
      }));
    });

    // Slow understated traveling signal spark (Safari/WebKit compatible calcMode="linear")
    if (!calmMode) {
      const spark = createSvgEl("circle", {
        r: "2.3",
        fill: sparkColor,
        filter: "url(#pcb-glow)"
      });
      const motion = createSvgEl("animateMotion", {
        dur: `${(opts && opts.dur) || 3.4}s`,
        repeatCount: "indefinite",
        calcMode: "linear",
        keyPoints: opts && opts.reverse ? "1;0" : "0;1",
        keyTimes: "0;1"
      });
      const mpath = createSvgEl("mpath");
      mpath.setAttributeNS("http://www.w3.org/1999/xlink", "href", `#${pathId}`);
      mpath.setAttribute("href", `#${pathId}`);
      motion.appendChild(mpath);
      spark.appendChild(motion);
      svg.appendChild(spark);
    }
  }

  function parseMeta(el) {
    const thread = (el.dataset.thread || "").trim().toLowerCase();
    const source = (el.dataset.source || "").trim().toLowerCase();
    const folder = (el.dataset.folder || "").trim().toLowerCase();
    const tags = (el.dataset.tags || "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const accent = el.dataset.accent || (thread === "q4-release" ? "blue" : "orange");
    return { thread, source, folder, tags, accent };
  }

  function hasGenuineMatch(a, b) {
    if (a.thread && b.thread && a.thread === b.thread) return true;
    if (a.tags.length && b.tags.length) {
      for (let i = 0; i < a.tags.length; i++) {
        if (b.tags.includes(a.tags[i])) return true;
      }
    }
    // Exact source-tag affinity (e.g., Outlook tile tagged "email" matches email items)
    if (a.source && b.tags.includes(a.source)) return true;
    if (b.source && a.tags.includes(b.source)) return true;
    return false;
  }

  function isVisibleInViewport(el) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    return r.bottom > 48 && r.top < window.innerHeight - 36;
  }

  function resetHighlights() {
    document.querySelectorAll(".is-beam-active, .is-dimmed").forEach((el) => {
      el.classList.remove("is-beam-active", "is-dimmed");
    });
  }

  function drawForElement(targetEl) {
    clearSvg();
    resetHighlights();
    if (!targetEl || window.innerWidth <= 1140) return;

    ensureDefs();
    const targetMeta = parseMeta(targetEl);
    const isLink = targetEl.classList.contains("link-tile");
    const torusPanel = document.getElementById("torus-panel");

    allLinkTiles = Array.from(document.querySelectorAll(".link-tile")).filter(isVisibleInViewport);
    allCards = Array.from(document.querySelectorAll(".brief-bullet, .pulse-card, .stream-card")).filter(isVisibleInViewport);

    const matchedNodes = [];

    if (isLink) {
      // Link tile hovered/focused -> connect to Torus (if matched) + genuinely matched Pulse/Stream cards
      const isLeftRail = Boolean(targetEl.closest(".rail-left"));
      const srcPt = getEdgePoint(targetEl, isLeftRail ? "right" : "left");
      if (!srcPt) return;

      targetEl.classList.add("is-beam-active");

      allCards.forEach((card) => {
        if (hasGenuineMatch(targetMeta, parseMeta(card))) {
          matchedNodes.push(card);
        }
      });

      // Dim unmatched cards subtly so real relations pop cleanly
      if (matchedNodes.length > 0) {
        allCards.forEach((c) => {
          if (matchedNodes.includes(c)) c.classList.add("is-beam-active");
          else c.classList.add("is-dimmed");
        });
      }

      if (isLeftRail && torusPanel && matchedNodes.length > 0) {
        // Left rail routes cleanly into Torus left edge, then Torus right edge fans out to matched cards
        const torusLeft = getEdgePoint(torusPanel, "left");
        const torusRight = getEdgePoint(torusPanel, "right");
        if (torusLeft) {
          drawTrace(srcPt.x, srcPt.y, torusLeft.x, srcPt.y, targetMeta.accent, { dur: 3.2 });
        }
        if (torusRight) {
          matchedNodes.slice(0, 5).forEach((card, idx) => {
            const dstPt = getEdgePoint(card, "left");
            if (dstPt) {
              drawTrace(torusRight.x, dstPt.y, dstPt.x, dstPt.y, targetMeta.accent, {
                laneOffset: (idx - 2) * 3,
                dur: 3.6 + idx * 0.35
              });
            }
          });
        }
      } else {
        // Right rail connects directly to matched cards on the right column
        matchedNodes.slice(0, 6).forEach((card, idx) => {
          const dstPt = getEdgePoint(card, "right");
          if (dstPt) {
            drawTrace(srcPt.x, srcPt.y, dstPt.x, dstPt.y, targetMeta.accent, {
              laneOffset: (idx - 2) * 4,
              dur: 3.4 + idx * 0.3,
              reverse: false
            });
          }
        });
      }
    } else {
      // Pulse card or Stream card focused -> connect left to Torus + right to genuinely matched Right Rail links
      targetEl.classList.add("is-beam-active");
      const cardLeft = getEdgePoint(targetEl, "left");
      const cardRight = getEdgePoint(targetEl, "right");

      if (torusPanel && cardLeft) {
        const torusRight = getEdgePoint(torusPanel, "right");
        if (torusRight) {
          const torusAnchorY = Math.max(
            torusPanel.getBoundingClientRect().top + 54,
            Math.min(torusPanel.getBoundingClientRect().bottom - 54, cardLeft.y)
          );
          drawTrace(torusRight.x, torusAnchorY, cardLeft.x, cardLeft.y, targetMeta.accent, { dur: 3.1 });
        }
      }

      // Connect to genuinely matched Left & Right Rail tools
      const matchedLinks = allLinkTiles.filter((tile) => hasGenuineMatch(targetMeta, parseMeta(tile)));
      allLinkTiles.forEach((tile) => {
        if (matchedLinks.includes(tile)) tile.classList.add("is-beam-active");
        else tile.classList.add("is-dimmed");
      });

      const rightMatched = matchedLinks.filter((t) => t.closest(".rail-right"));
      const leftMatched = matchedLinks.filter((t) => t.closest(".rail-left"));

      if (cardRight) {
        rightMatched.slice(0, 4).forEach((tile, idx) => {
          const dstPt = getEdgePoint(tile, "left");
          if (dstPt) {
            drawTrace(cardRight.x, cardRight.y, dstPt.x, dstPt.y, targetMeta.accent, {
              laneOffset: (idx - 1) * 4,
              dur: 3.5 + idx * 0.3
            });
          }
        });
      }

      if (torusPanel && leftMatched.length) {
        const torusLeft = getEdgePoint(torusPanel, "left");
        leftMatched.slice(0, 4).forEach((tile, idx) => {
          const srcPt = getEdgePoint(tile, "right");
          if (srcPt && torusLeft) {
            drawTrace(srcPt.x, srcPt.y, torusLeft.x, srcPt.y, targetMeta.accent, {
              laneOffset: (idx - 1) * 4,
              dur: 3.6 + idx * 0.3
            });
          }
        });
      }
    }
  }

  /**
   * Draws real-data cables from the Knowledge Torus to matching Pulse/Stream cards & Rails
   * when hovering/selecting a cluster in the Torus.
   */
  function drawForCluster(cluster) {
    clearSvg();
    resetHighlights();
    if (!cluster || window.innerWidth <= 1140) return;

    const torusPanel = document.getElementById("torus-panel");
    if (!torusPanel) return;
    ensureDefs();

    const torusRect = torusPanel.getBoundingClientRect();
    const torusRightX = torusRect.right;
    const torusLeftX = torusRect.left;
    const torusMidY = torusRect.top + torusRect.height * 0.5;
    const key = String(cluster.key || "").toLowerCase();
    const kind = cluster.kind || "thread";
    const traceColor = cluster.colorHex || cluster.accent || "blue";

    const cards = Array.from(document.querySelectorAll(".brief-bullet, .pulse-card, .stream-card")).filter(isVisibleInViewport);
    const links = Array.from(document.querySelectorAll(".link-tile")).filter(isVisibleInViewport);

    const matchedCards = cards.filter((c) => {
      const m = parseMeta(c);
      if (kind === "source") return m.source === key;
      if (kind === "tag") return m.tags.includes(key);
      if (kind === "folder") return m.source === "obsidian" && (m.folder === key || m.folder.startsWith(key + "/"));
      return m.thread === key;
    });

    const matchedLinks = links.filter((l) => {
      const m = parseMeta(l);
      if (kind === "source" || kind === "tag") return m.tags.includes(key);
      if (kind === "folder") return m.tags.includes("obsidian") || m.tags.some((tg) => key.includes(tg));
      return m.thread === key;
    });

    cards.forEach((c) => {
      if (matchedCards.includes(c)) c.classList.add("is-beam-active");
      else if (matchedCards.length) c.classList.add("is-dimmed");
    });
    links.forEach((l) => {
      if (matchedLinks.includes(l)) l.classList.add("is-beam-active");
      else if (matchedLinks.length) l.classList.add("is-dimmed");
    });

    matchedCards.slice(0, 5).forEach((card, idx) => {
      const dst = getEdgePoint(card, "left");
      if (dst) {
        drawTrace(torusRightX, torusMidY + (idx - 2) * 14, dst.x, dst.y, traceColor, {
          laneOffset: (idx - 2) * 3,
          dur: 3.3 + idx * 0.25
        });
      }
    });

    matchedLinks.filter((l) => l.closest(".rail-left")).slice(0, 4).forEach((tile, idx) => {
      const src = getEdgePoint(tile, "right");
      if (src) {
        drawTrace(src.x, src.y, torusLeftX, src.y, traceColor, {
          laneOffset: (idx - 1) * 3,
          dur: 3.6 + idx * 0.25
        });
      }
    });
  }

  function hoverElement(el) {
    currentHover = el;
    if (el) {
      drawForElement(el);
    } else if (pinnedTarget && document.body.contains(pinnedTarget)) {
      drawForElement(pinnedTarget);
    } else {
      clearSvg();
      resetHighlights();
    }
  }

  function pinElement(el) {
    pinnedTarget = el || null;
    if (pinnedTarget) {
      drawForElement(pinnedTarget);
    } else {
      clearSvg();
      resetHighlights();
    }
  }

  function redraw() {
    if (currentHover && document.body.contains(currentHover)) {
      drawForElement(currentHover);
    } else if (pinnedTarget && document.body.contains(pinnedTarget)) {
      drawForElement(pinnedTarget);
    } else {
      clearSvg();
    }
  }

  function setCalmMode(enabled) {
    calmMode = Boolean(enabled);
    redraw();
  }

  window.addEventListener("resize", redraw);
  document.addEventListener("scroll", redraw, true);

  window.BeamEngine = {
    hoverElement,
    pinElement,
    drawForCluster,
    clear: () => {
      currentHover = null;
      pinnedTarget = null;
      clearSvg();
      resetHighlights();
    },
    redraw,
    setCalmMode
  };
})();
