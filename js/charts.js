(function() {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const C = { ours: "#2a78d6", ptr: "#1baf7a", prec: "#c2418b", off: "#eb6834", slot: "#7a5c00", nn: "#8c8a85", qwen: "#3d3a35", rnd: "#a3a6ab" };
  const STYLE = {
    ours: { label: "GutterNet (ours)", color: C.ours, w: 2.4, mark: "circle", band: 0.2, top: true },
    maskorder: { label: "Absolute position", color: C.slot, w: 1.6, mark: "square", band: 0.13 },
    pointer: { label: "Autoregressive", color: C.ptr, w: 1.6, mark: "tridown", band: 0.13 },
    pairnet: { label: "Pairwise order", color: C.prec, w: 1.6, mark: "triup", band: 0.13 },
    deltaorder: { label: "Pairwise distance", color: C.off, w: 1.6, mark: "diamond", band: 0.13 },
    nn: { label: "Nearest neighbor", color: C.nn, w: 1.4, mark: null, band: 0.12 },
    random: { label: "random", color: C.rnd, w: 1.3, dash: "5 4", mark: null },
    qwen_ft: { label: "Qwen2.5-VL-7B, fine-tuned", color: C.qwen, w: 1.7, mark: "square", band: 0.12 },
    qwen_zs: { label: "Qwen2.5-VL-7B, zero-shot", color: C.qwen, w: 1.4, dash: "7 3", mark: "square" },
    ours_pre: { label: "GutterNet, before fine-tuning", color: C.ours, w: 1.6, dash: "7 3", mark: "circle" }
  };
  STYLE.gutternet = STYLE.ours;
  const K_RAMP = ["#bdd7ee", "#9cc3e5", "#7aaedb", "#5897cf", "#3a7fc0", "#2367ab", "#14508f", "#0a3a6e"];
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function marker(g, kind, x, y, color, size, hollow) {
    const s = size || 3.4, f = hollow ? "#fff" : color;
    if (kind === "circle") return el("circle", { cx: x, cy: y, r: s * 0.95, fill: f, stroke: color, "stroke-width": 1.2 }, g);
    if (kind === "square") return el("rect", { x: x - s * 0.8, y: y - s * 0.8, width: s * 1.6, height: s * 1.6, fill: f, stroke: color, "stroke-width": 1.1 }, g);
    if (kind === "diamond") return el("path", { d: `M${x},${y - s * 1.15}L${x + s},${y}L${x},${y + s * 1.15}L${x - s},${y}Z`, fill: f, stroke: color, "stroke-width": 1 }, g);
    if (kind === "triup") return el("path", { d: `M${x},${y - s * 1.1}L${x + s},${y + s * 0.75}L${x - s},${y + s * 0.75}Z`, fill: f, stroke: color, "stroke-width": 1 }, g);
    if (kind === "tridown") return el("path", { d: `M${x},${y + s * 1.1}L${x + s},${y - s * 0.75}L${x - s},${y - s * 0.75}Z`, fill: f, stroke: color, "stroke-width": 1 }, g);
    return null;
  }
  function fmt(v, d) {
    return v == null || isNaN(v) ? "–" : (+v).toFixed(d == null ? 3 : d);
  }
  function Plot(host, cfg) {
    this.host = host;
    this.cfg = cfg;
    this.hidden = cfg.hidden || /* @__PURE__ */ new Set();
    host.classList.add("plot");
    if (cfg.title) {
      const t2 = document.createElement("div");
      t2.className = "pt-title";
      t2.innerHTML = cfg.title;
      host.appendChild(t2);
    }
    this.box = document.createElement("div");
    this.box.style.position = "relative";
    host.appendChild(this.box);
    if (cfg.sub) {
      const s = document.createElement("div");
      s.className = "sub";
      s.innerHTML = cfg.sub;
      host.appendChild(s);
    }
    this.readout = document.createElement("div");
    this.readout.className = "readout";
    this.readout.hidden = true;
    this.box.appendChild(this.readout);
    this.draw();
    let t = null;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => this.draw(), 60);
    }).observe(host);
  }
  Plot.prototype.draw = function() {
    const cfg = this.cfg, W = Math.max(240, this.box.clientWidth || this.host.clientWidth || 400);
    const H = Math.round(Math.max(150, Math.min(340, W * (cfg.aspect || 0.52))));
    const m = { l: cfg.y.label ? 50 : 36, r: 12, t: 10, b: cfg.x.label ? 38 : 24 };
    if (this.svg) this.svg.remove();
    const svg = this.svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img" });
    this.box.insertBefore(svg, this.readout);
    const X = cfg.x, Y = cfg.y;
    const lx = (v) => X.log ? Math.log(v) : v;
    const sx = (v) => m.l + (lx(v) - lx(X.min)) / (lx(X.max) - lx(X.min)) * (W - m.l - m.r);
    const sy = (v) => H - m.b - (v - Y.min) / (Y.max - Y.min) * (H - m.t - m.b);
    this.sx = sx;
    this.sy = sy;
    this.W = W;
    this.H = H;
    this.m = m;
    const grid = el("g", {}, svg);
    if (cfg.shade) {
      el("rect", { x: sx(cfg.shade.from), y: m.t, width: sx(Math.min(cfg.shade.to, X.max)) - sx(cfg.shade.from), height: H - m.t - m.b, fill: "#000", "fill-opacity": 0.045 }, grid);
      const t = el("text", { x: sx(cfg.shade.from) + 6, y: m.t + 14, "font-size": 12, fill: "#6b7079" }, grid);
      (cfg.shade.label || "").split("\n").forEach((line, i) => {
        const ts = el("tspan", { x: sx(cfg.shade.from) + 6, dy: i ? 13 : 0 }, t);
        ts.textContent = line;
      });
    }
    for (const v of Y.ticks) {
      el("line", { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: "#e6e8ec", "stroke-width": 1 }, grid);
      const t = el("text", { x: m.l - 6, y: sy(v) + 4, "font-size": 12, "text-anchor": "end" }, grid);
      t.textContent = Y.fmt ? Y.fmt(v) : v.toFixed(1);
    }
    for (const v of X.ticks) {
      el("line", { x1: sx(v), x2: sx(v), y1: m.t, y2: H - m.b, stroke: "#eef0f3", "stroke-width": 1 }, grid);
      const t = el("text", { x: sx(v), y: H - m.b + 15, "font-size": 12, "text-anchor": "middle" }, grid);
      t.textContent = X.tickFmt ? X.tickFmt(v) : v;
    }
    el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: "#9aa0a8" }, grid);
    el("line", { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, stroke: "#9aa0a8" }, grid);
    if (X.label) {
      const t = el("text", { x: (m.l + W - m.r) / 2, y: H - 4, "font-size": 13, "text-anchor": "middle", "font-style": "italic" }, grid);
      t.textContent = X.label;
    }
    if (Y.label) {
      const t = el("text", { x: 12, y: (m.t + H - m.b) / 2, "font-size": 13, "text-anchor": "middle", transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` }, grid);
      t.textContent = Y.label;
    }
    for (const n of cfg.notes || []) {
      const t = el("text", { x: sx(n.x) + (n.dx || 0), y: sy(n.y) + (n.dy || 0), "font-size": 12, fill: "#6b7079", "text-anchor": n.anchor || "start" }, grid);
      t.textContent = n.text;
    }
    const bands = el("g", {}, svg), lines = el("g", {}, svg), marks = el("g", {}, svg);
    const vis = cfg.series.filter((s) => !this.hidden.has(s.key || s.id));
    const order = vis.slice().sort((a, b) => (a.style.top ? 1 : 0) - (b.style.top ? 1 : 0));
    for (const s of order) {
      const d = s.data, st = s.style;
      if (d.lo && d.hi && st.band) {
        const pts2 = [];
        d.x.forEach((x, i) => {
          if (d.hi[i] != null && x >= X.min && x <= X.max) pts2.push([sx(x), sy(d.hi[i])]);
        });
        for (let i = d.x.length - 1; i >= 0; i--) if (d.lo[i] != null && d.x[i] >= X.min && d.x[i] <= X.max) pts2.push([sx(d.x[i]), sy(d.lo[i])]);
        el("polygon", { points: pts2.map((p) => p.join(",")).join(" "), fill: st.color, "fill-opacity": st.band, stroke: "none" }, bands);
      }
      const pts = d.x.map((x, i) => [x, d.y[i]]).filter((p) => p[1] != null && p[0] >= X.min && p[0] <= X.max);
      el("path", {
        d: pts.map((p, i) => (i ? "L" : "M") + sx(p[0]).toFixed(1) + "," + sy(p[1]).toFixed(1)).join(""),
        fill: "none",
        stroke: st.color,
        "stroke-width": st.w || 1.5,
        "stroke-dasharray": st.dash || "none",
        "stroke-linejoin": "round",
        "stroke-linecap": "round"
      }, lines);
      if (st.mark) for (const p of pts) marker(marks, st.mark, sx(p[0]), sy(p[1]), st.color, st.top ? 3.6 : 3.1, st.hollow);
    }
    const xs = [...new Set(vis.flatMap((s) => s.data.x.filter((x) => x >= X.min && x <= X.max)))].sort((a, b) => a - b);
    const hl = el("g", { visibility: "hidden" }, svg);
    const vline = el("line", { y1: m.t, y2: H - m.b, stroke: "#333", "stroke-width": 1, "stroke-dasharray": "2 3" }, hl);
    const dots = el("g", {}, hl);
    const hit = el("rect", { x: m.l, y: 0, width: W - m.l - m.r, height: H - m.b, fill: "transparent" }, svg);
    const show = (evt) => {
      const r = svg.getBoundingClientRect(), px = (evt.clientX - r.left) / r.width * W;
      let best = xs[0], bd = Infinity;
      for (const x of xs) {
        const dd = Math.abs(sx(x) - px);
        if (dd < bd) {
          bd = dd;
          best = x;
        }
      }
      if (best == null) return;
      vline.setAttribute("x1", sx(best));
      vline.setAttribute("x2", sx(best));
      dots.innerHTML = "";
      const rows = [];
      for (const s of vis) {
        const i = s.data.x.indexOf(best);
        if (i < 0 || s.data.y[i] == null) continue;
        el("circle", { cx: sx(best), cy: sy(s.data.y[i]), r: 4.5, fill: "#fff", stroke: s.style.color, "stroke-width": 2 }, dots);
        rows.push([s.data.y[i], s]);
      }
      rows.sort((a, b) => b[0] - a[0]);
      hl.setAttribute("visibility", "visible");
      const nm = X.name || "N";
      this.readout.innerHTML = `<div class="rh">${nm} = ${X.readFmt ? X.readFmt(best) : best}</div>` + rows.map(([v, s]) => `<div><i style="background:${s.style.color}"></i>${s.label || s.style.label} <b>${fmt(v, cfg.digits)}</b></div>`).join("");
      this.readout.hidden = false;
      const bw = this.box.clientWidth, rw = this.readout.offsetWidth, left = sx(best) / W * bw;
      this.readout.style.left = (left + 14 + rw > bw ? Math.max(0, left - rw - 14) : left + 14) + "px";
      this.readout.style.top = "6px";
    };
    const hide = () => {
      hl.setAttribute("visibility", "hidden");
      this.readout.hidden = true;
    };
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointerleave", hide);
  };
  function Legend(host, keys, plots, hidden, labels) {
    host.classList.add("legend");
    host.innerHTML = "";
    for (const k of keys) {
      const st = STYLE[k], b = document.createElement("button");
      b.type = "button";
      const s = el("svg", { viewBox: "0 0 26 12" });
      el("line", { x1: 1, x2: 25, y1: 6, y2: 6, stroke: st.color, "stroke-width": st.w || 1.5, "stroke-dasharray": st.dash || "none" }, s);
      if (st.mark) marker(s, st.mark, 13, 6, st.color, 3.2);
      b.appendChild(s);
      b.appendChild(document.createTextNode(labels && labels[k] || st.label));
      b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", () => {
        if (hidden.has(k)) hidden.delete(k);
        else hidden.add(k);
        b.classList.toggle("off", hidden.has(k));
        b.setAttribute("aria-pressed", String(!hidden.has(k)));
        plots.forEach((p) => p.draw());
      });
      host.appendChild(b);
    }
  }
  function seriesOf(group, keys) {
    return keys.filter((k) => group[k]).map((k) => ({ id: k, key: k, data: group[k], style: STYLE[k] }));
  }
  window.GNCharts = { Plot, Legend, STYLE, K_RAMP, seriesOf, fmt };
})();
