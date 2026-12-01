/* Shared helpers for the ExpoExplorer mockups. Plain JS so the files open straight from disk.
   In the real app this logic moves to Vue composables; filtering moves to Solr via /dashboard. */
(function () {
  const E = window.EXPO;
  const byId = new Map(E.posters.map(p => [p.id, p]));
  const years = [...new Set(E.posters.map(p => p.y))].sort();
  const CURRENT_YEAR = years[years.length - 1];          // incomplete academic year
  const fullYears = years.filter(y => y !== CURRENT_YEAR);

  // Values to hide until they are cleaned up in posterform.
  const JUNK = { met: new Set(["Python"]), deg: new Set(["Biology"]) };

  const FACETS = [
    { key: "top", param: "topic", label: "Topic" },
    { key: "met", param: "method", label: "Method" },
    { key: "sch", param: "school", label: "School" },
    { key: "dep", param: "department", label: "Department" },
    { key: "deg", param: "degree", label: "Degree" },
    { key: "crs", param: "course", label: "Course" },
    { key: "cty", param: "country", label: "Country" },
    { key: "sub", param: "subtopic", label: "Subtopic" },
  ];

  // Derived per-poster fields.
  for (const p of E.posters) {
    const ctys = new Set();
    for (const g of p.pl) { const pl = E.places[g]; if (pl && pl.country) ctys.add(pl.country); }
    p.cty = [...ctys];
    p.searchText = [p.t, p.crs, ...p.top, ...p.sub, ...p.met, ...p.pl.map(g => (E.places[g] || {}).name || ""), ...p.cty]
      .join(" ").toLowerCase();
  }

  function values(p, key) {
    const v = p[key];
    if (v == null) return [];
    return Array.isArray(v) ? v : [v];
  }

  function readFilters(search) {
    const q = new URLSearchParams(search ?? location.search);
    const f = { q: q.get("q") || "", sel: {}, from: q.get("from"), to: q.get("to"),
                win: q.get("winner") === "1", web: q.get("web") === "1", place: q.get("place"),
                sort: q.get("sort") || "", page: +(q.get("page") || 1), view: q.get("view") || "grid" };
    for (const fc of FACETS) f.sel[fc.key] = q.getAll(fc.param);
    return f;
  }

  function writeFilters(f) {
    const q = new URLSearchParams();
    if (f.q) q.set("q", f.q);
    for (const fc of FACETS) for (const v of f.sel[fc.key] || []) q.append(fc.param, v);
    if (f.from) q.set("from", f.from);
    if (f.to) q.set("to", f.to);
    if (f.win) q.set("winner", "1");
    if (f.web) q.set("web", "1");
    if (f.place) q.set("place", f.place);
    if (f.sort) q.set("sort", f.sort);
    if (f.page > 1) q.set("page", f.page);
    if (f.view !== "grid") q.set("view", f.view);
    const s = q.toString();
    return s ? "?" + s : location.pathname.split("/").pop();
  }

  function searchUrl(params) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (Array.isArray(v)) v.forEach(x => q.append(k, x)); else if (v != null) q.set(k, v);
    }
    return "index.html?" + q.toString();
  }

  // OR within a facet, AND across facets. `skip` leaves one facet out (for its own counts).
  function matches(p, f, skip) {
    if (f.q) {
      for (const tok of f.q.toLowerCase().split(/\s+/).filter(Boolean)) if (!p.searchText.includes(tok)) return false;
    }
    if (f.from && p.y < f.from) return false;
    if (f.to && p.y > f.to) return false;
    if (f.win && !p.win) return false;
    if (f.web && !p.web) return false;
    if (f.place && !p.pl.includes(f.place)) return false;
    for (const fc of FACETS) {
      if (fc.key === skip) continue;
      const s = f.sel[fc.key];
      if (s && s.length && !values(p, fc.key).some(v => s.includes(v))) return false;
    }
    return true;
  }

  function countBy(posters, key) {
    const m = new Map();
    for (const p of posters) for (const v of values(p, key)) m.set(v, (m.get(v) || 0) + 1);
    return m;
  }

  const fmt = n => Math.round(n).toLocaleString("en-US");
  const pct = n => (n * 100).toFixed(n < 0.1 ? 1 : 0) + "%";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shortCourse = c => c ? (c.includes(":") ? c.split(":").slice(1).join(":").trim() : c) : "";
  const shortYear = y => y ? y.slice(2, 4) + "–" + y.slice(7) : "";        // 2024-2025 -> 24–25
  const semYear = p => {
    const [a, b] = p.y.split("-");
    return `${p.sem || ""} ${p.sem === "Fall" ? a : b}`.trim();
  };

  // ---------- page chrome ----------
  function header(active) {
    const links = [
      ["index.html", "Search", "search"], ["map.html", "Map", "map"], ["trends.html", "Trends", "trends"],
      ["flows.html", "Flows", "flows"], ["matrix.html", "Topics and methods", "matrix"],
    ];
    const el = document.createElement("header");
    el.className = "site-header";
    el.innerHTML = `
      <a class="wordmark" href="index.html"><b>ExpoExplorer</b><span>Tufts Student GIS Expo</span></a>
      <nav class="site-nav" aria-label="Main">
        ${links.map(([h, t, k]) => `<a href="${h}" ${k === active ? 'aria-current="page"' : ""}>${t}</a>`).join("")}
      </nav>
      <a class="mock-note" href="lab.html">Mockup: compare candidates</a>`;
    document.body.prepend(el);
  }

  // ---------- tooltip ----------
  let tipEl;
  function tip(html, evt) {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "tooltip"; tipEl.setAttribute("role", "status"); document.body.append(tipEl); }
    if (!html) { tipEl.style.opacity = 0; return; }
    tipEl.innerHTML = html;
    tipEl.style.opacity = 1;
    const r = tipEl.getBoundingClientRect();
    let x = evt.clientX + 14, y = evt.clientY + 14;
    if (x + r.width > innerWidth - 8) x = evt.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = evt.clientY - r.height - 14;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }

  // ---------- chart / table toggle ----------
  function tableToggle(btn, chartEl, tableEl, buildTable) {
    btn.addEventListener("click", () => {
      const showTable = tableEl.hidden;
      if (showTable) tableEl.innerHTML = buildTable();
      tableEl.hidden = !showTable;
      chartEl.hidden = showTable;
      btn.textContent = showTable ? "Show chart" : "Show as table";
    });
  }

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (parent) parent.append(el);
    return el;
  }

  const WINNER_ICON = '<svg viewBox="0 0 12 14" aria-hidden="true"><circle cx="6" cy="5" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.4 8.6 2.4 13.4 6 11.6 9.6 13.4 8.6 8.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  window.X = { E, byId, years, fullYears, CURRENT_YEAR, FACETS, JUNK, values, readFilters, writeFilters, searchUrl,
               matches, countBy, fmt, pct, esc, shortCourse, shortYear, semYear, header, tip, tableToggle, svgEl, WINNER_ICON };
})();
