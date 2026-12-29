(function() {
  "use strict";
  const { Plot, Legend, STYLE, K_RAMP, seriesOf } = window.GNCharts;
  const METHODS = ["ours", "maskorder", "pointer", "pairnet", "deltaorder", "nn"];
  const logN = (min, max, ticks) => ({ log: true, min, max, ticks, label: "N", name: "N" });
  function make(host, cls) {
    const d = document.createElement("div");
    if (cls) d.className = cls;
    host.appendChild(d);
    return d;
  }
  function fail(host, what) {
    host.innerHTML = `<div class="loading">Could not load ${what}. The page must be served over http (see README).</div>`;
  }
  function pick(group, keys, extra) {
    return keys.filter((k) => group[k] || k === "ours" && group.gutternet).map((k) => {
      const data = group[k] || group.gutternet;
      return { id: k, key: k, data, style: Object.assign({}, STYLE[k], extra && extra[k]) };
    });
  }
  const constant = (y, x0, x1) => ({ x: [x0, x1], y: [y, y] });
  function scaling(F) {
    const host = document.getElementById("fig-scaling");
    host.innerHTML = "";
    const hidden = /* @__PURE__ */ new Set(), leg = make(host), grid = make(host, "plots two");
    const S = F.scaling_balloons;
    const order = new Plot(make(grid), {
      title: "(a) Ordering",
      hidden,
      aspect: 0.62,
      x: logN(4.3, 640, [5, 10, 20, 40, 120, 256, 512]),
      y: { min: -0.02, max: 0.78, ticks: [0, 0.2, 0.4, 0.6], label: "Kendall τ" },
      shade: { from: 128, to: 640, label: "beyond training\nlength (128)" },
      series: [...pick(S.order, METHODS), { id: "random", key: "random", data: S.order.random, style: STYLE.random }],
      notes: [{ x: 6, y: 0.17, text: "random", dy: 10 }]
    });
    const cloze = new Plot(make(grid), {
      title: "(b) Filling, |K| = N candidates",
      hidden,
      aspect: 0.62,
      x: logN(4.3, 150, [5, 10, 20, 40, 120]),
      y: { min: 0, max: 1.02, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], label: "accuracy" },
      series: [...pick(S.cloze, METHODS), { id: "random", key: "random", data: S.cloze.random, style: STYLE.random }]
    });
    Legend(leg, METHODS, [order, cloze], hidden);
  }
  function kgrid(F) {
    const host = document.getElementById("fig-kgrid");
    host.innerHTML = "";
    const grid = make(host, "plots three"), Ks = ["5", "10", "20", "40", "60", "80", "100", "120"];
    for (const m of METHODS) {
      const g = F.kgrid[m];
      if (!g) continue;
      new Plot(make(grid), {
        title: STYLE[m].label,
        aspect: 0.66,
        digits: 3,
        x: logN(4.3, 150, [5, 20, 120]),
        y: { min: 0, max: 1.02, ticks: [0, 0.5, 1], fmt: (v) => v === 0.5 ? "0.5" : String(v) },
        series: Ks.filter((K) => g[K]).map((K, i) => ({
          id: "K" + K,
          key: "K" + K,
          label: `|K| = ${K}`,
          data: g[K],
          style: { color: K_RAMP[i], w: 1.6, mark: "circle" }
        }))
      });
    }
    const key = make(host, "kkey");
    key.innerHTML = Ks.map((K, i) => `<span><i style="background:${K_RAMP[i]}"></i>|K| = ${K}</span>`).join("");
  }
  function reveal(F) {
    const host = document.getElementById("fig-reveal");
    host.innerHTML = "";
    const hidden = /* @__PURE__ */ new Set(), leg = make(host), grid = make(host, "plots two");
    const R = F.reveal_ratio, rho = { log: false, min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], label: "ρ, share revealed", name: "ρ" };
    const a = new Plot(make(grid), {
      title: "(a) A random subset revealed",
      hidden,
      aspect: 0.62,
      x: rho,
      y: { min: -0.02, max: 1.02, ticks: [0, 0.25, 0.5, 0.75, 1], label: "Kendall τ (solid: slots hidden, dashed: revealed)" },
      series: [
        ...pick(R.subset, ["ours", "maskorder", "pairnet", "deltaorder", "nn"]),
        ...pick(R.subset_known || {}, METHODS, Object.fromEntries(METHODS.map((k) => [k, { dash: "4 3" }]))).map((s) => Object.assign(s, { id: s.id + "_known" })),
        { id: "random", key: "random", data: R.subset.random, style: STYLE.random }
      ]
    });
    const b = new Plot(make(grid), {
      title: "(b) A prefix revealed",
      hidden,
      aspect: 0.62,
      x: rho,
      y: { min: -0.02, max: 1.02, ticks: [0, 0.25, 0.5, 0.75, 1], label: "Kendall τ" },
      series: [...pick(R.prefix, METHODS), { id: "random", key: "random", data: constant(0, 0, 1), style: STYLE.random }]
    });
    Legend(leg, METHODS, [a, b], hidden);
  }
  function panels(F) {
    const host = document.getElementById("fig-panels");
    host.innerHTML = "";
    const hidden = /* @__PURE__ */ new Set(), leg = make(host), grid = make(host, "plots two");
    const P = F.scaling_panels, keys = ["ours", "ours_pre", "qwen_ft", "qwen_zs"].filter((k) => P.order[k]);
    const o = new Plot(make(grid), {
      title: "(a) Ordering",
      hidden,
      aspect: 0.62,
      x: logN(4.3, 150, [5, 10, 20, 40, 120]),
      y: { min: -0.02, max: 0.75, ticks: [0, 0.2, 0.4, 0.6], label: "Kendall τ" },
      series: [...pick(P.order, keys), { id: "random", key: "random", data: P.order.random, style: STYLE.random }]
    });
    const c = new Plot(make(grid), {
      title: "(b) Filling, 5 candidates",
      hidden,
      aspect: 0.62,
      x: logN(4.3, 150, [5, 10, 20, 40, 120]),
      y: { min: 0.1, max: 1, ticks: [0.2, 0.4, 0.6, 0.8, 1], label: "accuracy" },
      series: [...pick(P.cloze, keys), { id: "random", key: "random", data: constant(0.2, 4.3, 150), style: STYLE.random }]
    });
    Legend(leg, keys, [o, c], hidden, { ours: "GutterNet (ours), fine-tuned" });
  }
  function modalities(F) {
    const host = document.getElementById("fig-modalities");
    host.innerHTML = "";
    const tools = make(host, "fig-tools");
    tools.innerHTML = '<div class="seg" role="tablist" aria-label="View"><button data-v="text">text</button><button data-v="image">image</button><button class="active" data-v="multi">multi (both)</button></div>';
    const hidden = /* @__PURE__ */ new Set(), leg = make(host), grid = make(host, "plots two");
    const M = F.modalities;
    const two = { dash: "1.5 3.5", w: 1.3 };
    let plots = [];
    const draw = (v) => {
      grid.innerHTML = "";
      const o = new Plot(make(grid), {
        title: "Ordering",
        hidden,
        aspect: 0.62,
        x: logN(4.3, 150, [5, 10, 20, 40, 120]),
        y: { min: -0.02, max: 0.75, ticks: [0, 0.2, 0.4, 0.6], label: "Kendall τ" },
        series: [...pick(M.order[v], METHODS), { id: "random", key: "random", data: M.order.random, style: STYLE.random }]
      });
      const measured = pick(M.cloze[v], METHODS);
      const twoPts = pick(M.cloze2[v] || {}, METHODS, Object.fromEntries(METHODS.map((k) => [k, two])));
      const c = new Plot(make(grid), {
        title: "Filling, |K| = 5",
        hidden,
        aspect: 0.62,
        x: logN(4.3, 150, [5, 10, 20, 40, 120]),
        y: { min: 0, max: 1.02, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], label: "accuracy" },
        series: [...measured, ...twoPts, { id: "random", key: "random", data: constant(0.2, 4.3, 150), style: STYLE.random }]
      });
      plots = [o, c];
      Legend(leg, METHODS, plots, hidden);
    };
    tools.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      tools.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
      draw(b.dataset.v);
    }));
    draw("multi");
  }
  function charts() {
    fetch("data/paper.json").then((r) => r.json()).then((d) => {
      const F = d.figures;
      for (const [id, fn] of [["fig-scaling", scaling], ["fig-kgrid", kgrid], ["fig-reveal", reveal], ["fig-panels", panels], ["fig-modalities", modalities]]) {
        if (!document.getElementById(id)) continue;
        try {
          fn(F);
        } catch (e) {
          console.error(id, e);
          fail(document.getElementById(id), "this figure");
        }
      }
    }).catch(() => ["fig-scaling", "fig-kgrid", "fig-reveal", "fig-panels", "fig-modalities"].forEach((id) => {
      const h = document.getElementById(id);
      if (h) fail(h, "the data");
    }));
  }
  function comic() {
    const host = document.getElementById("comic");
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const open = (d) => {
      if (host.book) host.book.destroy();
      return host.book = new window.GNBook(host, d);
    };
    const first = (d) => {
      const book = open(d);
      const m = /^#p(\d+)$/.exec(location.hash);
      if (m) book.show(Math.max(0, Math.min(d.pages.length, +m[1]) - 1));
      if (location.hash === "#back") {
        book.cur = book.mode === "spread" ? book.leaves.length : book.leaves.length - 1;
        book.apply(true);
      }
      if (m || location.hash === "#back") host.scrollIntoView({ block: "center" });
    };
    const getList = (u) => fetch(u).then((r) => {
      if (!r.ok) throw new Error("no " + u);
      return r.json();
    });
    Promise.all([getList("data/comics.json"), getList("data/comics_topdown.json").catch(() => null)]).then(([ltr, td]) => {
      const lists = { ltr, td };
      let dec = td && /^#top-?down/.test(location.hash) ? "td" : "ltr", list = lists[dec], i = 0;
      const bar = document.createElement("div");
      bar.className = "comic-switch";
      bar.innerHTML = `<span class="cs-nav"><button type="button" class="cs prev" aria-label="Previous comic"><i class="fa-solid fa-arrow-left"></i></button>
        <span class="cs-label" aria-live="polite"></span>
        <button type="button" class="cs next" aria-label="Next comic"><i class="fa-solid fa-arrow-right"></i></button></span>` + (td ? `<div class="seg cs-dec" role="tablist" aria-label="Decoding">
          <button type="button" data-dec="ltr" title="Generated left→right: each panel is chosen after the last one placed">left→right</button><button type="button" data-dec="td" title="Generated top→down: every gutter of the comic is filled at once, in passes">top→down</button></div>` : "");
      host.parentNode.insertBefore(bar, host.nextSibling);
      const label = bar.querySelector(".cs-label");
      const decB = [...bar.querySelectorAll(".cs-dec button")];
      const mark = () => decB.forEach((b) => {
        b.classList.toggle("active", b.dataset.dec === dec);
        b.setAttribute("aria-pressed", b.dataset.dec === dec);
      });
      mark();
      const cache = {};
      const getJSON = (k) => {
        const u = list[k].json;
        return cache[u] = cache[u] || fetch(u).then((r) => r.json());
      };
      const withCover = (d) => new Promise((res) => {
        const im = new Image();
        im.onload = im.onerror = () => res(d);
        im.src = d.cover.img;
      });
      const ahead = (k) => getJSON(k).then(withCover).catch(() => {
      });
      const name = (c) => c.title ? ` · <i>${esc(c.title)}</i>${c.issue ? " " + esc(c.issue) : ""}` : "";
      let seq = 0;
      const load = (j, isFirst) => {
        const k = (j + list.length) % list.length, tok = ++seq;
        i = k;
        label.innerHTML = `Loading comic ${k + 1} of ${list.length}…`;
        return getJSON(k).then(withCover).then((d) => {
          if (tok !== seq) return;
          label.innerHTML = `Comic ${k + 1} of ${list.length}` + name(list[k]);
          d.onEnd = () => load(i + 1).catch((e) => console.error(e));
          if (isFirst) first(d);
          else open(d);
          setTimeout(() => {
            if (tok === seq) {
              ahead((k + 1) % list.length);
              ahead((k - 1 + list.length) % list.length);
            }
          }, 600);
        });
      };
      bar.querySelector(".prev").addEventListener("click", () => load(i - 1).catch((e) => console.error(e)));
      bar.querySelector(".next").addEventListener("click", () => load(i + 1).catch((e) => console.error(e)));
      decB.forEach((b) => b.addEventListener("click", () => {
        if (b.dataset.dec === dec) return;
        dec = b.dataset.dec;
        list = lists[dec];
        mark();
        load(0).catch((e) => console.error(e));
      }));
      return load(0, true);
    }).catch(() => fetch("data/comic.json").then((r) => r.json()).then(first)).catch((e) => {
      console.error(e);
      fail(host, "the comic");
    });
  }
  function bibtex() {
    const block = document.getElementById("bibtex");
    const copy = (btn) => {
      const text = block.textContent.trim();
      const done = () => {
        const o = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check"></i>';
        setTimeout(() => btn.innerHTML = o, 1200);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => select());
      else select();
    };
    const select = () => {
      const r = document.createRange();
      r.selectNodeContents(block);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    };
    document.querySelectorAll(".copy-code-button").forEach((b) => b.addEventListener("click", () => copy(b)));
    document.querySelectorAll(".copy-bibtex").forEach((a) => a.addEventListener("click", () => setTimeout(() => copy(document.querySelector(".copy-code-button")), 300)));
  }
  document.addEventListener("DOMContentLoaded", () => {
    if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
    comic();
    charts();
    bibtex();
  });
})();
