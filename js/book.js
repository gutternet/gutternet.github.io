(function() {
  "use strict";
  const PERSP = "perspective(2600px) ";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function Book(root, data) {
    this.root = root;
    this.data = data;
    this.cur = 0;
    this.mode = null;
    this.ztop = 100;
    this.onEnd = data.onEnd || null;
    this.aspect = data.aspect || 1.44;
    this.panels = data.pages.flatMap((p, pi) => p.panels.map((q) => Object.assign({ pageIndex: pi }, q)));
    root.innerHTML = "";
    this.stage = div("stage", root);
    this.wrap = div("book-wrap", this.stage);
    this.book = div("book", this.wrap);
    this.prevB = button("nav prev", '<i class="fa-solid fa-chevron-left"></i>', this.stage, () => this.go(-1));
    this.nextB = button("nav next", '<i class="fa-solid fa-chevron-right"></i>', this.stage, () => this.go(1));
    this.where = div("where", this.stage);
    this.prevB.setAttribute("aria-label", "Previous page");
    this.nextB.setAttribute("aria-label", "Next page");
    this.tip = document.createElement("div");
    this.tip.className = "tip";
    this.tip.hidden = true;
    document.body.appendChild(this.tip);
    this.layout();
    let t = null;
    this.ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => this.layout(), 80);
    });
    this.ro.observe(this.stage);
    document.addEventListener("keydown", (e) => {
      if (this.dead || this.ctx) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const r = this.stage.getBoundingClientRect();
      if (r.bottom < 80 || r.top > window.innerHeight - 80) return;
      if (e.key === "ArrowRight") {
        this.go(1);
        e.preventDefault();
      }
      if (e.key === "ArrowLeft") {
        this.go(-1);
        e.preventDefault();
      }
    });
    this.drag();
  }
  function tpl(id) {
    const t = document.getElementById(id);
    return t ? t.innerHTML : "";
  }
  function div(cls, parent, html) {
    const d = document.createElement("div");
    d.className = cls;
    if (html != null) d.innerHTML = html;
    if (parent) parent.appendChild(d);
    return d;
  }
  function button(cls, html, parent, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.innerHTML = html;
    b.addEventListener("click", fn);
    parent.appendChild(b);
    return b;
  }
  Book.prototype.face = function(kind, side, arg) {
    const f = div(`face ${side}`);
    const d = this.data;
    if (kind === "cover") {
      f.classList.add("cover");
      f.innerHTML = `<img class="pg" src="${d.cover.img}" alt="The cover: ${esc(d.cover.title || "a real cover from the collection")}"><div class="spine"></div>`;
      const hint = div("hint", f, '<i class="fa-regular fa-hand-pointer"></i>&nbsp; open the book');
      hint.style.bottom = "6%";
    } else if (kind === "page") {
      const p = d.pages[arg];
      f.innerHTML = `<img class="pg" data-src="${p.img}" alt="Page ${arg + 1}"><div class="spine"></div><div class="light"></div>`;
      for (const q of p.panels) {
        const h = div("hot" + (q.end ? " end" : ""), f);
        Object.assign(h.style, { left: q.box[0] * 100 + "%", top: q.box[1] * 100 + "%", width: q.box[2] * 100 + "%", height: q.box[3] * 100 + "%" });
        h.tabIndex = 0;
        h.setAttribute("role", "button");
        h.setAttribute("aria-label", `Panel ${q.n}: from COMICS book ${q.comic}, page ${q.page}. Show its page.`);
        h.dataset.n = q.n;
        h.addEventListener("pointerenter", (e) => this.showTip(e, q));
        h.addEventListener("pointermove", (e) => this.moveTip(e));
        h.addEventListener("pointerleave", () => this.tip.hidden = true);
        h.addEventListener("click", (e) => {
          if (this.dragged) return;
          e.stopPropagation();
          this.tip.hidden = true;
          this.openCtx(q.n);
        });
        h.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.openCtx(q.n);
          }
        });
      }
    } else if (kind === "insideFront") {
      f.classList.add("inside");
      f.innerHTML = tpl("book-inside-front") + '<div class="spine"></div>';
      const cn = f.querySelector(".cover-name");
      if (cn && d.cover && d.cover.title) cn.innerHTML = `<i>${esc(d.cover.title)}</i>${d.cover.issue ? " " + esc(d.cover.issue) : ""}`;
    } else if (kind === "insideBack") {
      f.classList.add("inside", "inside-back");
      f.innerHTML = tpl("book-inside-back") + '<div class="spine"></div>';
      const books = d.books || [], cols = Math.round(Math.sqrt(books.length)) || 1, rows = Math.ceil(books.length / cols);
      const grid = f.querySelector(".covers");
      if (grid) {
        grid.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
        grid.style.gridTemplateRows = `repeat(${rows},minmax(0,1fr))`;
        grid.innerHTML = books.map((b) => `<img data-src="${b.cover}" alt="COMICS book ${esc(b.comic)}" title="COMICS book ${esc(b.comic)}">`).join("");
      }
    } else if (kind === "backCover") {
      f.classList.add("board");
      f.innerHTML = tpl("book-back-cover");
      const ax = document.querySelector(".publication-links .ai-arxiv"), a = ax && ax.closest("a"), blk = a && a.closest(".link-block");
      const href = a && a.getAttribute("href") && !(blk && blk.hidden) ? a.getAttribute("href") : null;
      const more = f.querySelector(".more");
      if (href && more) {
        const link = document.createElement("a");
        link.className = "more";
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener";
        link.innerHTML = more.innerHTML;
        more.replaceWith(link);
      }
    } else if (kind === "blank") {
      f.classList.add("inside");
    }
    if (side === "front" && kind !== "backCover" && kind !== "cover") div("turn", f).dataset.dir = "1";
    if (side === "back" && kind !== "insideFront" && kind !== "blank") div("turn", f).dataset.dir = "-1";
    if (side === "front" && kind === "page") div("curl", f);
    return f;
  };
  Book.prototype.layout = function() {
    const narrow = this.stage.clientWidth < 660;
    this.stage.classList.toggle("narrow", narrow);
    const sw = this.stage.clientWidth - (narrow ? 20 : 112);
    const maxH = Math.min(window.innerHeight * 0.78, 980);
    const single = narrow;
    let pw = single ? Math.min(sw, maxH / this.aspect) : Math.min(sw / 2 - 14, maxH / this.aspect);
    pw = Math.max(180, Math.floor(pw));
    const ph = Math.round(pw * this.aspect);
    const mode = single ? "single" : "spread";
    this.pw = pw;
    this.ph = ph;
    this.wrap.style.width = (single ? pw : 2 * pw) + "px";
    this.wrap.style.height = ph + "px";
    this.wrap.style.overflow = single ? "hidden" : "visible";
    if (mode !== this.mode) {
      const page = this.mode ? this.pageOf(this.cur) : 0;
      this.mode = mode;
      this.build();
      this.cur = this.posOf(page);
      this.apply(true);
    } else this.apply(true);
    this.fitLines();
    if (document.fonts && !this.fontsHooked) {
      this.fontsHooked = true;
      document.fonts.ready.then(() => this.fitLines());
    }
  };
  Book.prototype.sequence = function() {
    return [["cover"], ["insideFront"], ...this.data.pages.map((_, i) => ["page", i]), ["insideBack"], ["backCover"]];
  };
  Book.prototype.fitLines = function() {
    this.book.querySelectorAll(".fit-line").forEach((el) => {
      el.style.fontSize = "100px";
      el.style.whiteSpace = "nowrap";
      const w = el.clientWidth, sw = el.scrollWidth;
      if (w && sw) el.style.fontSize = Math.max(6, Math.floor(100 * w / sw * 0.98)) + "px";
    });
  };
  Book.prototype.build = function() {
    this.book.innerHTML = "";
    this.shadow = div("shadow", this.book);
    this.edgeL = div("edges l", this.book);
    this.edgeR = div("edges r", this.book);
    const seq = this.sequence();
    this.leaves = [];
    if (this.mode === "spread") {
      for (let i = 0; i < seq.length; i += 2) {
        const lf = div("leaf", this.book);
        lf.appendChild(this.face(seq[i][0], "front", seq[i][1]));
        lf.appendChild(this.face(seq[i + 1][0], "back", seq[i + 1][1]));
        this.leaves.push(lf);
      }
    } else {
      for (const s of seq) {
        const lf = div("leaf", this.book);
        lf.style.left = "0";
        lf.style.width = "100%";
        lf.appendChild(this.face(s[0], "front", s[1]));
        lf.appendChild(this.face("blank", "back"));
        this.leaves.push(lf);
      }
      this.shadow.style.left = "0";
      this.shadow.style.width = "100%";
    }
    this.leaves.forEach((lf, i) => {
      lf.style.transform = PERSP + "rotateY(0deg)";
      lf.addEventListener("transitionend", (e) => {
        if (e.target === lf && e.propertyName === "transform") {
          lf.classList.remove("turning");
          this.restack();
        }
      });
    });
    this.book.addEventListener("click", (e) => {
      if (this.dragged || e.target.closest('[contenteditable="true"]')) return;
      if (e.target.closest("a")) {
        e.stopPropagation();
        return;
      }
      const t = e.target.closest(".turn");
      if (t) {
        this.go(+t.dataset.dir);
        return;
      }
      const face = e.target.closest(".face");
      if (!face) return;
      if (face.classList.contains("cover") || face.classList.contains("board")) {
        this.go(face.classList.contains("cover") ? 1 : -1);
        return;
      }
      if (e.target.closest(".hot")) return;
      this.go(face.classList.contains("front") ? 1 : -1);
    });
  };
  Book.prototype.pageOf = function(cur) {
    return this.mode === "spread" ? cur < this.leaves.length ? 2 * cur : 2 * cur - 1 : cur;
  };
  Book.prototype.posOf = function(face) {
    return this.mode === "spread" ? Math.min(this.leaves.length, Math.floor((face + 1) / 2)) : Math.min(this.leaves.length - 1, face);
  };
  Book.prototype.restack = function() {
    const L = this.leaves.length;
    this.leaves.forEach((lf, i) => {
      const turned = i < this.cur;
      if (!lf.classList.contains("turning")) lf.style.zIndex = turned ? 10 + i : 10 + 2 * L - i;
      lf.querySelector(".face.front").style.pointerEvents = turned ? "none" : "";
      lf.querySelector(".face.back").style.pointerEvents = turned ? "" : "none";
    });
  };
  Book.prototype.apply = function(instant) {
    const L = this.leaves.length;
    this.leaves.forEach((lf, i) => {
      if (instant) lf.style.transition = "none";
      lf.classList.toggle("flipped", i < this.cur);
      lf.style.transform = PERSP + `rotateY(${i < this.cur ? -180 : 0}deg)`;
      if (instant) {
        void lf.offsetWidth;
        lf.style.transition = "";
      }
    });
    this.restack();
    this.frame(instant);
  };
  Book.prototype.loadNear = function() {
    const L = this.leaves.length, c = this.cur;
    for (let i = Math.max(0, c - 1); i <= Math.min(L - 1, c + 1); i++) {
      this.leaves[i].querySelectorAll("img[data-src]").forEach((im) => {
        im.src = im.dataset.src;
        im.removeAttribute("data-src");
      });
    }
  };
  Book.prototype.frame = function(instant) {
    this.loadNear();
    const L = this.leaves.length, pw = this.pw;
    if (instant) this.book.style.transition = "none";
    if (this.mode === "spread") {
      const closedFront = this.cur === 0, closedBack = this.cur === L;
      this.book.style.transform = closedFront ? `translateX(${-pw / 2}px)` : closedBack ? `translateX(${pw / 2}px)` : "none";
      this.book.classList.toggle("open", !closedFront && !closedBack);
      this.book.classList.toggle("back", closedBack);
      this.shadow.style.left = closedBack ? "0" : closedFront ? "50%" : "0";
      this.shadow.style.width = closedFront || closedBack ? "50%" : "100%";
      const read = Math.min(this.cur, L - 1), left = L - this.cur;
      this.edgeL.style.width = (closedFront ? 0 : Math.max(0, read) * 1.6) + "px";
      this.edgeR.style.width = (closedBack ? 0 : Math.max(0, left - 1) * 1.6) + "px";
    } else {
      this.book.style.transform = "none";
      this.book.classList.toggle("open", this.cur > 0);
      this.edgeL.style.width = "0px";
      this.edgeR.style.width = "0px";
    }
    if (instant) {
      void this.book.offsetWidth;
      this.book.style.transition = "";
    }
    this.status();
  };
  Book.prototype.status = function() {
    const L = this.leaves.length, P = this.data.pages.length;
    let s;
    if (this.mode === "spread") {
      if (this.cur === 0) s = "the cover";
      else if (this.cur === L) s = "the back cover";
      else {
        const l = 2 * this.cur - 2, r = 2 * this.cur - 1;
        const name = (k) => k === 0 ? "inside cover" : k <= P ? "page " + k : "inside back cover";
        s = name(l) + " · " + name(r);
        if (l >= 1 && r <= P) s = `pages ${l}–${r}`;
      }
    } else {
      const k = this.cur;
      s = k === 0 ? "the cover" : k === 1 ? "inside cover" : k <= P + 1 ? `page ${k - 1} of ${P}` : k === P + 2 ? "inside back cover" : "the back cover";
    }
    this.where.textContent = s;
    this.prevB.disabled = this.cur === 0;
    const atEnd = this.mode === "spread" ? this.cur === L : this.cur === L - 1;
    this.nextB.disabled = atEnd && !this.onEnd;
    this.nextB.setAttribute("aria-label", atEnd && this.onEnd ? "Next comic" : "Next page");
    this.nextB.title = atEnd && this.onEnd ? "Next comic" : "";
  };
  Book.prototype.go = function(dir) {
    const L = this.leaves.length, max = this.mode === "spread" ? L : L - 1;
    const next = this.cur + dir;
    if (dir > 0 && next > max && this.onEnd) {
      this.onEnd();
      return;
    }
    if (next < 0 || next > max) return;
    const lf = this.leaves[dir > 0 ? this.cur : this.cur - 1];
    lf.style.zIndex = ++this.ztop;
    lf.classList.add("turning");
    this.cur = next;
    lf.classList.toggle("flipped", dir > 0);
    lf.style.transform = PERSP + `rotateY(${dir > 0 ? -180 : 0}deg)`;
    lf.querySelector(".face.front").style.pointerEvents = dir > 0 ? "none" : "";
    lf.querySelector(".face.back").style.pointerEvents = dir > 0 ? "" : "none";
    this.frame(false);
  };
  Book.prototype.drag = function() {
    let st = null;
    this.book.style.touchAction = "pan-y";
    this.book.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest('[contenteditable="true"]')) return;
      const face = e.target.closest(".face");
      if (!face) return;
      st = { x: e.clientX, y: e.clientY, front: face.classList.contains("front"), id: e.pointerId, on: false };
      this.dragged = false;
    });
    window.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x;
      if (!st.on) {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - st.y)) return;
        const dir = st.front ? dx < 0 ? 1 : this.mode === "single" ? -1 : 0 : dx > 0 ? -1 : 0;
        if (!dir) {
          st = null;
          return;
        }
        const L = this.leaves.length, max = this.mode === "spread" ? L : L - 1;
        if (dir > 0 && this.cur >= max || dir < 0 && this.cur <= 0) {
          st = null;
          return;
        }
        st.on = true;
        st.dir = dir;
        st.lf = this.leaves[dir > 0 ? this.cur : this.cur - 1];
        st.lf.classList.add("dragging", "turning");
        st.lf.style.zIndex = ++this.ztop;
        this.tip.hidden = true;
      }
      const span = this.mode === "spread" ? this.pw * 1.6 : this.pw * 1.2;
      let a = st.dir > 0 ? Math.min(180, Math.max(0, -dx / span * 180)) : 180 - Math.min(180, Math.max(0, dx / span * 180));
      st.a = a;
      st.lf.style.transform = PERSP + `rotateY(${-a}deg)`;
    });
    const end = (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (st.on) {
        this.dragged = true;
        setTimeout(() => this.dragged = false, 0);
        const lf = st.lf, done = st.dir > 0 ? st.a > 55 : st.a < 125;
        lf.classList.remove("dragging");
        if (done) {
          this.cur += st.dir;
          lf.classList.toggle("flipped", st.dir > 0);
          lf.style.transform = PERSP + `rotateY(${st.dir > 0 ? -180 : 0}deg)`;
          lf.querySelector(".face.front").style.pointerEvents = st.dir > 0 ? "none" : "";
          lf.querySelector(".face.back").style.pointerEvents = st.dir > 0 ? "" : "none";
          this.frame(false);
        } else {
          lf.style.transform = PERSP + `rotateY(${st.dir > 0 ? 0 : -180}deg)`;
        }
      }
      st = null;
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  Book.prototype.showTip = function(e, q) {
    if (e.pointerType === "touch") return;
    this.tip.innerHTML = `${q.end ? "<b>The ending</b> · " : ""}Panel ${q.n} of ${this.panels.length}<br><span class="tk">from COMICS book ${esc(q.comic)}, page ${q.page} · click to see its page</span>`;
    this.tip.hidden = false;
    this.moveTip(e);
  };
  Book.prototype.moveTip = function(e) {
    const t = this.tip, w = t.offsetWidth, h = t.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = e.clientY - h - 14;
    t.style.left = x + "px";
    t.style.top = y + "px";
  };
  Book.prototype.openCtx = function(n) {
    const q = this.panels.find((p) => p.n === n);
    if (!q) return;
    this.closeCtx();
    const N = this.panels.length;
    const book = (this.data.books || []).find((b) => b.comic === q.comic);
    const ov = div("ctx");
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", `Panel ${n}, from COMICS book ${q.comic}, page ${q.page}`);
    ov.innerHTML = `<button class="ctx-close" aria-label="Close">&times;</button>
      <div class="ctx-card"><div class="ctx-left"><div class="crop"></div></div>
      <div class="ctx-right">
        <h4>${q.end ? "The ending, panel " : "Panel "}${n} of ${N}</h4>
        <div class="meta">From COMICS book ${esc(q.comic)}, page ${q.page}${q.of ? `, panel ${q.idx + 1} of ${q.of} in reading order` : ""}.
          ${q.end ? "A real last panel: its story ends here." : n === 1 ? "The first panel after the cover, chosen to follow it." : ""}</div>
        ${q.only ? `<div class="ctx-only">The rest of this page is not shown because of offensive content.</div>` : `<div class="ctx-page"><img src="${q.src}" alt="Page ${q.page} of COMICS book ${esc(q.comic)}"><div class="box"></div></div>`}
        ${q.text ? `<div class="ctx-text">&ldquo;${esc(q.text)}&rdquo;<div class="tk" style="font-style:normal;color:#777;font-size:12px;margin-top:4px">its balloons, as our OCR reads them</div></div>` : ""}
        <div class="ctx-nav"><button class="btn-mini" data-d="-1" ${n === 1 ? "disabled" : ""}><i class="fa-solid fa-chevron-left"></i> previous panel</button>
        ${book ? `<img src="${book.cover}" alt="" style="height:52px;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,.3)" title="the cover of COMICS book ${esc(q.comic)}">` : ""}
        <button class="btn-mini" data-d="1" ${n === N ? "disabled" : ""}>next panel <i class="fa-solid fa-chevron-right"></i></button></div>
      </div></div>`;
    document.body.appendChild(ov);
    this.ctx = ov;
    const box = ov.querySelector(".box");
    if (box) Object.assign(box.style, { left: q.sbox[0] * 100 + "%", top: q.sbox[1] * 100 + "%", width: q.sbox[2] * 100 + "%", height: q.sbox[3] * 100 + "%" });
    const crop = ov.querySelector(".crop"), left = ov.querySelector(".ctx-left");
    const ar = q.sbox[2] * q.sw / (q.sbox[3] * q.sh);
    const fit = () => {
      const mw = left.clientWidth - 28, mh = Math.min(window.innerHeight * 0.86, left.clientHeight || 600) - 28;
      let w = Math.min(mw, 900), h = w / ar;
      if (h > mh) {
        h = mh;
        w = h * ar;
      }
      const bw = w / q.sbox[2];
      Object.assign(crop.style, {
        width: w + "px",
        height: h + "px",
        backgroundImage: `url("${q.src}")`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${bw}px auto`,
        backgroundPosition: `${-q.sbox[0] * bw}px ${-q.sbox[1] * (bw * q.sh / q.sw)}px`,
        boxShadow: "0 4px 16px rgba(0,0,0,.5)"
      });
    };
    requestAnimationFrame(fit);
    ov.addEventListener("click", (e) => {
      if (e.target === ov || e.target.closest(".ctx-close")) this.closeCtx();
      const b = e.target.closest("[data-d]");
      if (b) this.openCtx(n + +b.dataset.d);
    });
    this.ctxKey = (e) => {
      if (e.key === "Escape") this.closeCtx();
      if (e.key === "ArrowRight" && n < N) this.openCtx(n + 1);
      if (e.key === "ArrowLeft" && n > 1) this.openCtx(n - 1);
    };
    document.addEventListener("keydown", this.ctxKey);
    ov.querySelector(".ctx-close").focus();
    this.show(q.pageIndex);
  };
  Book.prototype.closeCtx = function() {
    if (!this.ctx) return;
    this.ctx.remove();
    this.ctx = null;
    document.removeEventListener("keydown", this.ctxKey);
  };
  Book.prototype.show = function(pageIndex) {
    const target = this.posOf(pageIndex + 2);
    if (target !== this.cur) {
      this.cur = target;
      this.apply(true);
    }
  };
  Book.prototype.destroy = function() {
    this.dead = true;
    if (this.ro) this.ro.disconnect();
    if (this.ctx) this.closeCtx();
    if (this.tip && this.tip.parentNode) this.tip.parentNode.removeChild(this.tip);
  };
  window.GNBook = Book;
})();
