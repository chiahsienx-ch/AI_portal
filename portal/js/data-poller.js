/* ============================================================================
   data-poller.js — Zero-Dependency Live JSON Poller + Offline Fallback
   - Polls ../data/{meta,brain,obsidian,email,teams,links}.json on HTTP
   - Gracefully falls back to window.PORTAL_FALLBACK_DATA on file:// preview
   - Computes real new-item diffs so PULSE ticker highlights fresh arrivals
   ============================================================================ */
(function () {
  const SOURCES = ["meta", "brain", "obsidian", "email", "teams", "links"];
  let intervalSec = 30;
  let timerId = null;
  let isLiveHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
  let lastSnapshot = null;
  let listeners = [];

  function cloneFallback() {
    if (window.PORTAL_FALLBACK_DATA) {
      return JSON.parse(JSON.stringify(window.PORTAL_FALLBACK_DATA));
    }
    return {};
  }

  async function fetchOne(name) {
    const res = await fetch(`../data/${name}.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  function computeDiff(prev, next) {
    const newItems = [];
    if (!prev || !next) return newItems;

    const specs = [
      { key: "obsidian", label: "新筆記", titleField: "title" },
      { key: "email",    label: "新信件", titleField: "subject" },
      { key: "teams",    label: "Teams 動態", titleField: "summary" }
    ];

    specs.forEach((sp) => {
      const prevIds = new Set(((prev[sp.key] && prev[sp.key].items) || []).map((i) => i.id));
      const curList = (next[sp.key] && next[sp.key].items) || [];
      curList.forEach((it) => {
        if (it.id && !prevIds.has(it.id)) {
          newItems.push({
            source: sp.key,
            id: it.id,
            label: sp.label,
            text: it[sp.titleField] || it.summary || it.id,
            thread: it.thread || ""
          });
        }
      });
    });

    return newItems;
  }

  async function pollOnce() {
    let data = cloneFallback();
    let mode = "preview";

    if (isLiveHttp) {
      try {
        const results = await Promise.all(
          SOURCES.map((name) => fetchOne(name).catch(() => data[name] || null))
        );
        let okCount = 0;
        SOURCES.forEach((name, idx) => {
          if (results[idx]) {
            data[name] = results[idx];
            okCount++;
          }
        });
        if (okCount > 0) mode = "live";
      } catch (_err) {
        mode = "preview";
      }
    }

    const diff = computeDiff(lastSnapshot, data);
    lastSnapshot = data;

    listeners.forEach((fn) => {
      try {
        fn({ data, mode, diff, polledAt: new Date() });
      } catch (err) {
        console.error("[DataPoller listener error]", err);
      }
    });

    return { data, mode, diff };
  }

  async function triggerServerSync() {
    if (isLiveHttp) {
      try {
        await fetch("/api/sync", { method: "POST" });
      } catch (_err) {
        // Still re-poll static JSON files if /api/sync is unavailable
      }
    }
    return await pollOnce();
  }

  function scheduleNext() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (intervalSec > 0) {
      timerId = setInterval(() => {
        pollOnce();
      }, intervalSec * 1000);
    }
  }

  function setIntervalSeconds(sec) {
    intervalSec = Number(sec) || 0;
    scheduleNext();
  }

  function onUpdate(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function start(initialSec) {
    if (typeof initialSec === "number") intervalSec = initialSec;
    pollOnce();
    scheduleNext();
  }

  window.DataPoller = {
    start,
    pollOnce,
    triggerServerSync,
    setIntervalSeconds,
    onUpdate,
    isLiveHttp: () => isLiveHttp,
    getSnapshot: () => lastSnapshot
  };
})();
