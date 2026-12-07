/* ============================================================================
   app.js — ORBITAL // WORKSPACE V2.0 Main Cockpit Controller
   100% Real-Data-Driven · Zero External Dependencies · Intranet-Only Safe
   ============================================================================ */
(function () {
  const state = {
    data: null,
    mode: "preview",
    activeThread: "all",
    activeFolder: "all",
    activeTag: "all",
    sourceFilter: "all", // all | obsidian | email | teams | action
    searchQuery: "",
    torusMode: "thread", // thread | folder | tag | source
    selectedKey: null,   // "obsidian:obs-001"
    dockExpanded: false,
    dockTab: "detail",   // detail | chat | ingest
    activeEditionId: null,
    calmMode: false,
    chatHistory: [],
    recentDiffs: []
  };

  const ICON_MAP = {
    mail: "✉",
    teams: "◈",
    note: "❖",
    spark: "✦",
    shield: "⛨",
    board: "▦",
    rocket: "▲",
    pulse: "◉",
    book: "▤",
    layers: "❐"
  };

  // DOM References
  const el = {
    clock: document.getElementById("live-clock"),
    envBadge: document.getElementById("env-badge"),
    demoHint: document.getElementById("demo-hint"),
    kpiTotal: document.getElementById("kpi-total"),
    kpiAction: document.getElementById("kpi-action"),
    kpiLinks: document.getElementById("kpi-links"),
    searchInput: document.getElementById("global-search"),
    pollDot: document.getElementById("poll-dot"),
    pollSelect: document.getElementById("poll-interval"),
    btnMotion: document.getElementById("btn-motion"),
    btnSync: document.getElementById("btn-sync"),

    railLeftTitle: document.getElementById("rail-left-title"),
    railLeftLinks: document.getElementById("rail-left-links"),
    railRightTitle: document.getElementById("rail-right-title"),
    railRightLinks: document.getElementById("rail-right-links"),

    briefCountdown: document.getElementById("brief-countdown"),
    pulseMemory: document.getElementById("pulse-memory-count"),
    pulseModel: document.getElementById("pulse-model"),
    btnRestoreDismissed: document.getElementById("btn-restore-dismissed"),
    btnRefreshBrief: document.getElementById("btn-refresh-brief"),
    btnSaveEdition: document.getElementById("btn-save-edition"),
    btnOpenChat: document.getElementById("btn-open-chat"),
    btnOpenIngest: document.getElementById("btn-open-ingest"),
    editionTabs: document.getElementById("edition-tabs"),
    editionStats: document.getElementById("edition-source-stats"),
    editionSummary: document.getElementById("edition-summary"),
    editionBullets: document.getElementById("edition-bullets"),
    pulseCardsGrid: document.getElementById("pulse-cards-grid"),

    streamCount: document.getElementById("stream-count"),
    sourceFilters: document.getElementById("source-filters"),
    threadOrbitBar: document.getElementById("thread-orbit-bar"),
    streamList: document.getElementById("stream-list"),

    bottomDock: document.getElementById("bottom-dock"),
    dockStatusText: document.getElementById("dock-status-text"),
    lastSyncLabel: document.getElementById("last-sync-label"),
    btnDockToggle: document.getElementById("btn-dock-toggle"),
    detailContent: document.getElementById("detail-content"),

    chatBriefText: document.getElementById("chat-brief-text"),
    chatPriorities: document.getElementById("chat-priorities"),
    chatMessages: document.getElementById("chat-messages"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),

    formIngest: document.getElementById("form-ingest"),
    ingestTarget: document.getElementById("ingest-target"),
    ingestThread: document.getElementById("ingest-thread"),
    ingestTitle: document.getElementById("ingest-title"),
    ingestSender: document.getElementById("ingest-sender"),
    ingestRaw: document.getElementById("ingest-raw"),
    ingestFeedback: document.getElementById("ingest-feedback"),

    formObsidian: document.getElementById("form-obsidian"),
    obsTarget: document.getElementById("obs-target"),
    obsThread: document.getElementById("obs-thread"),
    obsTitle: document.getElementById("obs-title"),
    obsDetails: document.getElementById("obs-details"),
    obsFeedback: document.getElementById("obs-feedback"),

    toast: document.getElementById("toast")
  };

  // =========================================================================
  // Utilities
  // =========================================================================
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let toastTimer = null;
  function showToast(msg, accent) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.toggle("is-orange", accent === "orange");
    el.toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 3200);
  }

  function formatShortTime(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).slice(11, 16);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getTodayKey() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `orbital_dismissed_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function getDismissedIds() {
    try {
      const raw = localStorage.getItem(getTodayKey());
      return raw ? JSON.parse(raw) : [];
    } catch (_err) {
      return [];
    }
  }

  function saveDismissedIds(ids) {
    try {
      localStorage.setItem(getTodayKey(), JSON.stringify(ids));
    } catch (_err) {
      // ignore storage errors
    }
  }

  function getThreadMeta(threadId) {
    const list = (state.data && state.data.meta && state.data.meta.threads) || [];
    return list.find((t) => t.id === threadId) || {
      id: threadId || "general",
      label: threadId || "一般事項",
      accent: "blue"
    };
  }

  // Normalize all items from Obsidian, Email, Teams into a single real-data array
  function getUnifiedItems() {
    if (!state.data) return [];
    const out = [];

    const obsItems = (state.data.obsidian && state.data.obsidian.items) || [];
    obsItems.forEach((it) => {
      const openTasks = (it.tasks || []).filter((t) => !t.done).length;
      out.push({
        key: `obsidian:${it.id}`,
        id: it.id,
        source: "obsidian",
        sourceLabel: "❖ 筆記",
        title: it.title || "未命名筆記",
        summary: it.summary || "",
        body: it.content || it.summary || "",
        folder: it.folder || "Vault",
        metaText: it.folder || "Obsidian",
        timestamp: it.updatedAt || "",
        thread: it.thread || "",
        tags: it.tags || [],
        wikiLinks: it.wikiLinks || [],
        tasks: it.tasks || [],
        actionNeeded: openTasks > 0,
        actionLabel: openTasks > 0 ? `${openTasks} 待辦` : "",
        pinned: Boolean(it.pinned),
        url: it.url || "",
        raw: it
      });
    });

    const mailItems = (state.data.email && state.data.email.items) || [];
    mailItems.forEach((it) => {
      out.push({
        key: `email:${it.id}`,
        id: it.id,
        source: "email",
        sourceLabel: "✉ MAIL",
        title: it.subject || "（無主旨）",
        summary: it.summary || "",
        body: it.body || it.summary || "",
        metaText: it.sender || "Email",
        timestamp: it.receivedAt || "",
        thread: it.thread || "",
        tags: it.tags || [],
        wikiLinks: [],
        tasks: [],
        actionNeeded: Boolean(it.actionRequired || it.priority === "high"),
        actionLabel: it.actionRequired ? "需回覆" : (it.unread ? "未讀" : ""),
        unread: Boolean(it.unread),
        url: it.url || "",
        raw: it
      });
    });

    const teamsItems = (state.data.teams && state.data.teams.items) || [];
    teamsItems.forEach((it) => {
      out.push({
        key: `teams:${it.id}`,
        id: it.id,
        source: "teams",
        sourceLabel: "◈ TEAMS",
        title: `${it.channel || "Teams"} · ${it.sender || ""}`,
        summary: it.summary || "",
        body: it.summary || "",
        metaText: it.sender || "Teams",
        timestamp: it.timestamp || "",
        thread: it.thread || "",
        tags: it.tags || [],
        wikiLinks: [],
        tasks: [],
        actionNeeded: Boolean(it.mentionedMe),
        actionLabel: it.mentionedMe ? "@提及" : "",
        url: it.url || "",
        raw: it
      });
    });

    // Sort by action priority + timestamp desc
    out.sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime() || 0;
      const tb = new Date(b.timestamp || 0).getTime() || 0;
      return tb - ta;
    });

    return out;
  }

  function getAllLinks() {
    const cats = (state.data && state.data.links && state.data.links.categories) || [];
    const list = [];
    cats.forEach((c) => {
      (c.items || []).forEach((it) => list.push({ ...it, categoryId: c.id, rail: c.rail || "left" }));
    });
    return list;
  }

  // Count real genuine connections between unified items & links
  function countRealRelations(items, links) {
    let count = 0;
    items.forEach((it) => {
      const itTags = (it.tags || []).map((t) => t.toLowerCase());
      links.forEach((lk) => {
        const lkTags = (lk.tags || []).map((t) => t.toLowerCase());
        const sameThread = it.thread && lk.thread && it.thread === lk.thread;
        const sharedTag = itTags.some((t) => lkTags.includes(t)) || lkTags.includes(it.source);
        if (sameThread || sharedTag) count++;
      });
      count += (it.wikiLinks || []).length;
    });
    return count;
  }

  // =========================================================================
  // Rendering: Top KPIs & Status
  // =========================================================================
  function renderTopStatus(items, links) {
    if (el.envBadge) {
      const isLive = state.mode === "live";
      el.envBadge.textContent = isLive ? "LIVE" : "PREVIEW";
      el.envBadge.classList.toggle("is-live", isLive);
      el.envBadge.classList.toggle("is-preview", !isLive);
    }

    if (el.demoHint) {
      const obsStatus = state.data && state.data.obsidian && state.data.obsidian.status;
      const showDemoBanner = state.mode === "live" && obsStatus === "demo";
      el.demoHint.classList.toggle("is-hidden", !showDemoBanner);
    }

    const openTasks = items.reduce((s, it) => s + (it.tasks || []).filter((t) => !t.done).length, 0);
    const mailActions = items.filter((it) => it.source === "email" && it.actionNeeded).length;
    const teamsMentions = items.filter((it) => it.source === "teams" && it.actionNeeded).length;
    const totalActions = openTasks + mailActions + teamsMentions;
    const totalRelations = countRealRelations(items, links);

    if (el.kpiTotal) el.kpiTotal.textContent = String(items.length);
    if (el.kpiAction) el.kpiAction.textContent = String(totalActions);
    if (el.kpiLinks) el.kpiLinks.textContent = String(totalRelations);

    if (el.lastSyncLabel) {
      const syncTs = (state.data && state.data.meta && state.data.meta.lastFullSync) || "";
      el.lastSyncLabel.textContent = syncTs ? `上次同步 ${formatShortTime(syncTs)}` : "本機預覽模式";
    }
  }

  // =========================================================================
  // Rendering: Left & Right Link Rails
  // =========================================================================
  function renderRails() {
    const cats = (state.data && state.data.links && state.data.links.categories) || [];
    const leftCat = cats.find((c) => c.rail === "left") || cats[0];
    const rightCat = cats.find((c) => c.rail === "right") || cats[1];

    renderSingleRail(leftCat, el.railLeftTitle, el.railLeftLinks);
    renderSingleRail(rightCat, el.railRightTitle, el.railRightLinks);
  }

  function renderSingleRail(cat, titleEl, listEl) {
    if (!listEl) return;
    listEl.innerHTML = "";
    if (!cat) return;
    if (titleEl) titleEl.textContent = cat.name || "";

    (cat.items || []).forEach((lk) => {
      const a = document.createElement("a");
      a.className = "link-tile";
      a.href = lk.url || "#";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.dataset.linkId = lk.id || "";
      a.dataset.thread = lk.thread || "";
      a.dataset.tags = (lk.tags || []).join(",");
      a.dataset.accent = lk.accent || "blue";

      const glyph = ICON_MAP[lk.icon] || "◎";
      a.innerHTML = `
        <span class="link-icon" aria-hidden="true">${glyph}</span>
        <span class="link-meta">
          <span class="link-title">${escapeHtml(lk.title)}</span>
          <span class="link-sub">${escapeHtml(lk.subtitle)}</span>
        </span>
        <span class="rail-port" aria-hidden="true"></span>
      `;

      a.addEventListener("mouseenter", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(a);
      });
      a.addEventListener("mouseleave", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(null);
      });
      a.addEventListener("focus", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(a);
      });
      a.addEventListener("blur", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(null);
      });

      listEl.appendChild(a);
    });
  }

  // =========================================================================
  // Rendering: Auto-Expanding 3D Multi-Color Knowledge Nebula
  // Supports: thread (脈絡) | folder (Obsidian 分組) | tag (#標籤) | source (來源)
  // =========================================================================
  const PALETTE_CYCLE = ["orange", "blue", "teal", "amber", "indigo", "coral", "cyan"];

  function renderTorus(items) {
    if (!window.KnowledgeGraph) return;
    let clusters = [];
    let scopedItems = items;

    if (state.torusMode === "source") {
      const defs = [
        { key: "obsidian", label: "Obsidian 筆記", accent: "orange", kind: "source" },
        { key: "email",    label: "Email 信件",    accent: "blue",   kind: "source" },
        { key: "teams",    label: "Teams 頻道",    accent: "teal",   kind: "source" }
      ];
      clusters = defs.map((d) => {
        const subset = items.filter((i) => i.source === d.key);
        const flux = subset.reduce((s, it) => s + (it.actionNeeded ? 2 : 1) + (it.wikiLinks || []).length, 0);
        return { ...d, count: subset.length, flux, itemKeys: subset.map((i) => i.key) };
      }).filter((c) => c.count > 0);
    } else if (state.torusMode === "folder") {
      // Pure Obsidian folder-based file cloud (auto-expands as user adds folders!)
      const obsItems = items.filter((i) => i.source === "obsidian");
      scopedItems = obsItems;
      const rawMap = new Map();
      obsItems.forEach((it) => {
        const f = (it.folder || "未分類").trim();
        if (!rawMap.has(f)) rawMap.set(f, []);
        rawMap.get(f).push(it);
      });
      // If vault has > 8 leaf folders, automatically roll up to top-level folder so cloud stays crisp
      let folderMap = rawMap;
      if (rawMap.size > 8) {
        folderMap = new Map();
        obsItems.forEach((it) => {
          const top = (it.folder || "未分類").split("/")[0].trim() || "未分類";
          if (!folderMap.has(top)) folderMap.set(top, []);
          folderMap.get(top).push(it);
        });
      }
      const entries = Array.from(folderMap.entries()).sort((a, b) => b[1].length - a[1].length);
      clusters = entries.slice(0, 8).map(([folderKey, subset], idx) => {
        const shortLabel = folderKey.includes("/") ? folderKey.split("/").pop() : folderKey;
        const flux = subset.reduce((s, it) => s + (it.actionNeeded ? 2 : 1) + (it.wikiLinks || []).length, 0);
        return {
          key: folderKey,
          label: shortLabel,
          accent: PALETTE_CYCLE[idx % PALETTE_CYCLE.length],
          kind: "folder",
          count: subset.length,
          flux,
          itemKeys: subset.map((i) => i.key)
        };
      });
    } else if (state.torusMode === "tag") {
      // Auto-discovers all real #tags across Obsidian & workspace items, assigning distinct deep-space colors
      const tagMap = new Map();
      items.forEach((it) => {
        const uniqueTags = Array.from(new Set((it.tags || []).map((t) => String(t).trim()).filter(Boolean)));
        uniqueTags.forEach((tg) => {
          const norm = tg.toLowerCase();
          if (!tagMap.has(norm)) tagMap.set(norm, { key: norm, label: `#${tg}`, subset: [] });
          tagMap.get(norm).subset.push(it);
        });
      });
      const ranked = Array.from(tagMap.values()).sort((a, b) => b.subset.length - a.subset.length).slice(0, 8);
      clusters = ranked.map((entry, idx) => {
        const flux = entry.subset.reduce((s, it) => s + (it.actionNeeded ? 2 : 1) + (it.wikiLinks || []).length, 0);
        return {
          key: entry.key,
          label: entry.label,
          accent: PALETTE_CYCLE[idx % PALETTE_CYCLE.length],
          kind: "tag",
          count: entry.subset.length,
          flux,
          itemKeys: entry.subset.map((i) => i.key)
        };
      });
    } else {
      // Thread mode: meta.threads + auto-discovers any extra thread IDs present in real items
      const metaThreads = (state.data && state.data.meta && state.data.meta.threads) || [];
      const knownIds = new Set(metaThreads.map((t) => t.id));
      const allThreads = metaThreads.slice();
      items.forEach((it) => {
        if (it.thread && !knownIds.has(it.thread)) {
          knownIds.add(it.thread);
          allThreads.push({
            id: it.thread,
            label: it.thread,
            accent: PALETTE_CYCLE[allThreads.length % PALETTE_CYCLE.length]
          });
        }
      });

      clusters = allThreads.map((t, idx) => {
        const subset = items.filter((i) => i.thread === t.id);
        const flux = subset.reduce((s, it) => s + (it.actionNeeded ? 2 : 1) + (it.wikiLinks || []).length, 0);
        // Use distinct harmonious palette colors automatically when threads exceed 2
        const autoAccent = idx < 2 && t.accent ? t.accent : PALETTE_CYCLE[idx % PALETTE_CYCLE.length];
        return {
          key: t.id,
          label: t.label,
          accent: autoAccent,
          kind: "thread",
          count: subset.length,
          flux,
          itemKeys: subset.map((i) => i.key)
        };
      }).filter((c) => c.count > 0);
    }

    const totalFlux = clusters.reduce((s, c) => s + c.flux, 0);
    window.KnowledgeGraph.setMode(state.torusMode);
    window.KnowledgeGraph.setData(clusters, { totalItems: scopedItems.length, totalFlux, items: scopedItems });
    window.KnowledgeGraph.setSelectedItem(state.selectedKey);

    let activeCluster = "all";
    if (state.torusMode === "thread") activeCluster = state.activeThread;
    else if (state.torusMode === "folder") activeCluster = state.activeFolder;
    else if (state.torusMode === "tag") activeCluster = state.activeTag;
    else if (["obsidian", "email", "teams"].includes(state.sourceFilter)) activeCluster = state.sourceFilter;
    window.KnowledgeGraph.setActiveCluster(activeCluster);
  }

  // =========================================================================
  // Rendering: Scheduled AI Assistant Briefing Desk (Morning / Midday / Evening)
  // =========================================================================
  function getBrainEditions(brain) {
    if (brain && Array.isArray(brain.editions) && brain.editions.length) {
      return brain.editions;
    }
    // Graceful fallback if brain.json only has legacy headline/priorities
    const bullets = ((brain && brain.priorities) || []).slice(0, 3).map((pr) => ({
      tag: pr.targetSource === "email" ? "信件重點" : pr.targetSource === "teams" ? "頻道對齊" : "記憶追蹤",
      text: `${pr.title}${pr.reason ? " — " + pr.reason : ""}`,
      targetSource: pr.targetSource,
      targetId: pr.targetId,
      thread: pr.thread
    }));
    return [{
      id: "ed-latest",
      slot: formatShortTime(brain && brain.updatedAt).slice(-5) || "最新",
      label: "最新彙整報告",
      generatedAt: (brain && brain.updatedAt) || "",
      sourceStats: `彙整 ${(brain && brain.memoryCount) || 0} 篇記憶與工作動態`,
      summary: (brain && brain.headline) || "目前所有來源已同步，尚無緊急待辦。",
      bullets
    }];
  }

  function computeNextScheduleText(scheduleTimes) {
    const slots = (Array.isArray(scheduleTimes) && scheduleTimes.length)
      ? scheduleTimes
      : ["08:30", "13:30", "17:30"];
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();

    const parsed = slots
      .map((s) => {
        const parts = String(s).split(":");
        const h = Number(parts[0]);
        const m = Number(parts[1] || 0);
        if (Number.isNaN(h) || Number.isNaN(m)) return null;
        return { label: s, mins: h * 60 + m };
      })
      .filter(Boolean)
      .sort((a, b) => a.mins - b.mins);

    if (!parsed.length) return "排程自動整理中";
    let next = parsed.find((p) => p.mins > curMin);
    let diffMin = 0;
    if (next) {
      diffMin = next.mins - curMin;
    } else {
      next = parsed[0];
      diffMin = (24 * 60 - curMin) + next.mins;
    }
    const hrs = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    const waitStr = hrs > 0 ? `${hrs}h ${mins}m 後` : `${mins}m 後`;
    return `下次 ${next.label}（${waitStr}）`;
  }

  function getActiveEdition() {
    const brain = (state.data && state.data.brain) || {};
    const editions = getBrainEditions(brain);
    return editions.find((e) => e.id === state.activeEditionId) || editions[0];
  }

  function renderPulse() {
    const brain = (state.data && state.data.brain) || {};
    const editions = getBrainEditions(brain);
    if (!state.activeEditionId || !editions.some((e) => e.id === state.activeEditionId)) {
      state.activeEditionId = editions[0].id;
    }
    const activeEd = getActiveEdition();

    if (el.briefCountdown) {
      el.briefCountdown.textContent = computeNextScheduleText(brain.scheduleTimes);
      el.briefCountdown.title = `${brain.scheduleSlot || "每日定時排程"} 自動整理現有資訊並萃取重點`;
    }
    if (el.pulseMemory) el.pulseMemory.textContent = `❖ ${brain.memoryCount || 0} 記憶`;
    if (el.pulseModel) el.pulseModel.textContent = brain.model || "local-rule";

    // Render Edition Tabs (e.g. 17:30 晚間收尾報告 | 13:30 午間脈絡更新 | 08:30 晨間重點早報)
    if (el.editionTabs) {
      el.editionTabs.innerHTML = "";
      editions.slice(0, 4).forEach((ed) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `edition-pill${ed.id === activeEd.id ? " is-active" : ""}`;
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", String(ed.id === activeEd.id));
        btn.innerHTML = `<span class="edition-slot">${escapeHtml(ed.slot)}</span><span>${escapeHtml(ed.label)}</span>`;
        btn.addEventListener("click", () => {
          state.activeEditionId = ed.id;
          renderPulse();
        });
        el.editionTabs.appendChild(btn);
      });
    }

    if (el.editionStats) {
      el.editionStats.textContent = activeEd.sourceStats || "";
    }
    if (el.editionSummary) {
      el.editionSummary.textContent = activeEd.summary || brain.headline || "";
    }

    // Render Synthesized Executive Bullets (clickable + 45-deg PCB trace hover!)
    if (el.editionBullets) {
      el.editionBullets.innerHTML = "";
      const bullets = (activeEd.bullets || []).filter((b) => {
        if (state.activeThread !== "all" && b.thread && b.thread !== state.activeThread) return false;
        return true;
      });
      const shownBullets = bullets.length ? bullets : (activeEd.bullets || []);

      shownBullets.slice(0, 4).forEach((b, idx) => {
        const targetKey = b.targetSource && b.targetId ? `${b.targetSource}:${b.targetId}` : "";
        const isUrgentTag = /需|風險|截止|會議|緊急/.test(b.tag || "");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "brief-bullet";
        btn.dataset.thread = b.thread || "";
        btn.dataset.source = b.targetSource || "";
        btn.dataset.accent = isUrgentTag ? "orange" : "blue";
        btn.dataset.tags = [b.targetSource || "", b.tag || ""].filter(Boolean).join(",");
        btn.innerHTML = `
          <span class="bullet-num">0${idx + 1}</span>
          <span class="bullet-body">
            ${b.tag ? `<span class="bullet-tag${isUrgentTag ? " is-urgent" : ""}">${escapeHtml(b.tag)}</span>` : ""}
            <span>${escapeHtml(b.text)}</span>
          </span>
        `;
        btn.addEventListener("mouseenter", () => {
          if (window.BeamEngine) window.BeamEngine.hoverElement(btn);
        });
        btn.addEventListener("mouseleave", () => {
          if (window.BeamEngine) window.BeamEngine.hoverElement(null);
        });
        btn.addEventListener("click", () => {
          if (targetKey) selectItem(targetKey, btn);
          else openDock("chat");
        });
        el.editionBullets.appendChild(btn);
      });
    }

    // Render Right Column: Actionable Follow-up Reminders (with ✓ daily dismiss)
    const dismissed = getDismissedIds();
    const allCards = brain.pulseCards || [];
    const visibleCards = allCards.filter((c) => {
      if (dismissed.includes(c.id)) return false;
      if (state.activeThread !== "all" && c.thread && c.thread !== state.activeThread) return false;
      return true;
    });

    if (el.btnRestoreDismissed) {
      const dismissedCount = dismissed.length;
      el.btnRestoreDismissed.classList.toggle("is-hidden", dismissedCount === 0);
      el.btnRestoreDismissed.textContent = `復原已收起 (${dismissedCount})`;
    }

    if (!el.pulseCardsGrid) return;
    el.pulseCardsGrid.innerHTML = "";

    if (!visibleCards.length) {
      el.pulseCardsGrid.innerHTML = `<div class="empty-state">目前沒有待追蹤的提醒事項。</div>`;
      return;
    }

    visibleCards.slice(0, 4).forEach((card) => {
      const targetKey = card.targetSource && card.targetId ? `${card.targetSource}:${card.targetId}` : "";
      const threadMeta = getThreadMeta(card.thread);
      const div = document.createElement("div");
      div.className = `pulse-card${state.selectedKey && state.selectedKey === targetKey ? " is-selected" : ""}`;
      div.dataset.dotType = card.dotType || "urgent";
      div.dataset.thread = card.thread || "";
      div.dataset.source = card.targetSource || "";
      div.dataset.accent = (card.dotType === "sync" || card.dotType === "memory") ? "blue" : "orange";
      div.dataset.tags = [threadMeta.label, card.targetSource || ""].filter(Boolean).join(",");

      div.innerHTML = `
        <div class="pulse-card-top">
          <span class="pulse-cat"><span class="pulse-dot"></span>${escapeHtml(card.category || "待辦追蹤")}</span>
          <button type="button" class="pulse-dismiss" title="今日標記已讀並收起" aria-label="收起提醒">✓</button>
        </div>
        <div class="pulse-card-title">${escapeHtml(card.title)}</div>
        <div class="pulse-card-foot">
          <span class="memory-ref">❖ ${escapeHtml(card.memoryRef || "外部記憶引用")}</span>
        </div>
      `;

      const dismissBtn = div.querySelector(".pulse-dismiss");
      dismissBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const cur = getDismissedIds();
        if (!cur.includes(card.id)) {
          cur.push(card.id);
          saveDismissedIds(cur);
        }
        renderPulse();
        showToast("已收起此提醒（明日自動重置）");
      });

      div.addEventListener("mouseenter", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(div);
      });
      div.addEventListener("mouseleave", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(null);
      });
      div.addEventListener("click", () => {
        if (targetKey) {
          selectItem(targetKey, div);
        } else {
          openDock("chat");
        }
      });

      el.pulseCardsGrid.appendChild(div);
    });
  }

  // =========================================================================
  // Rendering: Inline Thread Orbit + Unified Stream
  // =========================================================================
  function renderThreadOrbit(items) {
    if (!el.threadOrbitBar) return;
    el.threadOrbitBar.innerHTML = "";
    const threads = (state.data && state.data.meta && state.data.meta.threads) || [];

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `thread-pill${state.activeThread === "all" ? " is-active" : ""}`;
    allBtn.innerHTML = `<span>全部脈絡</span><span class="thread-count">${items.length}</span>`;
    allBtn.addEventListener("click", () => setActiveThread("all"));
    el.threadOrbitBar.appendChild(allBtn);

    threads.forEach((t) => {
      const cnt = items.filter((i) => i.thread === t.id).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `thread-pill${state.activeThread === t.id ? " is-active" : ""}`;
      btn.dataset.accent = t.accent || "blue";
      btn.title = t.description || t.label;
      btn.innerHTML = `<span class="thread-dot"></span><span>${escapeHtml(t.label)}</span><span class="thread-count">${cnt}</span>`;
      btn.addEventListener("click", () => setActiveThread(t.id));
      el.threadOrbitBar.appendChild(btn);
    });
  }

  function renderStream(items) {
    if (!el.streamList) return;
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = items.filter((it) => {
      if (state.activeThread !== "all" && it.thread !== state.activeThread) return false;
      if (state.activeFolder !== "all") {
        if (it.source !== "obsidian") return false;
        const f = it.folder || "";
        if (f !== state.activeFolder && !f.startsWith(state.activeFolder + "/")) return false;
      }
      if (state.activeTag !== "all") {
        const hasTag = (it.tags || []).some((tg) => String(tg).toLowerCase() === state.activeTag);
        if (!hasTag) return false;
      }
      if (state.sourceFilter === "action") {
        if (!it.actionNeeded) return false;
      } else if (state.sourceFilter !== "all" && it.source !== state.sourceFilter) {
        return false;
      }
      if (q) {
        const hay = `${it.title} ${it.summary} ${it.metaText} ${(it.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (el.streamCount) el.streamCount.textContent = `${filtered.length} / ${items.length} 筆`;
    el.streamList.innerHTML = "";

    if (!filtered.length) {
      el.streamList.innerHTML = `<div class="empty-state">目前篩選條件下沒有符合的事項。</div>`;
      return;
    }

    filtered.forEach((it) => {
      const threadMeta = getThreadMeta(it.thread);
      const card = document.createElement("div");
      card.className = `stream-card${state.selectedKey === it.key ? " is-selected" : ""}`;
      card.dataset.itemKey = it.key;
      card.dataset.source = it.source;
      card.dataset.thread = it.thread || "";
      card.dataset.folder = it.folder || "";
      card.dataset.tags = (it.tags || []).join(",");
      card.dataset.accent = threadMeta.accent || (it.source === "obsidian" ? "orange" : "blue");

      const tagsHtml = (it.tags || []).slice(0, 3)
        .map((tg) => `<span class="tag-chip">#${escapeHtml(tg)}</span>`)
        .join("");

      card.innerHTML = `
        <div class="stream-card-top">
          <div class="stream-badges">
            <span class="src-badge is-${it.source}">${it.sourceLabel}</span>
            ${it.actionLabel ? `<span class="action-flag">${escapeHtml(it.actionLabel)}</span>` : ""}
          </div>
          <span class="stream-time">${escapeHtml(formatShortTime(it.timestamp))}</span>
        </div>
        <div class="stream-title">${escapeHtml(it.title)}</div>
        <div class="stream-summary">${escapeHtml(it.summary)}</div>
        <div class="stream-foot">
          <span class="stream-meta-text">${escapeHtml(it.metaText)} · ${escapeHtml(threadMeta.label)}</span>
          <span class="tag-row">${tagsHtml}</span>
        </div>
      `;

      card.addEventListener("mouseenter", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(card);
      });
      card.addEventListener("mouseleave", () => {
        if (window.BeamEngine) window.BeamEngine.hoverElement(null);
      });
      card.addEventListener("click", () => selectItem(it.key, card));

      el.streamList.appendChild(card);
    });
  }

  // =========================================================================
  // Bottom Dock: Detail / Local AI Chat / Quick Ingest & Obsidian Write-back
  // =========================================================================
  function openDock(tabName) {
    state.dockExpanded = true;
    if (tabName) state.dockTab = tabName;
    syncDockUI();
  }

  function closeDock() {
    state.dockExpanded = false;
    syncDockUI();
    if (window.BeamEngine) window.BeamEngine.pinElement(null);
  }

  function syncDockUI() {
    if (!el.bottomDock) return;
    el.bottomDock.classList.toggle("is-collapsed", !state.dockExpanded);
    if (el.btnDockToggle) {
      el.btnDockToggle.textContent = state.dockExpanded ? "收合 ▼" : "展開 ▲";
      el.btnDockToggle.setAttribute("aria-expanded", String(state.dockExpanded));
    }

    document.querySelectorAll(".dock-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.dockTab === state.dockTab);
    });
    document.querySelectorAll(".dock-pane").forEach((pane) => {
      pane.classList.toggle("is-active", pane.id === `tab-${state.dockTab}`);
    });

    setTimeout(() => {
      if (window.BeamEngine) window.BeamEngine.redraw();
    }, 260);
  }

  function selectItem(itemKey, anchorEl) {
    const items = getUnifiedItems();
    const item = items.find((i) => i.key === itemKey);
    if (!item) return;

    state.selectedKey = itemKey;
    if (window.KnowledgeGraph && window.KnowledgeGraph.setSelectedItem) {
      window.KnowledgeGraph.setSelectedItem(itemKey);
    }
    renderStream(items);
    renderPulse(items);
    renderDetailPane(item, items);
    openDock("detail");

    if (el.dockStatusText) {
      el.dockStatusText.textContent = `檢視中：${item.sourceLabel} ${item.title}`;
    }

    // Pin PCB beam on the matching DOM card so user can see connections while inspecting
    setTimeout(() => {
      const cardEl = anchorEl && document.body.contains(anchorEl)
        ? anchorEl
        : document.querySelector(`.stream-card[data-item-key="${CSS.escape(itemKey)}"]`);
      if (cardEl && window.BeamEngine) window.BeamEngine.pinElement(cardEl);
    }, 30);
  }

  function renderDetailPane(item, allItems) {
    if (!el.detailContent) return;
    const threadMeta = getThreadMeta(item.thread);
    const related = allItems.filter((other) => {
      if (other.key === item.key) return false;
      if (item.thread && other.thread === item.thread) return true;
      return (item.tags || []).some((tg) => (other.tags || []).includes(tg));
    }).slice(0, 5);

    const tasksHtml = (item.tasks && item.tasks.length)
      ? `<div class="sub-eyebrow">待辦清單</div>
         <div class="task-list">
           ${item.tasks.map((t) => `<div class="task-row${t.done ? " is-done" : ""}"><span>${t.done ? "☑" : "☐"}</span><span>${escapeHtml(t.text)}</span></div>`).join("")}
         </div>`
      : "";

    const wikiHtml = (item.wikiLinks && item.wikiLinks.length)
      ? `<div class="sub-eyebrow">雙向連結 (WikiLinks)</div>
         <div class="tag-row" style="flex-wrap:wrap; margin-bottom:10px;">
           ${item.wikiLinks.map((w) => `<span class="tag-chip">[[${escapeHtml(w)}]]</span>`).join("")}
         </div>`
      : "";

    el.detailContent.innerHTML = `
      <div class="detail-main">
        <div class="detail-header">
          <h3 class="detail-title">${escapeHtml(item.title)}</h3>
          <span class="src-badge is-${item.source}">${item.sourceLabel}</span>
        </div>
        <div class="detail-meta-row">
          <span>來源：${escapeHtml(item.metaText)}</span>
          <span>脈絡：${escapeHtml(threadMeta.label)}</span>
          <span>時間：${escapeHtml(formatShortTime(item.timestamp))}</span>
        </div>
        <div class="detail-body-text">${escapeHtml(item.body || item.summary)}</div>
        <div class="detail-actions">
          ${item.url ? `<a class="mini-btn" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">↗ 開啟原始來源</a>` : ""}
          <button type="button" class="mini-btn is-accent" id="btn-detail-ask-ai">✦ 問地端 AI</button>
          <button type="button" class="mini-btn" id="btn-detail-write-obs">📝 寫回公司 Obsidian</button>
        </div>
      </div>
      <div class="detail-side">
        ${tasksHtml}
        ${wikiHtml}
        <div class="sub-eyebrow">同脈絡真實關聯 (${related.length})</div>
        <div class="related-list">
          ${related.length
            ? related.map((r) => `<button type="button" class="related-btn" data-jump-key="${escapeHtml(r.key)}"><span>${r.sourceLabel} ${escapeHtml(r.title)}</span><span class="stream-time">${escapeHtml(formatShortTime(r.timestamp))}</span></button>`).join("")
            : `<div class="empty-state">無其他同脈絡項目</div>`
          }
        </div>
      </div>
    `;

    el.detailContent.querySelectorAll("[data-jump-key]").forEach((btn) => {
      btn.addEventListener("click", () => selectItem(btn.dataset.jumpKey));
    });

    const askBtn = document.getElementById("btn-detail-ask-ai");
    if (askBtn) {
      askBtn.addEventListener("click", () => {
        openDock("chat");
        if (el.chatInput) {
          el.chatInput.value = `請針對「${item.title}」整理關鍵重點與建議的下一步行動。`;
          el.chatInput.focus();
        }
      });
    }

    const writeBtn = document.getElementById("btn-detail-write-obs");
    if (writeBtn) {
      writeBtn.addEventListener("click", () => {
        prefillObsidianForm("ai", `整理：${item.title}`, item.summary || item.body, item.thread);
      });
    }
  }

  // Tab 2: Local AI Brain Brief + Chat
  function renderBrainDock() {
    const brain = (state.data && state.data.brain) || {};
    if (el.chatBriefText) {
      el.chatBriefText.textContent = brain.brief || "尚未產生主動簡報，可按上方「刷新」觸發地端摘要。";
    }
    if (el.chatPriorities) {
      el.chatPriorities.innerHTML = "";
      (brain.priorities || []).forEach((pr) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "priority-item";
        btn.innerHTML = `
          <div class="priority-title">• ${escapeHtml(pr.title)}</div>
          <div class="priority-reason">${escapeHtml(pr.reason || "")}</div>
        `;
        btn.addEventListener("click", () => {
          if (pr.targetSource && pr.targetId) {
            selectItem(`${pr.targetSource}:${pr.targetId}`);
          }
        });
        el.chatPriorities.appendChild(btn);
      });
    }
    renderChatMessages();
  }

  function renderChatMessages() {
    if (!el.chatMessages) return;
    el.chatMessages.innerHTML = "";
    if (!state.chatHistory.length) {
      el.chatMessages.innerHTML = `
        <div class="chat-bubble is-ai">
          你好！我是純內網地端脈絡助理。提問時我會自動帶入目前篩選的工作脈絡（Obsidian、Email、Teams），回答後可一鍵寫回公司 Obsidian 記憶庫。
        </div>`;
      return;
    }

    state.chatHistory.forEach((msg) => {
      const box = document.createElement("div");
      box.className = `chat-bubble ${msg.role === "user" ? "is-user" : "is-ai"}`;
      box.textContent = msg.text;

      if (msg.role === "ai") {
        const foot = document.createElement("div");
        foot.className = "chat-bubble-foot";
        foot.innerHTML = `<span>${escapeHtml(msg.meta || "local-rule")}</span>`;
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "mini-btn";
        saveBtn.textContent = "📝 寫回公司 Obsidian";
        saveBtn.addEventListener("click", () => {
          prefillObsidianForm("ai", `AI 摘要：${(msg.question || "脈絡對話").slice(0, 28)}`, msg.text, state.activeThread === "all" ? "ai-portal" : state.activeThread);
        });
        foot.appendChild(saveBtn);
        box.appendChild(foot);
      }
      el.chatMessages.appendChild(box);
    });
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  }

  function generateLocalFallbackReply(question) {
    const items = getUnifiedItems().filter((it) => state.activeThread === "all" || it.thread === state.activeThread);
    const urgent = items.filter((it) => it.actionNeeded).slice(0, 3);
    const lines = [
      `（地端規則引擎預覽回覆｜尚未啟用內網 LLM 端點或處於離線預覽）`,
      `針對你的問題「${question}」，根據目前 ${items.length} 筆真實脈絡資料整理：`
    ];
    if (urgent.length) {
      urgent.forEach((u, idx) => {
        lines.push(`${idx + 1}. [${u.sourceLabel}] ${u.title} — ${u.summary}`);
      });
    } else {
      lines.push("目前篩選脈絡下無高優先待辦項目，建議檢查星環或切換至「全部脈絡」。");
    }
    lines.push("提示：在公司電腦完成 config/portal.config.json 的 aiBrain.enabled = true 設定後，將自動改由內網地端模型深度推理。");
    return lines.join("\n");
  }

  async function sendChatQuestion(question) {
    const q = question.trim();
    if (!q) return;

    state.chatHistory.push({ role: "user", text: q });
    renderChatMessages();

    let replyText = "";
    let metaLabel = "local-rule-fallback";

    if (window.DataPoller && window.DataPoller.isLiveHttp()) {
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: q, thread: state.activeThread })
        });
        const json = await res.json();
        if (json && json.ok && json.reply) {
          replyText = json.reply;
          metaLabel = `內網地端模型 · ${json.model || "local-llm"}`;
        } else {
          replyText = generateLocalFallbackReply(q);
          metaLabel = json && json.mode === "blocked_external"
            ? "安全攔截（僅允許純內網端點）"
            : "規則引擎備援";
        }
      } catch (_err) {
        replyText = generateLocalFallbackReply(q);
      }
    } else {
      replyText = generateLocalFallbackReply(q);
    }

    state.chatHistory.push({ role: "ai", text: replyText, meta: metaLabel, question: q });
    renderChatMessages();
  }

  // Tab 3: Quick Ingest & Write-back to Obsidian
  function populateThreadSelects() {
    const threads = (state.data && state.data.meta && state.data.meta.threads) || [];
    [el.ingestThread, el.obsThread].forEach((sel) => {
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = "";
      threads.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.label;
        sel.appendChild(opt);
      });
      if (prev) sel.value = prev;
    });
  }

  function prefillObsidianForm(target, title, details, thread) {
    if (el.obsTarget) el.obsTarget.value = target === "ai" ? "ai" : "devlog";
    if (el.obsTitle) el.obsTitle.value = title || "";
    if (el.obsDetails) el.obsDetails.value = details || "";
    if (el.obsThread && thread && thread !== "all") el.obsThread.value = thread;
    openDock("ingest");
    if (el.obsTitle) el.obsTitle.focus();
  }

  // =========================================================================
  // Coordinated State Updates
  // =========================================================================
  function setActiveThread(threadId) {
    state.activeThread = threadId || "all";
    const items = getUnifiedItems();
    renderThreadOrbit(items);
    renderPulse(items);
    renderStream(items);
    if (window.KnowledgeGraph && state.torusMode === "thread") {
      window.KnowledgeGraph.setActiveCluster(state.activeThread);
    }
    if (window.BeamEngine) window.BeamEngine.clear();
  }

  function applyMotionMode(calm) {
    state.calmMode = Boolean(calm);
    document.body.classList.toggle("is-calm-motion", state.calmMode);
    if (el.btnMotion) {
      el.btnMotion.textContent = state.calmMode ? "☾ 節能" : "✦ 動態";
    }
    if (window.SpaceCanvas) window.SpaceCanvas.setCalmMode(state.calmMode);
    if (window.KnowledgeGraph) window.KnowledgeGraph.setCalmMode(state.calmMode);
    if (window.BeamEngine) window.BeamEngine.setCalmMode(state.calmMode);
    try {
      localStorage.setItem("orbital_calm_mode", state.calmMode ? "1" : "0");
    } catch (_err) {
      // ignore
    }
  }

  function renderAll() {
    if (!state.data) return;
    const items = getUnifiedItems();
    const links = getAllLinks();
    renderTopStatus(items, links);
    renderRails();
    renderTorus(items);
    renderPulse(items);
    renderThreadOrbit(items);
    renderStream(items);
    renderBrainDock();
    populateThreadSelects();
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function bindEvents() {
    // Live clock + periodic schedule countdown refresh
    const tickClock = () => {
      if (!el.clock) return;
      const d = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      el.clock.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      if (d.getSeconds() === 0 && el.briefCountdown && state.data && state.data.brain) {
        el.briefCountdown.textContent = computeNextScheduleText(state.data.brain.scheduleTimes);
      }
    };
    tickClock();
    setInterval(tickClock, 1000);

    // Search + Ctrl+K shortcut
    if (el.searchInput) {
      el.searchInput.addEventListener("input", () => {
        state.searchQuery = el.searchInput.value;
        renderStream(getUnifiedItems());
      });
    }
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (el.searchInput) el.searchInput.focus();
      } else if (e.key === "Escape") {
        if (state.dockExpanded) closeDock();
        if (window.BeamEngine) window.BeamEngine.clear();
      }
    });

    // Poll interval
    if (el.pollSelect) {
      el.pollSelect.addEventListener("change", () => {
        const sec = Number(el.pollSelect.value);
        if (window.DataPoller) window.DataPoller.setIntervalSeconds(sec);
        if (el.pollDot) el.pollDot.classList.toggle("is-paused", sec === 0);
        showToast(sec === 0 ? "已暫停自動輪詢" : `已設定每 ${sec} 秒自動輪詢`);
      });
    }

    // Motion toggle
    if (el.btnMotion) {
      el.btnMotion.addEventListener("click", () => {
        applyMotionMode(!state.calmMode);
        showToast(state.calmMode ? "已切換為節能低動效模式" : "已啟用極簡深空動態模式");
      });
    }

    // Manual Sync
    if (el.btnSync) {
      el.btnSync.addEventListener("click", async () => {
        el.btnSync.classList.add("is-spinning");
        if (window.SpaceCanvas) {
          const r = el.btnSync.getBoundingClientRect();
          window.SpaceCanvas.triggerRipple(r.left + r.width / 2, r.top + r.height / 2, "orange");
        }
        try {
          if (window.DataPoller) await window.DataPoller.triggerServerSync();
          showToast("本機資料同步完成");
        } finally {
          el.btnSync.classList.remove("is-spinning");
        }
      });
    }

    // Torus Mode Switch
    document.querySelectorAll("[data-torus-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.torusMode = btn.dataset.torusMode;
        // Clear cross-mode sub-filters cleanly when switching nebula lens
        state.activeFolder = "all";
        state.activeTag = "all";
        document.querySelectorAll("[data-torus-mode]").forEach((b) => {
          const act = b.dataset.torusMode === state.torusMode;
          b.classList.toggle("is-active", act);
          b.setAttribute("aria-selected", String(act));
        });
        const items = getUnifiedItems();
        renderStream(items);
        renderTorus(items);
      });
    });

    if (window.KnowledgeGraph) {
      window.KnowledgeGraph.onSelect((key, torusMode) => {
        if (torusMode === "thread") {
          state.activeFolder = "all";
          state.activeTag = "all";
          setActiveThread(key);
        } else if (torusMode === "folder") {
          state.activeTag = "all";
          state.activeFolder = key || "all";
          renderStream(getUnifiedItems());
        } else if (torusMode === "tag") {
          state.activeFolder = "all";
          state.activeTag = key || "all";
          renderStream(getUnifiedItems());
        } else {
          state.activeFolder = "all";
          state.activeTag = "all";
          state.sourceFilter = key === "all" ? "all" : key;
          syncSourceFilterButtons();
          renderStream(getUnifiedItems());
        }
      });
      window.KnowledgeGraph.onHover((cluster) => {
        if (!window.BeamEngine) return;
        if (cluster) window.BeamEngine.drawForCluster(cluster);
        else window.BeamEngine.hoverElement(null);
      });
      if (window.KnowledgeGraph.onNodeSelect) {
        window.KnowledgeGraph.onNodeSelect((itemKey) => {
          selectItem(itemKey);
        });
      }
    }

    // Source Filter Pills
    if (el.sourceFilters) {
      el.sourceFilters.querySelectorAll("[data-source-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.sourceFilter = btn.dataset.sourceFilter;
          syncSourceFilterButtons();
          renderStream(getUnifiedItems());
          if (window.KnowledgeGraph && state.torusMode === "source") {
            window.KnowledgeGraph.setActiveCluster(
              ["obsidian", "email", "teams"].includes(state.sourceFilter) ? state.sourceFilter : "all"
            );
          }
        });
      });
    }

    // Scheduled Briefing Buttons
    if (el.btnRestoreDismissed) {
      el.btnRestoreDismissed.addEventListener("click", () => {
        saveDismissedIds([]);
        renderPulse();
        showToast("已復原今日所有助理提醒");
      });
    }

    if (el.btnRefreshBrief) {
      el.btnRefreshBrief.addEventListener("click", async () => {
        if (window.DataPoller && window.DataPoller.isLiveHttp()) {
          showToast("地端助理正在重新彙整最新報告...", "orange");
          try {
            await fetch("/api/ai/brief", { method: "POST" });
            state.activeEditionId = null;
            await window.DataPoller.pollOnce();
            showToast("新一份助理報告已整理完成");
          } catch (_err) {
            showToast("報告更新失敗，請確認本機伺服器執行中", "orange");
          }
        } else {
          showToast("目前為離線預覽模式；執行 start_portal.bat 後將由背景定時產出新報告", "orange");
        }
      });
    }

    if (el.btnSaveEdition) {
      el.btnSaveEdition.addEventListener("click", () => {
        const ed = getActiveEdition();
        if (!ed) return;
        const lines = [
          `【${ed.slot} ${ed.label}】${ed.sourceStats || ""}`,
          ed.summary || "",
          ...(ed.bullets || []).map((b, i) => `${i + 1}. [${b.tag || "重點"}] ${b.text}`)
        ];
        prefillObsidianForm(
          "ai",
          `AI 助理定期報告：${ed.slot} ${ed.label}`,
          lines.join("\n"),
          state.activeThread === "all" ? "ai-portal" : state.activeThread
        );
      });
    }

    if (el.btnOpenChat) el.btnOpenChat.addEventListener("click", () => openDock("chat"));
    if (el.btnOpenIngest) el.btnOpenIngest.addEventListener("click", () => openDock("ingest"));

    // Bottom Dock Tabs & Toggle
    document.querySelectorAll(".dock-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.dockTab;
        if (state.dockExpanded && state.dockTab === tab) {
          closeDock();
        } else {
          openDock(tab);
        }
      });
    });

    if (el.btnDockToggle) {
      el.btnDockToggle.addEventListener("click", () => {
        if (state.dockExpanded) closeDock();
        else openDock(state.dockTab);
      });
    }

    // Chat Form & Quick Prompts
    document.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        sendChatQuestion(chip.dataset.prompt || chip.textContent);
      });
    });

    if (el.chatForm) {
      el.chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = el.chatInput ? el.chatInput.value : "";
        if (!text.trim()) return;
        if (el.chatInput) el.chatInput.value = "";
        sendChatQuestion(text);
      });
    }

    // Quick Ingest Form
    if (el.formIngest) {
      el.formIngest.addEventListener("submit", async (e) => {
        e.preventDefault();
        const rawText = (el.ingestRaw.value || "").trim();
        if (!rawText) {
          el.ingestFeedback.textContent = "請先貼上訊息內容";
          return;
        }
        const payload = {
          target: el.ingestTarget.value,
          thread: el.ingestThread.value || "ai-portal",
          title: (el.ingestTitle.value || "").trim(),
          sender: (el.ingestSender.value || "").trim(),
          rawText
        };

        if (window.DataPoller && window.DataPoller.isLiveHttp()) {
          try {
            const res = await fetch("/api/ingest", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (json && json.ok) {
              el.ingestRaw.value = "";
              el.ingestTitle.value = "";
              el.ingestFeedback.textContent = "已寫入本機 JSON，正在更新星環...";
              await window.DataPoller.pollOnce();
              showToast("已匯入並即時更新動態流");
            } else {
              el.ingestFeedback.textContent = `匯入失敗：${(json && json.error) || "未知錯誤"}`;
            }
          } catch (_err) {
            el.ingestFeedback.textContent = "無法連線至 /api/ingest";
          }
        } else {
          // Offline preview fallback: update in-memory snapshot immediately
          const nowIso = new Date().toISOString();
          const firstLine = rawText.split(/\r?\n/)[0].slice(0, 60);
          if (payload.target === "email" && state.data.email) {
            state.data.email.items.unshift({
              id: `preview-mail-${Date.now()}`,
              subject: payload.title || firstLine,
              sender: payload.sender || "快速貼入預覽",
              receivedAt: nowIso,
              unread: true,
              priority: "high",
              actionRequired: true,
              summary: rawText.slice(0, 140),
              body: rawText,
              tags: ["QuickIngest", "Email"],
              thread: payload.thread,
              url: ""
            });
          } else if (state.data.teams) {
            state.data.teams.items.unshift({
              id: `preview-teams-${Date.now()}`,
              channel: payload.title || "Teams 快速貼入",
              sender: payload.sender || "快速預覽",
              timestamp: nowIso,
              mentionedMe: rawText.includes("@"),
              summary: rawText.slice(0, 140),
              tags: ["QuickIngest", "Teams"],
              thread: payload.thread,
              url: ""
            });
          }
          el.ingestRaw.value = "";
          el.ingestFeedback.textContent = "（預覽模式）已即時加入畫面；於 Windows 啟動 start_portal.bat 後將寫入硬碟。";
          renderAll();
          showToast("預覽匯入完成");
        }
      });
    }

    // Company Obsidian Append Form
    if (el.formObsidian) {
      el.formObsidian.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = (el.obsTitle.value || "").trim();
        const details = (el.obsDetails.value || "").trim();
        if (!title && !details) {
          el.obsFeedback.textContent = "請填寫紀錄標題或內容";
          return;
        }
        const payload = {
          target: el.obsTarget.value,
          thread: el.obsThread.value || "ai-portal",
          title: title || "Portal 紀錄",
          details
        };

        if (window.DataPoller && window.DataPoller.isLiveHttp()) {
          try {
            const res = await fetch("/api/obsidian/append", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (json && json.ok) {
              el.obsTitle.value = "";
              el.obsDetails.value = "";
              el.obsFeedback.textContent = "已成功附加至公司 Obsidian 筆記！";
              await window.DataPoller.pollOnce();
              showToast("已寫回公司 Obsidian 筆記");
            } else {
              el.obsFeedback.textContent = `寫回提示：${(json && json.error) || "請先設定 vaultPath"}`;
            }
          } catch (_err) {
            el.obsFeedback.textContent = "無法連線至 /api/obsidian/append";
          }
        } else {
          el.obsFeedback.textContent = "（預覽模式）正式寫回需在 Windows 執行 start_portal.bat 並於 portal.config.json 設定公司 vaultPath。";
          showToast("已預覽寫回格式（本機伺服器啟動後生效）", "orange");
        }
      });
    }
  }

  function syncSourceFilterButtons() {
    if (!el.sourceFilters) return;
    el.sourceFilters.querySelectorAll("[data-source-filter]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.sourceFilter === state.sourceFilter);
    });
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================
  function init() {
    bindEvents();

    // Restore motion preference
    try {
      const savedCalm = localStorage.getItem("orbital_calm_mode") === "1";
      applyMotionMode(savedCalm);
    } catch (_err) {
      applyMotionMode(false);
    }

    if (window.DataPoller) {
      window.DataPoller.onUpdate(({ data, mode, diff }) => {
        state.data = data;
        state.mode = mode;
        if (diff && diff.length) {
          state.recentDiffs = diff.concat(state.recentDiffs).slice(0, 6);
          showToast(`偵測到 ${diff.length} 筆新資料：${diff[0].text.slice(0, 28)}`, "orange");
        }
        renderAll();
      });
      window.DataPoller.start(30);
    }
  }

  init();
})();
