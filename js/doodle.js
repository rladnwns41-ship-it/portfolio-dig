// dig Doodle — 관리자가 올린 사진 두들을 보여주는 캔버스 스테이지 (+ 선택 효과).
// app.js 에서 window.DigDoodle 로 사용합니다.
(function () {
  'use strict';

  /* ---------- 그리기 유틸 ---------- */
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const sr = (i) => { const x = Math.sin(i * 91.733 + 7.1) * 43758.5453; return x - Math.floor(x); };

  function heartPath(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.35);
    c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.5, y - s * 1.05, x, y - s * 0.45);
    c.bezierCurveTo(x + s * 0.5, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
    c.closePath();
  }

  /* ---------- 파티클 효과 ---------- */
  function fallers(cfg) {
    return () => {
      let P = [], W = 1, H = 1;
      const make = (init) => cfg.make(W, H, init);
      return {
        resize(w, h) { W = w; H = h; P = Array.from({ length: Math.max(8, Math.round((w * h) / cfg.density)) }, () => make(true)); },
        step(dt, t) { for (const p of P) { cfg.step(p, dt, t, W, H); if (cfg.dead(p, W, H)) Object.assign(p, make(false)); } },
        draw(c, t) { for (const p of P) cfg.draw(c, p, t); c.globalAlpha = 1; },
      };
    };
  }

  const PETAL_PINK = ['#ffc4d6', '#ffb0c8', '#ffd9e4', '#f7a1bd'];
  const PETAL_PLUM = ['#ffffff', '#ffe3ea', '#ffd0dc'];
  const LEAF = ['#e8772e', '#d4502a', '#f2a541', '#b5651d'];
  const petalCfg = (colors) => ({
    density: 9000,
    make: (W, H, init) => ({ x: rand(-W * 0.1, W), y: init ? rand(0, H) : rand(-40, -10), s: rand(4, 9), v: rand(30, 70), vx: rand(10, 35), r: rand(0, TAU), vr: rand(-2, 2), ph: rand(0, TAU), col: pick(colors) }),
    step: (p, dt, t) => { p.y += p.v * dt; p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 25) * dt; p.r += p.vr * dt; },
    dead: (p, W, H) => p.y > H + 20 || p.x > W + 20,
    draw: (c, p, t) => {
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, Math.abs(Math.cos(t * 2 + p.ph)) * 0.6 + 0.4);
      c.fillStyle = p.col; c.globalAlpha = 0.9;
      c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, TAU); c.fill(); c.restore();
    },
  });

  const EFFECTS = {
    none: null,
    snow: fallers({
      density: 4200,
      make: (W, H, init) => ({ x: rand(0, W), y: init ? rand(0, H) : -6, r: rand(1, 3.6), v: rand(20, 45), ph: rand(0, TAU), a: rand(0.5, 1) }),
      step: (p, dt, t) => { p.y += p.v * dt * (p.r / 2); p.x += Math.sin(t * 0.9 + p.ph) * 14 * dt; },
      dead: (p, W, H) => p.y > H + 6,
      draw: (c, p) => { c.globalAlpha = p.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); },
    }),
    confetti: fallers({
      density: 6000,
      make: (W, H, init) => ({ x: rand(0, W), y: init ? rand(0, H) : -10, w: rand(5, 10), h: rand(3, 6), v: rand(50, 110), r: rand(0, TAU), vr: rand(-6, 6), ph: rand(0, TAU), col: pick(['#ff5a5f', '#ffb400', '#00a6ed', '#7fb800', '#f6511d', '#a259ff', '#ffffff']) }),
      step: (p, dt, t) => { p.y += p.v * dt; p.x += Math.sin(t * 2 + p.ph) * 30 * dt; p.r += p.vr * dt; },
      dead: (p, W, H) => p.y > H + 12,
      draw: (c, p, t) => { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, Math.cos(t * 5 + p.ph)); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); },
    }),
    hearts: fallers({
      density: 14000,
      make: (W, H, init) => ({ x: rand(0, W), y: init ? rand(0, H) : H + 20, s: rand(6, 16), v: rand(25, 60), ph: rand(0, TAU), col: pick(['#ff4d7d', '#ff8fab', '#ffc2d1', '#ff2e63']) }),
      step: (p, dt, t) => { p.y -= p.v * dt; p.x += Math.sin(t * 1.5 + p.ph) * 20 * dt; },
      dead: (p) => p.y < -30,
      draw: (c, p, t) => { c.globalAlpha = 0.85; c.fillStyle = p.col; heartPath(c, p.x, p.y, p.s * (1 + Math.sin(t * 4 + p.ph) * 0.08)); c.fill(); },
    }),
    petals: fallers(petalCfg(PETAL_PINK)),
    plum: fallers(petalCfg(PETAL_PLUM)),
    leaves: fallers(petalCfg(LEAF)),
    stars: () => {
      let P = [], W = 1, H = 1, shoot = null, next = 2;
      return {
        resize(w, h) { W = w; H = h; P = Array.from({ length: Math.round((w * h) / 2600) }, () => ({ x: rand(0, w), y: rand(0, h * 0.75), r: rand(0.4, 1.6), s: rand(0.5, 2.5), ph: rand(0, TAU) })); },
        step(dt, t) {
          next -= dt;
          if (next <= 0 && !shoot) { shoot = { x: rand(W * 0.2, W), y: rand(0, H * 0.3), vx: -rand(320, 520), vy: rand(120, 200), life: 1 }; next = rand(2.5, 5); }
          if (shoot) { shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; shoot.life -= dt * 1.2; if (shoot.life <= 0) shoot = null; }
        },
        draw(c, t) {
          c.fillStyle = '#fff';
          for (const p of P) { c.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * p.s + p.ph)); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
          if (shoot) {
            const g = c.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.25, shoot.y - shoot.vy * 0.25);
            g.addColorStop(0, `rgba(255,255,255,${shoot.life})`); g.addColorStop(1, 'rgba(255,255,255,0)');
            c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(shoot.x, shoot.y); c.lineTo(shoot.x - shoot.vx * 0.25, shoot.y - shoot.vy * 0.25); c.stroke();
          }
          c.globalAlpha = 1;
        },
      };
    },
    fireworks: () => {
      let W = 1, H = 1, rockets = [], sparks = [], timer = 0.2;
      const explode = (x, y, hue) => {
        const n = 70, sp = H / 3.2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rand(-0.05, 0.05), v = rand(0.35, 1) * sp;
          sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.1, 1.8), max: 1.8, hue: hue + rand(-15, 15) });
        }
      };
      return {
        resize(w, h) { W = w; H = h; },
        explode,
        step(dt) {
          timer -= dt;
          if (timer <= 0) { rockets.push({ x: rand(W * 0.1, W * 0.9), y: H, vy: -rand(H * 0.9, H * 1.2), ty: rand(H * 0.12, H * 0.45), hue: rand(0, 360) }); timer = rand(0.35, 0.9); }
          rockets = rockets.filter((r) => { r.y += r.vy * dt; if (r.y <= r.ty) { explode(r.x, r.y, r.hue); return false; } return true; });
          sparks = sparks.filter((s) => { s.vx *= 0.985; s.vy = s.vy * 0.985 + H * 0.22 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; return s.life > 0; });
        },
        draw(c) {
          c.save(); c.globalCompositeOperation = 'lighter';
          for (const r of rockets) { c.fillStyle = `hsl(${r.hue},100%,75%)`; c.fillRect(r.x - 1, r.y, 2, 10); }
          for (const s of sparks) { c.globalAlpha = Math.max(0, s.life / s.max); c.fillStyle = `hsl(${s.hue},100%,65%)`; c.beginPath(); c.arc(s.x, s.y, 2, 0, TAU); c.fill(); }
          c.restore();
        },
      };
    },
    balloons: fallers({
      density: 26000,
      make: (W, H, init) => ({ x: rand(0, W), y: init ? rand(H * 0.2, H * 1.2) : H + 60, s: rand(14, 26), v: rand(30, 60), ph: rand(0, TAU), col: pick(['#ff5a5f', '#ffb400', '#00a6ed', '#7fb800', '#a259ff', '#ff7eb6']) }),
      step: (p, dt, t) => { p.y -= p.v * dt; p.x += Math.sin(t + p.ph) * 12 * dt; },
      dead: (p) => p.y < -80,
      draw: (c, p, t) => {
        c.strokeStyle = 'rgba(60,60,60,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y + p.s * 1.2);
        c.quadraticCurveTo(p.x + Math.sin(t * 2 + p.ph) * 8, p.y + p.s * 2.2, p.x, p.y + p.s * 3.2); c.stroke();
        c.fillStyle = p.col; c.beginPath(); c.ellipse(p.x, p.y, p.s, p.s * 1.2, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(p.x - p.s * 0.35, p.y - p.s * 0.45, p.s * 0.22, p.s * 0.35, -0.5, 0, TAU); c.fill();
      },
    }),
    bats: fallers({
      density: 60000,
      make: (W, H, init) => ({ x: init ? rand(0, W) : -40, y: rand(H * 0.08, H * 0.55), s: rand(10, 20), v: rand(60, 120), ph: rand(0, TAU) }),
      step: (p, dt, t) => { p.x += p.v * dt; p.y += Math.sin(t * 2 + p.ph) * 20 * dt; },
      dead: (p, W) => p.x > W + 40,
      draw: (c, p, t) => {
        const f = Math.sin(t * 14 + p.ph) * 0.7, s = p.s;
        c.fillStyle = '#0b0610'; c.beginPath(); c.moveTo(p.x, p.y);
        c.quadraticCurveTo(p.x - s * 0.6, p.y - s * (0.5 + f), p.x - s * 1.4, p.y - s * f * 0.8);
        c.quadraticCurveTo(p.x - s * 0.8, p.y + s * 0.1, p.x, p.y + s * 0.25);
        c.quadraticCurveTo(p.x + s * 0.8, p.y + s * 0.1, p.x + s * 1.4, p.y - s * f * 0.8);
        c.quadraticCurveTo(p.x + s * 0.6, p.y - s * (0.5 + f), p.x, p.y); c.fill();
        c.beginPath(); c.ellipse(p.x, p.y + s * 0.05, s * 0.2, s * 0.3, 0, 0, TAU); c.fill();
      },
    }),
    jamo: fallers({
      density: 11000,
      make: (W, H, init) => ({ x: rand(0, W), y: init ? rand(0, H) : -30, s: rand(14, 34), v: rand(25, 60), r: rand(-0.4, 0.4), vr: rand(-0.8, 0.8), ch: pick([...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ']), col: pick(['#1d1d1d', '#3b3b3b', '#b3261e', '#1f4e8c']) }),
      step: (p, dt) => { p.y += p.v * dt; p.r += p.vr * dt; },
      dead: (p, W, H) => p.y > H + 40,
      draw: (c, p) => { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = 0.55; c.fillStyle = p.col; c.font = `500 ${p.s}px 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`; c.textAlign = 'center'; c.fillText(p.ch, 0, 0); c.restore(); },
    }),
  };

  /* ---------- 스테이지 ---------- */
  function createStage(host) {
    const canvas = document.createElement('canvas');
    canvas.className = 'dd-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    const c = canvas.getContext('2d');
    let W = 1, H = 1, entry = null, fx = null, bursts = [], img = null;
    let raf = 0, last = 0, time = 0, visible = true;
    const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    function resize() {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (fx) fx.resize(W, H);
      render(0);
    }

    function drawPhoto() {
      c.fillStyle = '#0d0d10'; c.fillRect(0, 0, W, H);
      if (img && img.complete && img.naturalWidth) {
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (1 + Math.sin(time * 0.25) * 0.015);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      }
    }

    function render(dt) {
      if (!entry) return;
      time += dt;
      c.save();
      drawPhoto();
      c.restore();
      if (fx) { fx.step(dt, time); c.save(); fx.draw(c, time); c.restore(); }
      if (bursts.length) {
        c.save(); c.globalCompositeOperation = 'lighter';
        bursts = bursts.filter((p) => {
          p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
          c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.col;
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
          return p.life > 0;
        });
        c.restore();
      }
    }

    function loop(now) {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      render(dt);
      schedule();
    }
    function schedule() {
      if (!raf && visible && !document.hidden && !reduce && entry) raf = requestAnimationFrame(loop);
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro ? ro.observe(host) : window.addEventListener('resize', resize);
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); visible ? schedule() : stop(); })
      : null;
    io && io.observe(host);
    const onVis = () => (document.hidden ? stop() : schedule());
    document.addEventListener('visibilitychange', onVis);

    const onDown = (e) => {
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (fx && fx.explode) { fx.explode(x, y, rand(0, 360)); return; }
      const cols = ['#ffd84d', '#ff5a5f', '#4dc3ff', '#ffffff', '#ff8af0', '#8aff8a'];
      for (let i = 0; i < 46; i++) {
        const a = rand(0, TAU), v = rand(80, 320);
        bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rand(0.7, 1.3), r: rand(1.5, 3.5), col: pick(cols) });
      }
    };
    host.addEventListener('pointerdown', onDown);

    resize();

    return {
      host,
      set(e0) {
        let e = e0;
        const sg = [e.key, (e.image || '').length, (e.image || '').slice(-32), e.effect].join('|');
        if (entry && entry.__sg === sg) return;
        e = { ...e, __sg: sg };
        entry = e; bursts = [];
        img = null;
        if (e.image) { img = new Image(); img.onload = () => render(0); img.src = e.image; }
        const make = EFFECTS[e.effect];
        fx = make ? make() : null;
        if (fx) fx.resize(W, H);
        if (reduce) { time = 2; render(0); }
        else { render(0); schedule(); }
      },
      // 캡처/테스트용: 지정 시간만큼 진행
      advance(sec, steps) { const n = steps || Math.ceil(sec * 30); for (let i = 0; i < n; i++) render(sec / n); },
      destroy() {
        stop();
        ro ? ro.disconnect() : window.removeEventListener('resize', resize);
        io && io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        host.removeEventListener('pointerdown', onDown);
        canvas.remove();
      },
    };
  }

    // 업로드 사진 압축 (Firestore 문서 1MB 제한 대응)
  function compressImage(file, maxChars) {
    const limit = maxChars || 900000;
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('이미지 파일만 올릴 수 있어요.')); return; }
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        URL.revokeObjectURL(url);
        const cv = document.createElement('canvas'), cx = cv.getContext('2d');
        let max = 1920, q = 0.88;
        for (let i = 0; i < 14; i++) {
          const sc = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
          cv.width = Math.max(1, Math.round(im.naturalWidth * sc));
          cv.height = Math.max(1, Math.round(im.naturalHeight * sc));
          cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
          cx.drawImage(im, 0, 0, cv.width, cv.height);
          const out = cv.toDataURL('image/jpeg', q);
          if (out.length <= limit) { resolve(out); return; }
          if (q > 0.62) q -= 0.08; else max = Math.round(max * 0.8);
        }
        reject(new Error('이미지가 너무 커서 줄이지 못했어요.'));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없어요.')); };
      im.src = url;
    });
  }

  const EFFECT_LIST = [
    { id: 'none', ko: '없음' }, { id: 'snow', ko: '눈' }, { id: 'confetti', ko: '꽃가루' }, { id: 'hearts', ko: '하트' },
    { id: 'petals', ko: '벚꽃' }, { id: 'leaves', ko: '낙엽' }, { id: 'fireworks', ko: '불꽃놀이' }, { id: 'stars', ko: '별' },
    { id: 'balloons', ko: '풍선' }, { id: 'bats', ko: '박쥐' }, { id: 'jamo', ko: '한글' },
  ];

  window.DigDoodle = { EFFECTS, EFFECT_LIST, createStage, compressImage };
})();
