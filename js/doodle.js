// dig Doodle — 특별한 날마다 바뀌는 구글 두들 스타일 캔버스 애니메이션.
// app.js 에서 window.DigDoodle 로 사용합니다.
(function () {
  'use strict';

  /* ---------- 두들 목록 ---------- */
  const LIST = [
    { key: 'christmas', theme: 'christmas', effect: 'snow', icon: '🎄',
      name: { ko: '크리스마스', en: 'Christmas' },
      desc: { ko: '눈 오고요. 트리 반짝이고요. 산타는 아직 안 왔고요.', en: 'Snow falling, tree blinking, Santa not here yet.' } },
    { key: 'newyear', theme: 'newyear', effect: 'fireworks', icon: '🎆',
      name: { ko: '새해', en: 'New Year' },
      desc: { ko: '새해 복 많이 받으시고요. 불꽃도 터지고요.', en: 'Happy new year. Fireworks included.' } },
    { key: 'seollal', theme: 'seollal', effect: 'plum', icon: '🪁',
      name: { ko: '설날', en: 'Seollal' },
      desc: { ko: '연 날리고요. 떡국 먹고요. 한 살 더 먹고요.', en: 'Kites up, tteokguk down, one year older.' } },
    { key: 'valentine', theme: 'valentine', effect: 'hearts', icon: '💌',
      name: { ko: '발렌타인데이', en: "Valentine's Day" },
      desc: { ko: '초콜릿은 못 받았고요. 하트는 많이 띄웠고요.', en: 'No chocolate received. Plenty of hearts sent.' } },
    { key: 'spring', theme: 'spring', effect: 'petals', icon: '🌸',
      name: { ko: '벚꽃', en: 'Cherry Blossom' },
      desc: { ko: '벚꽃 떨어지고요. 시험 기간이고요.', en: 'Petals falling. Exams too.' } },
    { key: 'children', theme: 'children', effect: 'balloons', icon: '🎈',
      name: { ko: '어린이날', en: "Children's Day" },
      desc: { ko: '풍선 날아가고요. 아직 어린이 하고 싶고요.', en: 'Balloons up. Still want to be a kid.' } },
    { key: 'chuseok', theme: 'chuseok', effect: 'stars', icon: '🌕',
      name: { ko: '추석', en: 'Chuseok' },
      desc: { ko: '보름달 뜨고요. 소원은 도메인이고요.', en: 'Full moon. My wish is a domain name.' } },
    { key: 'hangul', theme: 'hangul', effect: 'jamo', icon: 'ㄱ',
      name: { ko: '한글날', en: 'Hangul Day' },
      desc: { ko: 'ㄱㄴㄷ 떨어지고요. 세종대왕님 감사하고요.', en: 'Letters falling. Thank you, King Sejong.' } },
    { key: 'halloween', theme: 'halloween', effect: 'bats', icon: '🎃',
      name: { ko: '할로윈', en: 'Halloween' },
      desc: { ko: '박쥐 날아다니고요. 버그가 제일 무섭고요.', en: 'Bats flying. Bugs are scarier.' } },
    { key: 'default', theme: 'default', effect: 'stars', icon: '✦',
      name: { ko: '평범한 날', en: 'Just a day' },
      desc: { ko: '특별한 날이 아니어도 별은 떠 있고요.', en: 'Nothing special. Stars are out, though.' } },
  ];

  const THUMB = {
    default: 'linear-gradient(160deg,#18181d,#0d0d10)',
    christmas: 'linear-gradient(160deg,#1d3366,#0a1430)',
    newyear: 'linear-gradient(160deg,#121a3d,#03040c)',
    valentine: 'linear-gradient(160deg,#6b1736,#2b0716)',
    seollal: 'linear-gradient(160deg,#8a2a1e,#4a0f12)',
    spring: 'linear-gradient(160deg,#ffd6e3,#fff3f6)',
    children: 'linear-gradient(160deg,#7cc8ff,#dff3ff)',
    chuseok: 'linear-gradient(160deg,#1a1f48,#060a1c)',
    hangul: 'linear-gradient(160deg,#f3ead6,#e6d9bb)',
    halloween: 'linear-gradient(160deg,#3a1430,#12061f)',
  };

  /* ---------- 그리기 유틸 ---------- */
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const sr = (i) => { const x = Math.sin(i * 91.733 + 7.1) * 43758.5453; return x - Math.floor(x); };

  function vgrad(c, W, H, top, bottom) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  function glowCircle(c, x, y, r, color, glow) {
    const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * glow);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * glow, 0, TAU); c.fill();
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }

  function heartPath(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.35);
    c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.5, y - s * 1.05, x, y - s * 0.45);
    c.bezierCurveTo(x + s * 0.5, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
    c.closePath();
  }

  function starPath(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }

  // "dig" 글자 — 글자마다 살짝 통통 튀게
  function word(c, W, H, t, o) {
    const text = o.text || 'dig';
    const size = o.size || H * 0.42;
    c.save();
    c.font = `${o.weight || 400} ${size}px Fraunces, Georgia, serif`;
    c.textBaseline = 'alphabetic';
    const widths = [...text].map((ch) => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + (text.length - 1) * size * 0.02;
    let x = (o.cx != null ? o.cx : W / 2) - total / 2;
    const base = o.y != null ? o.y : H * 0.66;
    const out = [];
    [...text].forEach((ch, i) => {
      const y = base + Math.sin(t * 1.7 + i * 0.9) * (o.bob != null ? o.bob : size * 0.02);
      if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = size * 0.18; }
      c.fillStyle = o.colors ? o.colors[i % o.colors.length] : o.color || '#fff';
      c.fillText(ch, x, y);
      const m = c.measureText(ch);
      out.push({ ch, x, y, w: widths[i], top: y - (m.actualBoundingBoxAscent || size * 0.7) });
      x += widths[i] + size * 0.02;
    });
    c.restore();
    return out;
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

  /* ---------- 장면 (테마) ---------- */
  const THEMES = {
    default(c, W, H, t) {
      vgrad(c, W, H, '#0d0d10', '#1a1a20');
      word(c, W, H, t, { color: '#f5f5f5', cx: W / 2, y: H * 0.64, weight: 300 });
    },

    christmas(c, W, H, t) {
      vgrad(c, W, H, '#0a1430', '#1d3366');
      glowCircle(c, W * 0.12, H * 0.2, H * 0.07, '#fff6dc', 2.6);
      // 언덕
      c.fillStyle = '#c9d6ec';
      c.beginPath(); c.moveTo(0, H * 0.8); c.quadraticCurveTo(W * 0.3, H * 0.66, W * 0.6, H * 0.78); c.quadraticCurveTo(W * 0.85, H * 0.7, W, H * 0.76); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = '#f3f7ff';
      c.beginPath(); c.moveTo(0, H * 0.86); c.quadraticCurveTo(W * 0.45, H * 0.76, W, H * 0.88); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      // 트리
      const tx = W * 0.78, base = H * 0.86, th = H * 0.62;
      c.fillStyle = '#5b3a24'; c.fillRect(tx - th * 0.04, base - th * 0.1, th * 0.08, th * 0.12);
      const tiers = [['#1f6f4a', 0.0, 0.42], ['#238553', 0.28, 0.34], ['#2a9a60', 0.52, 0.26]];
      tiers.forEach(([col, off, half]) => {
        const bottom = base - th * 0.08 - th * off, top = bottom - th * 0.48;
        c.fillStyle = col; c.beginPath(); c.moveTo(tx, top); c.lineTo(tx + th * half, bottom); c.lineTo(tx - th * half, bottom); c.fill();
      });
      // 전구
      const lightCols = ['#ff4d4d', '#ffd84d', '#4dc3ff', '#ff8af0', '#8aff8a'];
      for (let i = 0; i < 26; i++) {
        const fy = sr(i) * 0.85 + 0.1;
        const y = base - th * 0.08 - th * fy;
        const halfW = th * 0.42 * (1 - fy) * 0.9;
        const x = tx + (sr(i + 50) * 2 - 1) * halfW;
        const on = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
        c.globalAlpha = on; glowCircle(c, x, y, th * 0.011, lightCols[i % lightCols.length], 3);
      }
      c.globalAlpha = 1;
      // 별
      const sy = base - th * 0.08 - th * 0.52 - th * 0.48;
      const ps = 1 + Math.sin(t * 3) * 0.08;
      c.save(); c.shadowColor = '#ffe680'; c.shadowBlur = 24 + Math.sin(t * 3) * 10;
      c.fillStyle = '#ffd84d'; starPath(c, tx, sy, th * 0.06 * ps, Math.sin(t) * 0.15); c.fill(); c.restore();
      // 선물
      [[-0.2, '#e63946', '#ffd84d'], [0.16, '#3a86ff', '#ffffff']].forEach(([dx, a, b], i) => {
        const s = th * (0.1 - i * 0.015), x = tx + th * dx - s / 2, y = base - s * 0.85;
        c.fillStyle = a; c.fillRect(x, y, s, s); c.fillStyle = b; c.fillRect(x + s * 0.42, y, s * 0.16, s); c.fillRect(x, y + s * 0.4, s, s * 0.16);
      });
      // 글자 + 산타 모자
      const L = word(c, W, H, t, { color: '#ffffff', cx: W * 0.38, y: H * 0.7, weight: 500, glow: 'rgba(160,200,255,0.5)' });
      const d = L[0];
      if (d) {
        const hx = d.x + d.w * 0.7, hy = d.top + H * 0.01, hs = H * 0.13, tilt = -0.25 + Math.sin(t * 1.7) * 0.05;
        c.save(); c.translate(hx, hy); c.rotate(tilt);
        c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(-hs * 0.55, 0); c.quadraticCurveTo(-hs * 0.1, -hs * 1.2, hs * 0.75, -hs * 0.7); c.lineTo(hs * 0.55, 0); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, hs * 0.62, hs * 0.16, 0, 0, TAU); c.fill();
        c.beginPath(); c.arc(hs * 0.78, -hs * 0.7, hs * 0.14, 0, TAU); c.fill();
        c.restore();
      }
    },

    newyear(c, W, H, t, e) {
      vgrad(c, W, H, '#03040c', '#121a3d');
      // 도시 실루엣
      c.fillStyle = '#05060d';
      let x = 0, i = 0;
      while (x < W) {
        const bw = W * (0.03 + sr(i) * 0.05), bh = H * (0.08 + sr(i + 9) * 0.22);
        c.fillRect(x, H - bh, bw + 1, bh);
        c.fillStyle = 'rgba(255,214,107,0.55)';
        for (let wy = H - bh + 8; wy < H - 6; wy += 10) for (let wx = x + 4; wx < x + bw - 4; wx += 8) if (sr(wx * 3 + wy) > 0.72) c.fillRect(wx, wy, 3, 4);
        c.fillStyle = '#05060d';
        x += bw; i++;
      }
      word(c, W, H, t, { color: '#ffd56b', cx: W / 2, y: H * 0.56, weight: 500, glow: 'rgba(255,200,80,0.6)', size: H * 0.36 });
      c.save(); c.fillStyle = 'rgba(255,233,170,0.85)'; c.font = `500 ${H * 0.06}px 'JetBrains Mono', monospace`; c.textAlign = 'center';
      c.fillText('HAPPY NEW YEAR', W / 2, H * 0.68); c.restore();
    },

    valentine(c, W, H, t) {
      vgrad(c, W, H, '#2b0716', '#6b1736');
      const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 3)), 8) * 0.12;
      c.save(); c.shadowColor = '#ff4d7d'; c.shadowBlur = 40; c.fillStyle = 'rgba(255,77,125,0.32)';
      heartPath(c, W / 2, H * 0.52, H * 0.42 * beat); c.fill(); c.restore();
      word(c, W, H, t, { color: '#ffe0ea', cx: W / 2, y: H * 0.66, weight: 500 });
    },

    seollal(c, W, H, t) {
      vgrad(c, W, H, '#4a0f12', '#8a2a1e');
      // 물결 무늬
      c.strokeStyle = 'rgba(255,220,170,0.08)'; c.lineWidth = 2;
      for (let r = 0; r < 6; r++) for (let k = -1; k < W / 60 + 1; k++) { c.beginPath(); c.arc(k * 60 + (r % 2) * 30, H * 0.15 + r * 30, 26, Math.PI, 0); c.stroke(); }
      // 방패연
      const kx = W * 0.78 + Math.sin(t * 0.7) * W * 0.03, ky = H * 0.3 + Math.sin(t * 1.1) * H * 0.04, ks = H * 0.2, rot = Math.sin(t * 0.9) * 0.12;
      c.strokeStyle = 'rgba(255,240,210,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(kx, ky + ks * 0.5); c.quadraticCurveTo(W * 0.7, H * 0.8, W * 0.55, H * 1.05); c.stroke();
      c.save(); c.translate(kx, ky); c.rotate(rot);
      c.strokeStyle = '#ffe36e'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, ks * 0.55);
      for (let s = 1; s <= 12; s++) c.lineTo(Math.sin(t * 4 + s * 0.8) * ks * 0.18, ks * 0.55 + s * ks * 0.1); c.stroke();
      c.fillStyle = '#fff8ea'; c.fillRect(-ks * 0.4, -ks * 0.55, ks * 0.8, ks * 1.1);
      c.fillStyle = '#c8102e'; c.fillRect(-ks * 0.4, -ks * 0.55, ks * 0.8, ks * 0.14);
      c.fillStyle = '#003478'; c.fillRect(-ks * 0.4, ks * 0.41, ks * 0.8, ks * 0.14);
      c.fillStyle = '#8a2a1e'; c.beginPath(); c.arc(0, 0, ks * 0.15, 0, TAU); c.fill();
      c.restore();
      word(c, W, H, t, { color: '#fff1d6', cx: W * 0.36, y: H * 0.7, weight: 500 });
    },

    spring(c, W, H, t) {
      vgrad(c, W, H, '#ffe3ec', '#fff7f9');
      c.strokeStyle = '#6b4636'; c.lineCap = 'round';
      const branch = (x, y, a, len, w, d) => {
        if (d === 0) return;
        const sway = Math.sin(t * 0.8 + d) * 0.03;
        const x2 = x + Math.cos(a + sway) * len, y2 = y + Math.sin(a + sway) * len;
        c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
        if (d <= 2) { c.fillStyle = '#ffb7cc'; c.beginPath(); c.arc(x2, y2, 6 + d * 2, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x2, y2, 2, 0, TAU); c.fill(); }
        branch(x2, y2, a - 0.45, len * 0.72, w * 0.68, d - 1);
        branch(x2, y2, a + 0.35, len * 0.7, w * 0.68, d - 1);
      };
      branch(-10, H * 0.05, 0.35, H * 0.22, 10, 5);
      branch(W + 10, H * 0.02, Math.PI - 0.45, H * 0.18, 9, 4);
      word(c, W, H, t, { color: '#6b2c43', cx: W / 2, y: H * 0.7, weight: 500 });
    },

    children(c, W, H, t) {
      vgrad(c, W, H, '#7cc8ff', '#e3f5ff');
      const sx = W * 0.14, sy = H * 0.22, sr2 = H * 0.09;
      c.save(); c.translate(sx, sy); c.rotate(t * 0.4); c.strokeStyle = '#ffcf33'; c.lineWidth = 4; c.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * sr2 * 1.3, Math.sin(a) * sr2 * 1.3); c.lineTo(Math.cos(a) * sr2 * 1.7, Math.sin(a) * sr2 * 1.7); c.stroke(); }
      c.restore(); glowCircle(c, sx, sy, sr2, '#ffd84d', 1.6);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i++) {
        const cx = ((t * 18 * (i + 1) + i * W * 0.4) % (W + 200)) - 100, cy = H * (0.15 + i * 0.12);
        c.beginPath(); c.arc(cx, cy, 22, 0, TAU); c.arc(cx + 24, cy - 10, 26, 0, TAU); c.arc(cx + 50, cy, 20, 0, TAU); c.fill();
      }
      c.fillStyle = '#7fd46b'; c.beginPath(); c.moveTo(0, H * 0.88); c.quadraticCurveTo(W / 2, H * 0.8, W, H * 0.9); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      word(c, W, H, t, { colors: ['#ff5a5f', '#ffb400', '#00a6ed'], cx: W / 2, y: H * 0.68, weight: 600, bob: H * 0.03 });
    },

    chuseok(c, W, H, t) {
      vgrad(c, W, H, '#060a1c', '#1a1f48');
      const mx = W * 0.7, my = H * 0.42, mr = H * 0.26;
      glowCircle(c, mx, my, mr, '#ffe9a8', 1.5);
      c.fillStyle = 'rgba(214,180,100,0.35)';
      c.beginPath(); c.ellipse(mx + mr * 0.05, my + mr * 0.25, mr * 0.28, mr * 0.2, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(mx - mr * 0.2, my + mr * 0.05, mr * 0.13, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(mx - mr * 0.25, my - mr * 0.2, mr * 0.04, mr * 0.15, -0.2, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(mx - mr * 0.14, my - mr * 0.21, mr * 0.04, mr * 0.15, 0.25, 0, TAU); c.fill();
      c.strokeStyle = '#0d1430'; c.lineWidth = 2;
      for (let i = 0; i < W / 6; i++) {
        const x = i * 6 + sr(i) * 4, h = H * (0.06 + sr(i + 3) * 0.1), sw = Math.sin(t * 1.4 + i * 0.3) * 8;
        c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + sw * 0.5, H - h * 0.5, x + sw, H - h); c.stroke();
      }
      word(c, W, H, t, { color: '#ffe9a8', cx: W * 0.3, y: H * 0.66, weight: 500, glow: 'rgba(255,220,140,0.4)' });
    },

    hangul(c, W, H, t) {
      c.fillStyle = '#f3ead6'; c.fillRect(0, 0, W, H);
      const g = H / 9; c.strokeStyle = 'rgba(190,60,50,0.18)'; c.lineWidth = 1;
      for (let x = (W % g) / 2; x < W; x += g) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = (H % g) / 2; y < H; y += g) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      const L = word(c, W, H, t, { color: '#1d1d1d', cx: W / 2, y: H * 0.66, weight: 600 });
      const last = L[L.length - 1];
      if (last) {
        const s = H * 0.13, x = last.x + last.w + H * 0.04, y = H * 0.66 - s;
        c.save(); c.translate(x + s / 2, y + s / 2); c.rotate(-0.06 + Math.sin(t) * 0.02);
        c.fillStyle = '#b3261e'; c.fillRect(-s / 2, -s / 2, s, s);
        c.fillStyle = '#f3ead6'; c.font = `700 ${s * 0.42}px 'Noto Serif KR', serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('디그', 0, 2); c.restore();
      }
    },

    halloween(c, W, H, t) {
      vgrad(c, W, H, '#12061f', '#3a1430');
      glowCircle(c, W * 0.82, H * 0.25, H * 0.13, '#ffb347', 2.2);
      c.fillStyle = '#0b0610';
      c.beginPath(); c.moveTo(0, H * 0.85); c.quadraticCurveTo(W * 0.3, H * 0.75, W * 0.6, H * 0.86); c.quadraticCurveTo(W * 0.8, H * 0.8, W, H * 0.84); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      [[0.12, 0.9, 0.08], [0.88, 0.92, 0.065], [0.24, 0.93, 0.05]].forEach(([px, py, s], i) => {
        const x = W * px, y = H * py, r = H * s;
        c.fillStyle = '#e8772e'; c.beginPath(); c.ellipse(x, y, r * 1.25, r, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r * 0.5, r, 0, 0, TAU); c.stroke();
        c.fillStyle = '#3b6b2a'; c.fillRect(x - 2, y - r - 6, 4, 8);
        c.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 7 + i * 2)); c.fillStyle = '#ffe36e';
        c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.15); c.lineTo(x - r * 0.25, y - r * 0.45); c.lineTo(x - r * 0.05, y - r * 0.15); c.fill();
        c.beginPath(); c.moveTo(x + r * 0.5, y - r * 0.15); c.lineTo(x + r * 0.25, y - r * 0.45); c.lineTo(x + r * 0.05, y - r * 0.15); c.fill();
        c.beginPath(); c.moveTo(x - r * 0.55, y + r * 0.2); c.quadraticCurveTo(x, y + r * 0.65, x + r * 0.55, y + r * 0.2); c.quadraticCurveTo(x, y + r * 0.4, x - r * 0.55, y + r * 0.2); c.fill();
        c.globalAlpha = 1;
      });
      c.save(); c.translate(Math.sin(t * 9) * 1.2, 0);
      word(c, W, H, t, { color: '#ff9a3c', cx: W * 0.45, y: H * 0.64, weight: 600, glow: 'rgba(255,120,40,0.55)' });
      c.restore();
    },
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
      if (entry.image) drawPhoto();
      else (THEMES[entry.theme] || THEMES.default)(c, W, H, time, entry);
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
      set(e) {
        if (entry && entry.key === e.key) return;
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

    // 정지 화면 썸네일 (카드용)
  const snapCache = {};
  function snapshot(entry, w, h) {
    const k = entry.key + '|' + w + 'x' + h;
    if (snapCache[k]) return snapCache[k];
    const cv = document.createElement('canvas');
    cv.width = w * 2; cv.height = h * 2;
    const c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    (THEMES[entry.theme] || THEMES.default)(c, w, h, 1.2, entry);
    const mk = EFFECTS[entry.effect];
    if (mk) { const fx = mk(); fx.resize(w, h); for (let i = 0; i < 40; i++) fx.step(0.05, i * 0.05); fx.draw(c, 2); }
    return (snapCache[k] = cv.toDataURL('image/jpeg', 0.85));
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

  window.DigDoodle = { LIST, THUMB, THEMES, EFFECTS, EFFECT_LIST, createStage, snapshot, compressImage };
})();
