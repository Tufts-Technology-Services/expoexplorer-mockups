/* Map pieces for the mockups.
   - heroMap: Equal Earth dot map of every place (no tiles), for the search page header.
   - TileMap: a small Web Mercator slippy map on Esri gray canvas tiles, standing in for MapLibre.
     Countries are shaded by posters; cities/sites are points; states/provinces are rings. */
(function () {
  const { E, svgEl, fmt, esc } = window.X;
  const RAMP = ["#b6d5f8", "#84b9f3", "#519ced", "#2370cd", "#1757ac", "#0e3d7e"];
  const BINS = [1, 2, 5, 10, 25, 100];                 // lower bounds
  const BIN_LABELS = ["1", "2–4", "5–9", "10–24", "25–99", "100+"];
  const binColor = n => { let i = 0; while (i + 1 < BINS.length && n >= BINS[i + 1]) i++; return RAMP[i]; };
  const center = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

  // Aggregate a poster set into per-country and per-place counts.
  function aggregate(posters) {
    const byCountry = new Map(), byPlace = new Map();
    let regionOnly = 0;
    for (const p of posters) {
      const seenC = new Set();
      let drawable = false;
      for (const g of p.pl) {
        const pl = E.places[g];
        if (!pl) continue;
        if (pl.cc && !seenC.has(pl.cc)) { seenC.add(pl.cc); byCountry.set(pl.cc, (byCountry.get(pl.cc) || 0) + 1); }
        if (pl.prec !== "region") drawable = true;
        if (pl.prec === "local" || pl.prec === "state") byPlace.set(g, (byPlace.get(g) || 0) + 1);
      }
      if (!drawable && p.pl.length) regionOnly++;
    }
    return { byCountry, byPlace, regionOnly };
  }

  // ---------- Equal Earth ----------
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  function equalEarth(lon, lat) {
    const l = lon * Math.PI / 180, p = lat * Math.PI / 180;
    const t = Math.asin(M * Math.sin(p)), t2 = t * t, t6 = t2 * t2 * t2;
    return [l * Math.cos(t) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
            -t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
  }

  function ringPath(ring, proj) {
    let d = "";
    ring.forEach((c, i) => { const [x, y] = proj(c[0], c[1]); d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); });
    return d + "Z";
  }
  function featurePath(f, proj) {
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    return polys.map(poly => poly.map(r => ringPath(r, proj)).join("")).join("");
  }

  function heroMap(svg, allPosters) {
    const W = 1000, scale = W / (2 * 2.7064), cx = W / 2;
    const top = equalEarth(0, 78)[1] * scale, bottom = equalEarth(0, -56)[1] * scale;
    const H = bottom - top;
    const proj = (lon, lat) => { const [x, y] = equalEarth(lon, lat); return [cx + x * scale, y * scale - top]; };
    svg.setAttribute("viewBox", `0 0 ${W} ${H.toFixed(0)}`);
    svg.innerHTML = "";
    const g = svgEl("g", {}, svg);
    // graticule
    let gd = "";
    for (let lon = -180; lon <= 180; lon += 30) { let s = ""; for (let lat = -56; lat <= 78; lat += 2) { const [x, y] = proj(lon, lat); s += (s ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); } gd += s; }
    for (let lat = -30; lat <= 60; lat += 30) { let s = ""; for (let lon = -180; lon <= 180; lon += 3) { const [x, y] = proj(lon, lat); s += (s ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); } gd += s; }
    svgEl("path", { d: gd, fill: "none", stroke: "#dfe6ec", "stroke-width": 0.6 }, g);
    for (const f of window.COUNTRIES.features) {
      if (f.properties.name === "Antarctica") continue;
      svgEl("path", { d: featurePath(f, proj), fill: "#e3e9ee", stroke: "#f6f8f9", "stroke-width": 0.6 }, g);
    }
    const dots = svgEl("g", {}, svg);
    const all = aggregate(allPosters).byPlace;
    const items = [...all.entries()].map(([gid, n]) => ({ gid, n, c: center(E.places[gid].bbox) }))
      .sort((a, b) => b.n - a.n);
    const els = new Map();
    for (const it of items) {
      const [x, y] = proj(it.c[0], it.c[1]);
      const c = svgEl("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: (1.6 + Math.sqrt(it.n) * 0.9).toFixed(2),
        fill: "#f47230", "fill-opacity": 0.75, stroke: "#f6f8f9", "stroke-width": 0.8 }, dots);
      els.set(it.gid, c);
    }
    // Update: dim dots with no matching posters.
    return function update(posters) {
      const live = aggregate(posters).byPlace;
      for (const [gid, c] of els) {
        const on = live.has(gid);
        c.setAttribute("fill", on ? "#f47230" : "#c9d3dc");
        c.setAttribute("fill-opacity", on ? 0.8 : 0.5);
      }
    };
  }

  // ---------- Web Mercator tile map ----------
  const TILE = 256;
  const TILE_URL = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${z}/${y}/${x}`;
  const lon2x = (lon, z) => (lon + 180) / 360 * TILE * 2 ** z;
  const lat2y = (lat, z) => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z; };
  const x2lon = (x, z) => x / (TILE * 2 ** z) * 360 - 180;
  const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (TILE * 2 ** z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

  class TileMap {
    constructor(el, opts = {}) {
      this.el = el; this.opts = opts;
      this.z = opts.zoom ?? 2; this.c = opts.center ?? [0, 20];
      el.classList.add("tilemap");
      el.innerHTML = `<div class="tm-tiles"></div><svg class="tm-svg"></svg>
        <div class="tm-zoom"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button></div>
        <div class="tm-attrib">Tiles © <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, © OpenStreetMap contributors</div>`;
      this.tiles = el.querySelector(".tm-tiles");
      this.svg = el.querySelector(".tm-svg");
      const [zin, zout] = el.querySelectorAll(".tm-zoom button");
      zin.onclick = () => this.setView(this.c, Math.min(12, this.z + 1));
      zout.onclick = () => this.setView(this.c, Math.max(1, this.z - 1));
      this.data = { byCountry: new Map(), byPlace: new Map(), regionOnly: 0 };
      this.selected = null;
      this._drag();
      new ResizeObserver(() => this.render()).observe(el);
    }
    setData(posters) { this.posters = posters; this.data = aggregate(posters); this.render(); }
    setView(c, z) { this.c = c; this.z = z; this.render(); this.opts.onView && this.opts.onView(); }
    fit(bbox) {
      const w = this.el.clientWidth - 60, h = this.el.clientHeight - 60;
      let z = 12;
      while (z > 1 && (lon2x(bbox[2], z) - lon2x(bbox[0], z) > w || lat2y(bbox[1], z) - lat2y(bbox[3], z) > h)) z--;
      this.setView(center(bbox), Math.min(z, this.opts.maxFit ?? 10));
    }
    _drag() {
      let start = null;
      this.el.addEventListener("pointerdown", e => {
        if (e.target.closest(".tm-zoom, a")) return;
        start = { x: e.clientX, y: e.clientY, cx: lon2x(this.c[0], this.z), cy: lat2y(this.c[1], this.z), moved: false };
        this.el.setPointerCapture(e.pointerId);
      });
      this.el.addEventListener("pointermove", e => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) start.moved = true;
        if (start.moved) { this.c = [x2lon(start.cx - dx, this.z), y2lat(start.cy - dy, this.z)]; this.render(); }
      });
      this.el.addEventListener("pointerup", e => { if (start && start.moved) this._suppressClick = true; start = null; });
      this.el.addEventListener("click", e => { if (this._suppressClick) { e.stopPropagation(); this._suppressClick = false; } }, true);
      this.el.addEventListener("wheel", e => { e.preventDefault(); if (this._wheelLock) return; this._wheelLock = true; setTimeout(() => this._wheelLock = false, 250);
        this.setView(this.c, Math.max(1, Math.min(12, this.z + (e.deltaY < 0 ? 1 : -1)))); }, { passive: false });
    }
    render() {
      const W = this.el.clientWidth, H = this.el.clientHeight, z = this.z, world = TILE * 2 ** z;
      if (!W || !H) return;
      const ox = lon2x(this.c[0], z) - W / 2, oy = lat2y(this.c[1], z) - H / 2;
      // tiles
      const n = 2 ** z, frag = document.createDocumentFragment();
      for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + H) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + W) / TILE); tx++) {
          const img = document.createElement("img");
          img.src = TILE_URL(z, ((tx % n) + n) % n, ty); img.alt = ""; img.draggable = false;
          img.style.left = (tx * TILE - ox) + "px"; img.style.top = (ty * TILE - oy) + "px";
          frag.append(img);
        }
      }
      this.tiles.replaceChildren(frag);
      // vector overlay; repeat horizontally when the world is narrower than the view
      const svg = this.svg; svg.innerHTML = ""; svg.setAttribute("width", W); svg.setAttribute("height", H);
      const offsets = world < W * 2 ? [-world, 0, world] : [0];
      const showChoro = z <= 6, choroOpacity = z <= 4 ? 0.82 : 0.45;
      const { byCountry, byPlace } = this.data;
      for (const off of offsets) {
        const proj = (lon, lat) => [lon2x(lon, z) - ox + off, lat2y(lat, z) - oy];
        if (showChoro) {
          const g = svgEl("g", { "fill-opacity": choroOpacity }, svg);
          for (const f of window.COUNTRIES.features) {
            const cnt = byCountry.get(f.properties.iso);
            if (!cnt) continue;
            const path = svgEl("path", { d: featurePath(f, proj), fill: binColor(cnt), stroke: "#fff", "stroke-width": 0.8, class: "tm-country", tabindex: -1 }, g);
            path.addEventListener("mousemove", e => X.tip(`<b>${esc(f.properties.name)}</b><br>${fmt(cnt)} poster${cnt > 1 ? "s" : ""}`, e));
            path.addEventListener("mouseleave", () => X.tip(null));
            path.addEventListener("click", () => this.opts.onSelect && this.opts.onSelect({ kind: "country", cc: f.properties.iso, name: f.properties.name }));
          }
        }
        const pts = [...byPlace.entries()].map(([gid, cnt]) => ({ gid, cnt, pl: E.places[gid] }))
          .filter(d => d.pl.prec === "local" || z >= 3).sort((a, b) => b.cnt - a.cnt);
        const g = svgEl("g", {}, svg);
        const rBase = z <= 3 ? 2.2 : 3;
        for (const d of pts) {
          const [lon, lat] = center(d.pl.bbox);
          const [x, y] = proj(lon, lat);
          if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
          const r = rBase + Math.sqrt(d.cnt) * (z <= 3 ? 0.9 : 1.4);
          const ring = d.pl.prec === "state";
          const sel = this.selected === d.gid;
          const c = svgEl("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1),
            fill: ring ? "rgba(255,255,255,0.55)" : "#f47230", stroke: ring ? "#f47230" : "#fff",
            "stroke-width": ring ? 2 : 1.5, class: "tm-point" + (sel ? " is-selected" : "") }, g);
          c.addEventListener("mousemove", e => X.tip(`<b>${esc(d.pl.name)}</b><br>${fmt(d.cnt)} poster${d.cnt > 1 ? "s" : ""}<br><span class="muted">${ring ? "State or province" : "City or site"}${d.pl.country ? ", " + esc(d.pl.country) : ""}</span>`, e));
          c.addEventListener("mouseleave", () => X.tip(null));
          c.addEventListener("click", ev => { ev.stopPropagation(); this.selected = d.gid; this.render(); this.opts.onSelect && this.opts.onSelect({ kind: "place", gid: d.gid, name: d.pl.name }); });
        }
      }
    }
  }

  const PRESETS = {
    world: { label: "World", center: [10, 22], zoom: 2 },
    us: { label: "United States", center: [-96, 38.5], zoom: 4 },
    ma: { label: "Massachusetts", center: [-71.75, 42.2], zoom: 8 },
    boston: { label: "Greater Boston", center: [-71.09, 42.36], zoom: 11 },
  };

  function legendHtml() {
    return `<ul class="legend map-legend">
      <li>Posters per country <span class="legend-ramp">${RAMP.map((c, i) => `<span style="background:${c}" title="${BIN_LABELS[i]}"></span>`).join("")}</span>
        <span class="num">1</span>–<span class="num">100+</span></li>
      <li><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#f47230" stroke="#fff" stroke-width="1.5"/></svg>City or site</li>
      <li><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#fff" stroke="#f47230" stroke-width="2"/></svg>State or province</li>
      <li>Circle size shows posters</li>
    </ul>`;
  }

  // Map CSS lives here so every page that uses the map gets it.
  const style = document.createElement("style");
  style.textContent = `
    .tilemap { position: relative; overflow: hidden; background: #e9ebed; border-radius: 6px; touch-action: none; cursor: grab; user-select: none; }
    .tilemap:active { cursor: grabbing; }
    .tm-tiles img { position: absolute; width: 256px; height: 256px; max-width: none; pointer-events: none; }
    .tm-svg { position: absolute; inset: 0; }
    .tm-country { cursor: pointer; }
    .tm-country:hover { stroke: #17324d; stroke-width: 1.5; }
    .tm-point { cursor: pointer; }
    .tm-point:hover, .tm-point.is-selected { stroke: #17324d; stroke-width: 2.5; }
    .tm-zoom { position: absolute; right: 10px; top: 10px; display: flex; flex-direction: column; border: 1px solid #dde4ea; border-radius: 6px; overflow: hidden; background: #fff; }
    .tm-zoom button { width: 32px; height: 32px; border: 0; background: #fff; font-size: 18px; cursor: pointer; color: #17324d; }
    .tm-zoom button + button { border-top: 1px solid #dde4ea; }
    .tm-attrib { position: absolute; right: 0; bottom: 0; font-size: 10px; background: rgba(255,255,255,0.8); padding: 1px 6px; color: #56687a; }
    .tm-attrib a { color: inherit; }
    .map-legend { margin: 0.6rem 0 0; }
  `;
  document.head.append(style);

  window.MapKit = { heroMap, TileMap, PRESETS, aggregate, legendHtml, RAMP, BIN_LABELS };
})();
