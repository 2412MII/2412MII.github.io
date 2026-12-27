/* MII Virtual Lab — promo interactions (no dependencies) */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const touchFirst = !finePointer;
  const DOC = document;
  const BODY = DOC.body;
  const RUBBER = 'https://www.bilibili.com/video/BV1GJ411x7h7';

  const store = {
    get(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  /* ======================================================================
     1. Preloader
     ====================================================================== */
  const preloader = $('#preloader');
  function enterSite() {
    BODY.classList.remove('is-loading');
    BODY.classList.add('is-ready');
  }

  if (!preloader || reduceMotion || store.get('mii-promo-seen') === '1') {
    if (preloader) preloader.remove();
    requestAnimationFrame(() => requestAnimationFrame(enterSite));
  } else {
    BODY.classList.add('is-loading');
    const countEl = $('#preloaderCount');
    const barEl = $('#preloaderBar');
    const DUR = 760;
    const t0 = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      store.set('mii-promo-seen', '1');
      enterSite();
      preloader.classList.add('is-done');
      window.setTimeout(() => preloader.remove(), 950);
    };
    const tick = (now) => {
      const p = clamp((now - t0) / DUR, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      if (countEl) countEl.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (barEl) barEl.style.width = `${(e * 100).toFixed(1)}%`;
      if (p < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
    window.setTimeout(finish, 1800);
  }

  /* ======================================================================
     2. Header theme + scroll progress
     ====================================================================== */
  const header = $('#siteHeader');
  const progress = $('#scrollProgress');
  const darkSections = $$('[data-header="dark"]');
  let scrollTicking = false;

  function updateOnScroll() {
    scrollTicking = false;
    const y = window.scrollY || window.pageYOffset || 0;
    if (header) {
      const probe = 34;
      let dark = false;
      for (const el of darkSections) {
        const r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom >= probe) { dark = true; break; }
      }
      header.dataset.theme = dark ? 'dark' : 'light';
      header.classList.toggle('is-scrolled', y > 20);
    }
    if (progress) {
      const max = Math.max(1, DOC.documentElement.scrollHeight - window.innerHeight);
      progress.style.width = `${clamp((y / max) * 100, 0, 100).toFixed(2)}%`;
    }
  }
  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateOnScroll);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ======================================================================
     3. Reveal on scroll + counters
     ====================================================================== */
  const reveals = $$('[data-reveal], .reveal-line');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealIO = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealIO.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach((el) => revealIO.observe(el));
  }

  const counters = $$('[data-count]');
  const fmtCount = (el, value) => {
    const target = Number(el.dataset.count) || 0;
    const pad = Number(el.dataset.pad) || String(target).length;
    return String(Math.round(value)).padStart(pad, '0');
  };
  const animateCounter = (el) => {
    const target = Number(el.dataset.count) || 0;
    const dur = 1500;
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmtCount(el, target * e);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmtCount(el, target);
    };
    requestAnimationFrame(step);
  };
  if (reduceMotion || !('IntersectionObserver' in window)) {
    counters.forEach((el) => { el.textContent = fmtCount(el, Number(el.dataset.count) || 0); });
  } else {
    const counterIO = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          counterIO.unobserve(entry.target);
        }
      }
    }, { threshold: 0.45 });
    counters.forEach((el) => counterIO.observe(el));
  }

  /* ======================================================================
     4. Clock (Asia/Shanghai)
     ====================================================================== */
  const clockEl = $('#clock');
  if (clockEl) {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    const paintClock = () => { clockEl.textContent = `SHANGHAI · ${fmt.format(new Date())}`; };
    paintClock();
    window.setInterval(paintClock, 1000);
  }

  /* ======================================================================
     5. Custom cursor, magnetic elements, parallax layers
     ====================================================================== */
  const cursorDot = $('#cursorDot');
  const cursorRing = $('#cursorRing');

  if (finePointer && !reduceMotion && cursorDot && cursorRing) {
    let cursorActive = false;
    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const ring = { x: mouse.x, y: mouse.y };
    const dot = { x: mouse.x, y: mouse.y };
    let cursorRaf = 0;

    const renderCursor = () => {
      dot.x = lerp(dot.x, mouse.x, 0.6);
      dot.y = lerp(dot.y, mouse.y, 0.6);
      ring.x = lerp(ring.x, mouse.x, 0.16);
      ring.y = lerp(ring.y, mouse.y, 0.16);
      cursorDot.style.transform = `translate3d(${dot.x.toFixed(1)}px, ${dot.y.toFixed(1)}px, 0)`;
      cursorRing.style.transform = `translate3d(${ring.x.toFixed(1)}px, ${ring.y.toFixed(1)}px, 0)`;
      if (Math.abs(ring.x - mouse.x) + Math.abs(ring.y - mouse.y) > 0.2) {
        cursorRaf = requestAnimationFrame(renderCursor);
      } else {
        cursorRaf = 0;
      }
    };
    const wakeCursor = () => {
      if (!cursorRaf) cursorRaf = requestAnimationFrame(renderCursor);
    };

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      mouse.x = e.clientX; mouse.y = e.clientY;
      dot.x = e.clientX; dot.y = e.clientY; ring.x = e.clientX; ring.y = e.clientY;
      if (!cursorActive) {
        cursorActive = true;
        BODY.classList.add('has-cursor');
      }
      wakeCursor();
      // parallax layers in hero
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      $$('.hero [data-depth]').forEach((el) => {
        const depth = Number(el.dataset.depth) || 0;
        el.style.setProperty('--px', `${(-nx * 300 * depth).toFixed(1)}px`);
        el.style.setProperty('--py', `${(-ny * 240 * depth).toFixed(1)}px`);
      });
    }, { passive: true });

    const setHoverState = (target) => {
      const labelled = target && target.closest ? target.closest('[data-cursor]') : null;
      const interactive = target && target.closest ? target.closest('a, button, [data-cursor]') : null;
      cursorRing.classList.toggle('is-label', Boolean(labelled));
      cursorRing.classList.toggle('is-link', Boolean(interactive) && !labelled);
      if (labelled) cursorRing.dataset.label = labelled.dataset.cursor || '';
      else cursorRing.removeAttribute('data-label');
    };
    DOC.addEventListener('pointerover', (e) => setHoverState(e.target), { passive: true });
    DOC.addEventListener('pointerout', (e) => {
      if (!e.relatedTarget) setHoverState(null);
    }, { passive: true });
    DOC.addEventListener('pointerdown', () => cursorRing.classList.add('is-down'), { passive: true });
    DOC.addEventListener('pointerup', () => cursorRing.classList.remove('is-down'), { passive: true });
    document.addEventListener('mouseleave', () => { cursorDot.style.opacity = '0'; cursorRing.style.opacity = '0'; });
    document.addEventListener('mouseenter', () => { cursorDot.style.opacity = ''; cursorRing.style.opacity = ''; });

    // magnetic buttons
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.setProperty('--mx', `${clamp(dx * 0.16, -7, 7).toFixed(1)}px`);
        el.style.setProperty('--my', `${clamp(dy * 0.22, -5, 5).toFixed(1)}px`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--mx', '0px');
        el.style.setProperty('--my', '0px');
      });
    });
  }

  /* ======================================================================
     6. Interactive bench — canvas simulations
     ====================================================================== */
  const bench = $('#bench');
  const stage = $('#benchStage');
  const canvas = $('#labCanvas');
  if (bench && stage && canvas && canvas.getContext) {
    initBench();
  }

  function initBench() {
    const ctx = canvas.getContext('2d');
    const infoEl = $('#benchInfo');
    const tabs = $$('.bench-tab', bench);
    const ui = {
      index: $('#benchIndex'), en: $('#benchEn'), title: $('#benchTitleSmall'), desc: $('#benchDesc'),
      formula: $('#benchFormula'), a: $('#benchReadoutA'), b: $('#benchReadoutB'),
      action: $('#benchAction'), actionText: $('#benchActionText'),
      hudExp: $('#hudExp'), hudHint: $('#hudHint'), hudValue: $('#hudValue'),
    };

    const U = {
      physics: {
        index: '01 / 03', title: '单摆波', en: 'PENDULUM WAVE',
        desc: '13 个摆长依次递增的单摆同时释放。频率的细微差异，让整齐的队列自己走出波浪。',
        formula: 'T = 2π √(L / g)', a: 'g = 9.80 m/s²', b: 'N = 13 个单摆', action: '重新起振',
        exp: 'EXP. 01 — PENDULUM WAVE', hint: 'MOVE TO SHAPE · CLICK TO RESET', hud: 'f₁ = 0.62 Hz · N = 13',
      },
      chem: [
        {
          index: '02 / 03', title: '蓝色沉淀', en: 'BLUE PRECIPITATE',
          desc: '向硫酸铜溶液滴入氢氧化钠，蓝色絮状沉淀缓缓生成；再滴入稀盐酸，沉淀又溶解成蓝绿色溶液。',
          formula: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄', a: 'Cu²⁺ + 2OH⁻ → Cu(OH)₂↓', b: 'pH ≈ 13 · 碱性',
          action: '滴加 NaOH', exp: 'EXP. 02 — BLUE PRECIPITATE', hint: 'CLICK TO ADD REAGENT', hud: 'CuSO₄ 溶液 · 蓝色',
        },
        {
          index: '02 / 03', title: '蓝色沉淀', en: 'Cu(OH)₂ ↓ FORMING',
          desc: '滴入氢氧化钠后，Cu²⁺ 与 OH⁻ 结合，生成难溶的蓝色 Cu(OH)₂ 絮状沉淀。',
          formula: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄', a: 'Cu²⁺ + 2OH⁻ → Cu(OH)₂↓', b: '蓝色絮状沉淀',
          action: '再滴加 NaOH', exp: 'EXP. 02 — BLUE PRECIPITATE', hint: 'CLICK TO ADD REAGENT', hud: 'pH ≈ 13 · 沉淀生成',
        },
        {
          index: '02 / 03', title: '沉淀增多', en: 'MORE PRECIPITATE',
          desc: '继续滴加氢氧化钠，蓝色沉淀明显增多。接下来滴入稀盐酸，看看沉淀会不会消失。',
          formula: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄', a: 'Cu(OH)₂ 不溶于过量 NaOH', b: '沉淀量 ↑',
          action: '滴加稀盐酸', exp: 'EXP. 02 — BLUE PRECIPITATE', hint: 'CLICK TO ADD REAGENT', hud: 'pH ≈ 13 · 沉淀增多',
        },
        {
          index: '02 / 03', title: '沉淀溶解', en: 'PRECIPITATE DISSOLVES',
          desc: '滴入稀盐酸，Cu(OH)₂ 与 H⁺ 反应重新溶解，溶液变成蓝绿色的 CuCl₂ 溶液。',
          formula: 'Cu(OH)₂ + 2HCl → CuCl₂ + 2H₂O', a: 'Cu(OH)₂ + 2H⁺ → Cu²⁺ + 2H₂O', b: '蓝绿色溶液',
          action: '换一份新溶液', exp: 'EXP. 02 — BLUE PRECIPITATE', hint: 'CLICK FOR A FRESH BEAKER', hud: 'pH ≈ 1 · 沉淀溶解',
        },
      ],
      bio: {
        index: '03 / 03', title: 'DNA 双螺旋', en: 'DOUBLE HELIX',
        desc: '两条脱氧核苷酸链反向平行盘旋，碱基对以氢键相连。拖动指针改变观察角度，点击让它解旋。',
        formula: 'A = T · G ≡ C', a: 'A—T · G—C 碱基互补', b: '10.5 bp / 螺旋', action: '解旋 DNA',
        exp: 'EXP. 03 — DNA DOUBLE HELIX', hint: 'MOVE TO TILT · CLICK TO UNWIND', hud: '10.5 bp / 螺旋',
        descUnwind: '氢键被逐个打开，两条链像拉链一样分开。再点一次，让互补碱基重新配对。',
      },
    };

    const state = {
      mode: 'physics',
      W: 1, H: 1, dpr: 1,
      time: 0, last: performance.now(), visible: true,
      pointer: { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, rawX: 0.5, rawY: 0.5, vx: 0, vy: 0, inside: false },
      physics: { t: 0, pulse: 0 },
      chem: {
        stage: 0, color: [38, 102, 244], targetColor: [38, 102, 244],
        drops: [], bubbles: [], precip: [], ripples: [], squeeze: 0, dropColor: [255, 145, 102],
      },
      bio: { unwind: 0, targetUnwind: 0, tiltX: 0, tiltY: 0, dust: [] },
    };

    const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
    const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const scaleRgb = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
    const rand = (a, b) => a + Math.random() * (b - a);

    /* ---------- geometry ---------- */
    function chemGeom() {
      const W = state.W, H = state.H;
      const nw = clamp(W * 0.06, 24, 50);
      const bw = clamp(W * 0.235, 88, 188);
      const y0 = H * 0.105;
      const y1 = H * 0.285;
      const y2 = H * 0.745;
      const y3 = H * 0.875;
      const br = Math.min(28, bw * 0.2);
      const level = lerp(y1, y2, 0.48);
      const halfAt = (y) => {
        if (y <= y1) return nw;
        if (y >= y2) return bw;
        return lerp(nw, bw, (y - y1) / (y2 - y1));
      };
      return { cx: W * 0.5, nw, bw, y0, y1, y2, y3, br, level, halfAt };
    }
    function pipetteTipY(g) {
      return g.y0 + Math.min(62, state.H * 0.105);
    }
    function flaskPath(g) {
      const { cx, nw, bw, y0, y1, y2, y3, br } = g;
      const dy = y2 - y1;
      const p = new Path2D();
      p.moveTo(cx - nw, y0);
      p.lineTo(cx - nw, y1);
      p.bezierCurveTo(cx - nw, y1 + dy * 0.24, cx - bw * 0.56, y1 + dy * 0.6, cx - bw, y2);
      p.lineTo(cx - bw, y3 - br);
      p.quadraticCurveTo(cx - bw, y3, cx - bw + br, y3);
      p.lineTo(cx + bw - br, y3);
      p.quadraticCurveTo(cx + bw, y3, cx + bw, y3 - br);
      p.lineTo(cx + bw, y2);
      p.bezierCurveTo(cx + bw * 0.56, y1 + dy * 0.6, cx + nw, y1 + dy * 0.24, cx + nw, y1);
      p.lineTo(cx + nw, y0);
      p.closePath();
      return p;
    }

    function seedParticles() {
      if (!state.chem.bubbles.length) {
        for (let i = 0; i < 26; i += 1) {
          state.chem.bubbles.push({
            nx: rand(-0.85, 0.85), p: rand(0, 1), speed: rand(0.3, 0.78),
            r: rand(1.4, 4.4), wob: rand(0, TAU),
          });
        }
      }
      if (!state.bio.dust.length) {
        for (let i = 0; i < 30; i += 1) {
          state.bio.dust.push({
            x: Math.random(), y: Math.random(), r: rand(0.7, 2.2),
            a: rand(0.08, 0.3), ph: rand(0, TAU), sp: rand(0.1, 0.35),
          });
        }
      }
    }

    function resizeCanvas() {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      state.W = w; state.H = h;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * state.dpr));
      canvas.height = Math.max(1, Math.round(h * state.dpr));
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      if (!state.chem.bubbles.length || !state.bio.dust.length) seedParticles();
      if (reduceMotion) draw();
    }

    /* ---------- UI sync ---------- */
    function uiData() {
      if (state.mode === 'physics') {
        const x = U.physics;
        return {
          ...x,
          hint: touchFirst ? 'MOVE TO SHAPE · TAP TO RESET' : x.hint,
        };
      }
      if (state.mode === 'chemistry') {
        const x = U.chem[state.chem.stage];
        return { ...x, hint: touchFirst ? x.hint.replace('CLICK', 'TAP') : x.hint };
      }
      const x = U.bio;
      const unwinding = state.bio.targetUnwind > 0.5;
      return {
        ...x,
        title: 'DNA 双螺旋',
        en: unwinding ? 'UNWINDING · 解旋中' : 'DOUBLE HELIX',
        desc: unwinding ? x.descUnwind : x.desc,
        b: unwinding ? '氢键断裂 · 解旋中' : '10.5 bp / 螺旋',
        action: unwinding ? '复原双螺旋' : '解旋 DNA',
        hud: unwinding ? 'UNWOUND · 解旋中' : '10.5 bp / 螺旋',
        hint: touchFirst ? x.hint.replace('CLICK', 'TAP') : x.hint,
      };
    }

    function syncUI(animate) {
      const d = uiData();
      ui.index.textContent = d.index;
      ui.en.textContent = d.en;
      ui.title.textContent = d.title;
      ui.desc.textContent = d.desc;
      ui.formula.textContent = d.formula;
      ui.a.textContent = d.a;
      ui.b.textContent = d.b;
      ui.actionText.textContent = d.action;
      ui.hudExp.textContent = d.exp;
      ui.hudHint.textContent = d.hint;
      ui.hudValue.textContent = d.hud;
      canvas.setAttribute('aria-label', `互动实验：${d.title}。${d.desc}`);
      if (animate && infoEl) {
        infoEl.classList.remove('is-switching');
        void infoEl.offsetWidth;
        infoEl.classList.add('is-switching');
      }
    }

    function resetChem() {
      const c = state.chem;
      c.stage = 0;
      c.color = [38, 102, 244];
      c.targetColor = [38, 102, 244];
      c.drops = [];
      c.ripples = [];
      c.precip = [];
      c.squeeze = 0;
    }

    function setMode(mode) {
      if (state.mode === mode) return;
      state.mode = mode;
      bench.dataset.mode = mode;
      tabs.forEach((tab) => {
        const active = tab.dataset.mode === mode;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.tabIndex = active ? 0 : -1;
      });
      stage.setAttribute('aria-labelledby', `tab-${mode}`);
      state.pointer.x = 0.5; state.pointer.y = 0.5; state.pointer.tx = 0.5; state.pointer.ty = 0.5;
      state.pointer.rawX = 0.5; state.pointer.rawY = 0.5; state.pointer.vx = 0; state.pointer.vy = 0;
      if (mode === 'chemistry') resetChem();
      if (mode === 'biology') { state.bio.unwind = 0; state.bio.targetUnwind = 0; state.bio.tiltX = 0; state.bio.tiltY = 0; }
      if (mode === 'physics') { state.physics.t = 0; state.physics.pulse = 1; }
      syncUI(true);
      if (reduceMotion) draw();
    }

    /* ---------- actions ---------- */
    function ensurePrecip(target) {
      const c = state.chem;
      if (target === 0) {
        c.precip.forEach((p) => { p.targetA = 0; });
        return;
      }
      const alive = c.precip.filter((p) => p.targetA > 0).length;
      const add = Math.max(0, target - alive);
      for (let i = 0; i < add; i += 1) {
        const ang = rand(0, TAU);
        const rad = Math.sqrt(Math.random()) * 0.72;
        c.precip.push({
          nx: Math.cos(ang) * rad, ny: clamp(0.5 + Math.sin(ang) * rad * 0.58, 0.02, 1),
          r: rand(1.8, 4.8), phase: rand(0, TAU), alpha: 0, targetA: rand(0.55, 0.95),
        });
      }
      c.precip.forEach((p) => { if (p.targetA > 0) p.targetA = Math.min(0.96, p.targetA + 0.04); });
    }

    function spawnDrops(color, count) {
      const c = state.chem;
      const g = chemGeom();
      for (let i = 0; i < count; i += 1) {
        c.drops.push({
          x: g.cx + rand(-1, 1) * g.nw * 0.36, y: pipetteTipY(g) - 2, vy: 55,
          delay: i * 0.075, color: color.slice(), r: rand(3.6, 5.2),
        });
      }
    }

    function chemAction() {
      const c = state.chem;
      const prev = c.stage;
      const next = (prev + 1) % 4;
      const targetColors = { 0: [38, 102, 244], 1: [22, 68, 204], 2: [12, 46, 168], 3: [24, 152, 132] };
      const precipTargets = { 0: 0, 1: 30, 2: 78, 3: 0 };
      c.stage = next;
      c.targetColor = targetColors[next];
      if (prev === 2) {
        // adding HCl: cyan-coded drops
        spawnDrops([90, 216, 245], 4);
        c.squeeze = 1.1;
        c.dropColor = [90, 216, 245];
      } else if (prev !== 3) {
        // adding NaOH: amber drops
        spawnDrops([255, 145, 102], 4);
        c.squeeze = 1.1;
        c.dropColor = [255, 145, 102];
      } else {
        c.squeeze = 0;
      }
      ensurePrecip(precipTargets[next]);
      syncUI(true);
    }

    function bioAction() {
      state.bio.targetUnwind = state.bio.targetUnwind > 0.5 ? 0 : 1;
      syncUI(true);
    }

    function act() {
      if (state.mode === 'physics') {
        state.physics.t = 0;
        state.physics.pulse = 1;
      } else if (state.mode === 'chemistry') {
        chemAction();
      } else {
        bioAction();
      }
      if (reduceMotion) draw();
    }

    /* ---------- pointer ---------- */
    function readPointer(e) {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = clamp((e.clientX - r.left) / r.width, 0, 1);
      const ny = clamp((e.clientY - r.top) / r.height, 0, 1);
      const p = state.pointer;
      p.vx = clamp(p.vx + (nx - p.rawX) * 4.2, -2, 2);
      p.vy = clamp(p.vy + (ny - p.rawY) * 4.2, -2, 2);
      p.rawX = nx; p.rawY = ny; p.tx = nx; p.ty = ny; p.inside = true;
    }
    stage.addEventListener('pointermove', readPointer, { passive: true });
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      readPointer(e);
      act();
    });
    stage.addEventListener('pointerleave', () => { state.pointer.inside = false; });
    stage.addEventListener('pointercancel', () => { state.pointer.inside = false; });

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => setMode(tab.dataset.mode));
      tab.addEventListener('keydown', (e) => {
        let target = idx;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') target = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') target = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') target = 0;
        else if (e.key === 'End') target = tabs.length - 1;
        else return;
        e.preventDefault();
        const next = tabs[target];
        setMode(next.dataset.mode);
        next.focus();
      });
    });
    ui.action.addEventListener('click', act);

    /* ---------- update ---------- */
    function update(dt) {
      state.time += dt;
      const p = state.pointer;
      p.vx *= Math.exp(-dt * 4.5);
      p.vy *= Math.exp(-dt * 4.5);
      if (!p.inside) { p.tx += (0.5 - p.tx) * Math.min(1, dt * 0.8); p.ty += (0.5 - p.ty) * Math.min(1, dt * 0.8); }
      p.x += (p.tx - p.x) * Math.min(1, dt * 8);
      p.y += (p.ty - p.y) * Math.min(1, dt * 8);

      if (state.mode === 'physics') {
        state.physics.t += dt;
        state.physics.pulse *= Math.exp(-dt * 1.9);
      } else if (state.mode === 'chemistry') {
        const c = state.chem;
        const k = 1 - Math.exp(-dt * 2.8);
        c.color = c.color.map((v, i) => lerp(v, c.targetColor[i], k));
        c.squeeze = Math.max(0, c.squeeze - dt * 0.9);
        const g = chemGeom();
        c.drops = c.drops.filter((d) => {
          if (d.delay > 0) { d.delay -= dt; return true; }
          d.vy += 920 * dt;
          d.y += d.vy * dt;
          if (d.y >= g.level - 1) {
            c.ripples.push({ x: d.x, r: 3, a: 0.75 });
            return false;
          }
          return true;
        });
        c.ripples = c.ripples.filter((r) => {
          r.r += dt * 74; r.a -= dt * 1.25;
          return r.a > 0.01;
        });
        for (const b of c.bubbles) {
          b.p += b.speed * dt * (1 + Math.abs(p.vy) * 0.6);
          if (b.p > 1) {
            b.p = 0; b.nx = rand(-0.85, 0.85); b.r = rand(1.4, 4.4); b.speed = rand(0.3, 0.78);
          }
        }
        for (const q of c.precip) {
          q.alpha += (q.targetA - q.alpha) * Math.min(1, dt * 2.6);
        }
        c.precip = c.precip.filter((q) => !(q.targetA === 0 && q.alpha < 0.02));
      } else {
        const b = state.bio;
        b.unwind += (b.targetUnwind - b.unwind) * Math.min(1, dt * 3.6);
        b.tiltX += ((p.x - 0.5) * 0.1 - b.tiltX) * Math.min(1, dt * 4);
        b.tiltY += ((p.y - 0.5) * 24 - b.tiltY) * Math.min(1, dt * 4);
      }
    }

    /* ---------- drawing: physics ---------- */
    function drawPhysics() {
      const W = state.W, H = state.H;
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.28, 8, W * 0.5, H * 0.5, Math.max(W, H) * 0.74);
      bg.addColorStop(0, 'rgba(76,141,255,.16)');
      bg.addColorStop(0.45, 'rgba(90,216,245,.06)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // dotted scientific grid
      ctx.fillStyle = 'rgba(122,168,255,.14)';
      const step = W < 520 ? 30 : 38;
      for (let y = H * 0.1; y < H * 0.95; y += step) {
        for (let x = W * 0.05; x < W * 0.96; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, 1, 0, TAU);
          ctx.fill();
        }
      }

      const N = 13;
      const margin = W < 520 ? 24 : Math.max(34, W * 0.075);
      const span = W - margin * 2;
      const y0 = H * 0.165;
      const maxLen = H * 0.69;
      const p = state.pointer;
      const baseAmp = 0.082 + (1 - p.y) * 0.075 + state.physics.pulse * 0.03;
      const tilt = (p.x - 0.5) * 0.9;
      const radius = clamp(W * 0.0138, 6.5, 13);

      // rail
      ctx.strokeStyle = 'rgba(238,244,255,.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin - 20, y0);
      ctx.lineTo(W - margin + 20, y0);
      ctx.stroke();
      for (let k = 0; k < 11; k += 1) {
        const tx = lerp(margin - 16, W - margin + 16, k / 10);
        ctx.beginPath();
        ctx.moveTo(tx, y0 - 4);
        ctx.lineTo(tx, y0 + 4);
        ctx.strokeStyle = k % 5 === 0 ? 'rgba(238,244,255,.32)' : 'rgba(238,244,255,.14)';
        ctx.stroke();
      }

      const pts = [];
      for (let i = 0; i < N; i += 1) {
        const f = i / (N - 1);
        const pivX = margin + span * f;
        const len = maxLen * (1 - i * 0.0016);
        const freq = 0.62 + i * 0.036;
        const phase = state.physics.t * TAU * freq + i * 0.058 + tilt * (f - 0.5) * 1.6;
        const amp = baseAmp * (0.9 + 0.1 * Math.sin(state.physics.t * 0.8 + i * 0.7));
        const ang = amp * Math.sin(phase);
        const bx = pivX + Math.sin(ang) * len;
        const by = y0 + Math.cos(ang) * len;
        pts.push({ pivX, bx, by, f, ang, len, color: f < 0.5 ? mixRgb([76, 141, 255], [90, 216, 245], f * 2) : mixRgb([90, 216, 245], [227, 154, 69], (f - 0.5) * 2) });
      }

      // subtle equilibrium guides
      ctx.strokeStyle = 'rgba(238,244,255,.07)';
      ctx.lineWidth = 1;
      pts.forEach((pt) => {
        ctx.beginPath();
        ctx.moveTo(pt.pivX, y0);
        ctx.lineTo(pt.pivX, y0 + pt.len + radius + 8);
        ctx.stroke();
      });

      // rods
      pts.forEach((pt) => {
        ctx.strokeStyle = 'rgba(238,244,255,.34)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(pt.pivX, y0);
        ctx.lineTo(pt.bx, pt.by);
        ctx.stroke();
      });

      // smooth wave line through bobs
      if (pts.length > 2) {
        const grad = ctx.createLinearGradient(margin, 0, W - margin, 0);
        grad.addColorStop(0, 'rgba(76,141,255,.62)');
        grad.addColorStop(0.5, 'rgba(90,216,245,.7)');
        grad.addColorStop(1, 'rgba(255,210,122,.62)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].bx, pts[0].by);
        for (let i = 1; i < pts.length - 1; i += 1) {
          const mx = (pts[i].bx + pts[i + 1].bx) / 2;
          const my = (pts[i].by + pts[i + 1].by) / 2;
          ctx.quadraticCurveTo(pts[i].bx, pts[i].by, mx, my);
        }
        const lastPt = pts[pts.length - 1];
        ctx.quadraticCurveTo(lastPt.bx, lastPt.by, lastPt.bx, lastPt.by);
        ctx.stroke();
      }

      // pivots + bobs
      ctx.shadowBlur = 0;
      pts.forEach((pt) => {
        ctx.fillStyle = 'rgba(238,244,255,.72)';
        ctx.beginPath();
        ctx.arc(pt.pivX, y0, 2.6, 0, TAU);
        ctx.fill();
      });
      pts.forEach((pt) => {
        ctx.save();
        ctx.shadowColor = rgb(pt.color, 0.85);
        ctx.shadowBlur = 22;
        ctx.fillStyle = rgb(pt.color);
        ctx.beginPath();
        ctx.arc(pt.bx, pt.by, radius, 0, TAU);
        ctx.fill();
        ctx.restore();
        // outer halo ring
        ctx.strokeStyle = rgb(pt.color, 0.32);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pt.bx, pt.by, radius + 5, 0, TAU);
        ctx.stroke();
        // specular
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath();
        ctx.arc(pt.bx - radius * 0.28, pt.by - radius * 0.32, radius * 0.28, 0, TAU);
        ctx.fill();
        // tiny stage label under first / last
        if (pt.f === 0 || pt.f === 1) {
          ctx.fillStyle = 'rgba(238,244,255,.42)';
          ctx.font = '700 9px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(pt.f === 0 ? '01' : String(N), pt.pivX, y0 + 10);
        }
      });

    }

    /* ---------- drawing: chemistry ---------- */
    function drawPipette(g, c) {
      if (c.squeeze <= 0.01) return;
      const alpha = clamp(c.squeeze / 0.3, 0, 1);
      const px = g.cx;
      const top = 9;
      const tipY = pipetteTipY(g);
      const bulbH = 25;
      const stemTop = top + bulbH - 3;
      const stemEnd = lerp(stemTop, tipY, 0.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(238,244,255,.78)';
      ctx.fillStyle = 'rgba(12,35,76,.7)';
      // glass tube (goes through the open neck)
      ctx.beginPath();
      ctx.roundRect(px - 8, stemTop, 16, stemEnd - stemTop, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 8, stemEnd);
      ctx.lineTo(px - 2.8, tipY);
      ctx.lineTo(px + 2.8, tipY);
      ctx.lineTo(px + 8, stemEnd);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // liquid inside tube
      ctx.fillStyle = rgb(c.dropColor, 0.9);
      ctx.beginPath();
      ctx.roundRect(px - 3.2, stemEnd - 16, 6.4, 16, 3);
      ctx.fill();
      // rubber bulb
      ctx.fillStyle = rgb(c.dropColor);
      ctx.beginPath();
      ctx.roundRect(px - 14, top, 28, bulbH, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(4,13,32,.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath();
      ctx.roundRect(px - 8, top + 5, 5, 11, 2.5);
      ctx.fill();
      ctx.restore();
    }

    function drawChemistry() {
      const W = state.W, H = state.H;
      const g = chemGeom();
      const c = state.chem;
      const time = state.time;

      const bg = ctx.createRadialGradient(g.cx, H * 0.5, 10, g.cx, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, 'rgba(76,141,255,.2)');
      bg.addColorStop(0.55, 'rgba(76,141,255,.05)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // soft floor shadow
      const sh = ctx.createRadialGradient(g.cx, g.y3 + 8, 8, g.cx, g.y3 + 8, g.bw * 1.15);
      sh.addColorStop(0, 'rgba(0,0,0,.55)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.translate(0, 8);
      ctx.scale(1, 0.2);
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(g.cx, g.y3 + 8, g.bw * 1.1, 0, TAU);
      ctx.fill();
      ctx.restore();

      const flask = flaskPath(g);

      // liquid
      ctx.save();
      ctx.clip(flask);
      const [lr, lg, lb] = c.color;
      const liq = ctx.createLinearGradient(0, g.level, 0, g.y3);
      liq.addColorStop(0, `rgba(${Math.min(255, lr * 1.15 + 10) | 0},${Math.min(255, lg * 1.18 + 8) | 0},${Math.min(255, lb * 1.1 + 8) | 0},.97)`);
      liq.addColorStop(1, `rgba(${(lr * 0.62) | 0},${(lg * 0.62) | 0},${(lb * 0.74) | 0},.98)`);
      ctx.fillStyle = liq;
      ctx.fillRect(g.cx - g.bw - 20, g.level, g.bw * 2 + 40, g.y3 - g.level + 24);

      const waveY = (x) => g.level + Math.sin(x * 0.036 + time * 2.1) * 3.2 + Math.sin(x * 0.019 - time * 1.45) * 2.2;
      // lighter top band
      ctx.beginPath();
      ctx.moveTo(g.cx - g.bw - 20, waveY(g.cx - g.bw - 20));
      for (let x = g.cx - g.bw - 20; x <= g.cx + g.bw + 20; x += 8) ctx.lineTo(x, waveY(x));
      ctx.lineTo(g.cx + g.bw + 20, g.level + 20);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      ctx.fill();

      // precipitates
      for (const q of c.precip) {
        if (q.alpha < 0.015) continue;
        const y = clamp(g.level + 30 + q.ny * (g.y3 - g.level - 56) + Math.cos(time * 0.62 + q.phase) * 5, g.level + 12, g.y3 - 12);
        const x = g.cx + q.nx * g.halfAt(y) * 0.86 + Math.sin(time * 0.75 + q.phase) * 6;
        ctx.fillStyle = `rgba(150,205,255,${(q.alpha * 0.34).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, q.r * 2.1, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(210,238,255,${(q.alpha * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x - q.r * 0.15, y - q.r * 0.2, q.r, 0, TAU);
        ctx.fill();
      }

      // bubbles
      const swirl = clamp(state.pointer.vx * 1.5, -1, 1);
      for (const b of c.bubbles) {
        const by = lerp(g.y3 - 10, g.level + 8, b.p);
        const bx = g.cx + b.nx * g.halfAt(by) * 0.84 + Math.sin(time * 1.7 + b.wob) * 5 + swirl * 14 * (1 - b.p);
        if (by < g.level + 5) continue;
        ctx.strokeStyle = `rgba(255,255,255,${(0.52 * (1 - b.p * 0.55)).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, TAU);
        ctx.stroke();
        if (b.r > 2.6) {
          ctx.fillStyle = 'rgba(255,255,255,.42)';
          ctx.beginPath();
          ctx.arc(bx - b.r * 0.3, by - b.r * 0.32, b.r * 0.24, 0, TAU);
          ctx.fill();
        }
      }

      // ripples
      for (const r of c.ripples) {
        ctx.strokeStyle = `rgba(255,255,255,${clamp(r.a, 0, 1).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(r.x, g.level + 4, r.r, r.r * 0.26, 0, 0, TAU);
        ctx.stroke();
      }

      // surface highlight
      ctx.beginPath();
      ctx.moveTo(g.cx - g.bw, waveY(g.cx - g.bw));
      for (let x = g.cx - g.bw; x <= g.cx + g.bw; x += 8) ctx.lineTo(x, waveY(x));
      ctx.strokeStyle = 'rgba(255,255,255,.62)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // glass fill + outline
      ctx.save();
      ctx.strokeStyle = 'rgba(238,244,255,.9)';
      ctx.lineWidth = Math.max(2.6, W * 0.0034);
      ctx.lineJoin = 'round';
      ctx.stroke(flask);
      // rim
      ctx.fillStyle = '#0E110D';
      ctx.beginPath();
      ctx.roundRect(g.cx - g.nw - 10, g.y0 - 10, g.nw * 2 + 20, 13, 6.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(238,244,255,.92)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // neck lip lines
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(238,244,255,.32)';
      ctx.beginPath();
      ctx.moveTo(g.cx - g.nw - 2, g.y0 + 11);
      ctx.lineTo(g.cx + g.nw + 2, g.y0 + 11);
      ctx.stroke();
      // graduation marks (following the conical wall)
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(238,244,255,.36)';
      ctx.font = '700 8.5px Manrope, sans-serif';
      ctx.fillStyle = 'rgba(238,244,255,.5)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const grad = ['250', '200', '150', '100'];
      for (let i = 0; i < grad.length; i += 1) {
        const ty = lerp(g.y3 - 22, g.level + 26, i / (grad.length - 1));
        const sx = g.cx + g.halfAt(ty) - 12;
        ctx.beginPath();
        ctx.moveTo(sx - (i % 2 === 0 ? 14 : 8), ty);
        ctx.lineTo(sx, ty);
        ctx.stroke();
        if (i % 2 === 0) ctx.fillText(grad[i], sx - 18, ty);
      }
      // glass highlights
      ctx.strokeStyle = 'rgba(255,255,255,.24)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const ha = { y: lerp(g.y1, g.y2, 0.28) };
      const hb = { y: lerp(g.y1, g.y2, 0.8) };
      ctx.beginPath();
      ctx.moveTo(g.cx - g.halfAt(ha.y) + 20, ha.y);
      ctx.lineTo(g.cx - g.halfAt(hb.y) + 20, hb.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(g.cx - g.nw + 7, g.y0 + 22);
      ctx.lineTo(g.cx - g.nw + 7, g.y1 - 8);
      ctx.stroke();
      // rim highlight
      ctx.strokeStyle = 'rgba(255,255,255,.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.cx - g.nw - 4, g.y0 - 5);
      ctx.lineTo(g.cx - g.nw + 24, g.y0 - 5);
      ctx.stroke();
      ctx.restore();

      // drops
      for (const d of c.drops) {
        if (d.delay > 0) continue;
        ctx.save();
        ctx.fillStyle = rgb(d.color, 0.95);
        ctx.shadowColor = rgb(d.color, 0.9);
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - d.r * 1.8);
        ctx.bezierCurveTo(d.x + d.r * 0.9, d.y - d.r * 0.5, d.x + d.r, d.y + d.r * 0.4, d.x, d.y + d.r);
        ctx.bezierCurveTo(d.x - d.r, d.y + d.r * 0.4, d.x - d.r * 0.9, d.y - d.r * 0.5, d.x, d.y - d.r * 1.8);
        ctx.fill();
        ctx.restore();
      }

      drawPipette(g, c);

    }

    /* ---------- drawing: biology ---------- */
    function strandColor(which, f) {
      if (which === 0) return mixRgb([76, 141, 255], [90, 216, 245], f);
      return mixRgb([227, 154, 69], [255, 210, 122], f);
    }

    function drawBiology() {
      const W = state.W, H = state.H;
      const b = state.bio;
      const time = state.time;

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, 'rgba(90,216,245,.13)');
      bg.addColorStop(0.5, 'rgba(76,141,255,.07)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // dust
      for (const d of b.dust) {
        const dx = ((d.x + time * d.sp * 0.012) % 1) * W;
        const dy = d.y * H + Math.sin(time * 0.5 + d.ph) * 8;
        ctx.fillStyle = `rgba(238,244,255,${(d.a * (0.7 + 0.3 * Math.sin(time + d.ph))).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, d.r, 0, TAU);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(b.tiltX);
      ctx.translate(-W * 0.5, -H * 0.5 + b.tiltY);
      ctx.translate(W * 0.5, H * 0.52);
      ctx.translate(-W * 0.5, -H * 0.52);

      const left = W * 0.08;
      const span = W * 0.84;
      const cy = H * 0.52;
      const amp = clamp(H * 0.225, 64, 170);
      const turns = 2.12;
      const rot = time * 0.62 + (state.pointer.x - 0.5) * 2.2;
      const unwind = b.unwind;
      const sep = unwind * amp * 0.8;

      const point = (t, which) => {
        const a = t * turns * TAU + rot;
        const s = Math.sin(a);
        const z = Math.cos(a);
        const taper = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.82);
        const dir = which === 0 ? -1 : 1;
        const y = cy + s * amp * (1 - 0.34 * unwind * taper) + sep * taper * dir;
        return { x: left + t * span, y, z, s, t };
      };

      // strands as depth-shaded segments
      const SEG = 112;
      for (let which = 0; which < 2; which += 1) {
        for (let i = 0; i < SEG; i += 1) {
          const t0 = i / SEG;
          const t1 = (i + 1) / SEG;
          const a = point(t0, which);
          const c = point(t1, which);
          const zAvg = (a.z + c.z) / 2;
          const depth = zAvg * 0.5 + 0.5;
          const col = strandColor(which, (t0 + t1) / 2);
          ctx.strokeStyle = rgb(col, 0.24 + 0.7 * depth);
          ctx.lineWidth = 1.2 + 2.4 * depth;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
        }
      }

      // rungs (back to front)
      const RUNGS = 30;
      const rungs = [];
      for (let i = 1; i < RUNGS; i += 1) {
        const t = i / RUNGS;
        const a = point(t, 0);
        const bb = point(t, 1);
        rungs.push({ t, i, a, b: bb, z: (a.z + bb.z) / 2 });
      }
      rungs.sort((m, n) => m.z - n.z);

      const pairs = [['A', 'T'], ['T', 'A'], ['G', 'C'], ['C', 'G']];
      const pairColors = [[255, 210, 122], [123, 181, 255], [90, 216, 245], [238, 244, 255]];

      rungs.forEach((r) => {
        const depth = r.z * 0.5 + 0.5;
        const front = r.z > 0;
        const alpha = front ? 0.5 + 0.36 * depth : 0.12 + 0.1 * depth;
        const cut = unwind * 0.19;
        ctx.strokeStyle = `rgba(238,244,255,${alpha.toFixed(3)})`;
        ctx.lineWidth = front ? 1.4 + 1.1 * depth : 1.1;
        ctx.lineCap = 'round';
        const pair = pairs[r.i % 4];
        const col = pairColors[r.i % 4];
        if (unwind > 0.04) {
          const a1 = { x: lerp(r.a.x, r.b.x, 0.5 - cut), y: lerp(r.a.y, r.b.y, 0.5 - cut) };
          const b1 = { x: lerp(r.b.x, r.a.x, 0.5 - cut), y: lerp(r.b.y, r.a.y, 0.5 - cut) };
          ctx.beginPath();
          ctx.moveTo(r.a.x, r.a.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.moveTo(r.b.x, r.b.y);
          ctx.lineTo(b1.x, b1.y);
          ctx.stroke();
          if (front) {
            ctx.fillStyle = rgb(col, 0.9);
            ctx.beginPath(); ctx.arc(a1.x, a1.y, 2.8 + 1.2 * depth, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(238,244,255,.85)';
            ctx.beginPath(); ctx.arc(b1.x, b1.y, 2.8 + 1.2 * depth, 0, TAU); ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.moveTo(r.a.x, r.a.y);
          ctx.lineTo(r.b.x, r.b.y);
          ctx.stroke();
          if (front) {
            ctx.fillStyle = rgb(col, 0.86);
            ctx.beginPath();
            ctx.arc(lerp(r.a.x, r.b.x, 0.5), lerp(r.a.y, r.b.y, 0.5), 2.1 + 0.9 * depth, 0, TAU);
            ctx.fill();
          }
        }
        // base letters on prominent front rungs
        if (front && r.z > 0.18 && r.i % 2 === 0) {
          ctx.font = `700 ${(8 + 3.5 * depth).toFixed(1)}px Manrope, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const la = { x: lerp(r.a.x, r.b.x, 0.28), y: lerp(r.a.y, r.b.y, 0.28) };
          const lb = { x: lerp(r.b.x, r.a.x, 0.28), y: lerp(r.b.y, r.a.y, 0.28) };
          ctx.fillStyle = `rgba(238,244,255,${(0.34 + 0.34 * depth).toFixed(3)})`;
          ctx.fillText(pair[0], la.x, la.y - 10 - 3 * depth);
          ctx.fillText(pair[1], lb.x, lb.y + 11 + 3 * depth);
        }
      });

      // backbone beads
      for (let which = 0; which < 2; which += 1) {
        const col = strandColor(which, 0.5);
        for (let i = 0; i <= RUNGS; i += 1) {
          const t = clamp(i / RUNGS, 0.02, 0.98);
          const pt = point(t, which);
          const f = clamp((t - 0.04) / 0.92, 0, 1);
          const c = strandColor(which, f);
          const depth = pt.z * 0.5 + 0.5;
          const rad = 2.4 + 3.9 * depth;
          if (pt.z > 0) {
            ctx.save();
            ctx.shadowColor = rgb(c, 0.8);
            ctx.shadowBlur = 14;
            ctx.fillStyle = rgb(c, 0.95);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rad, 0, TAU);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = rgb(scaleRgb(c, 0.72), 0.38);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rad, 0, TAU);
            ctx.fill();
          }
        }
      }

      // 5' / 3' end labels
      ctx.font = '700 10px Manrope, sans-serif';
      ctx.fillStyle = 'rgba(238,244,255,.55)';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      const p0 = point(0, 0);
      ctx.fillText("5′", p0.x - 14, p0.y);
      const p1 = point(0, 1);
      ctx.textAlign = 'left';
      ctx.fillText("3′", p1.x - 14, p1.y);
      ctx.restore();

    }

    function draw() {
      if (state.W <= 1 || state.H <= 1) return;
      ctx.clearRect(0, 0, state.W, state.H);
      if (state.mode === 'physics') drawPhysics();
      else if (state.mode === 'chemistry') drawChemistry();
      else drawBiology();
    }

    /* ---------- loop & observers ---------- */
    let resizeRaf = 0;
    function scheduleResize() {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeCanvas();
      });
    }
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(scheduleResize);
      ro.observe(stage);
    } else {
      window.addEventListener('resize', scheduleResize);
    }

    if ('IntersectionObserver' in window) {
      const visIO = new IntersectionObserver((entries) => {
        for (const entry of entries) state.visible = entry.isIntersecting;
      }, { rootMargin: '120px 0px' });
      visIO.observe(bench);
    }

    seedParticles();
    resizeCanvas();
    syncUI(false);

    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - state.last) / 1000));
      state.last = now;
      if (!reduceMotion && state.visible) {
        update(dt);
        draw();
      }
      requestAnimationFrame(loop);
    };
    if (!reduceMotion) {
      state.last = performance.now();
      requestAnimationFrame(loop);
    } else {
      draw();
    }
  }
})();
