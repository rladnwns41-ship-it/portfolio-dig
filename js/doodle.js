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

  /* ---------- 파티클 효과 (에셋 기반) ---------- */
  // 에셋: assets/fx/k_*.png (Kenney Particle Pack, CC0) · e_*.png (Microsoft Fluent Emoji 3D, MIT)
  const ASSET_BASE = (() => {
    try { const s = document.currentScript && document.currentScript.src; if (s) return new URL('../assets/fx/', s).href; } catch (e) { /* ignore */ }
    return 'assets/fx/';
  })();
  const imgs = {};
  const img = (n) => {
    if (!imgs[n]) { const i = new Image(); i.decoding = 'async'; i.src = ASSET_BASE + n + '.png'; imgs[n] = i; }
    return imgs[n];
  };
  const ready = (i) => i.complete && i.naturalWidth > 0;
  const spriteCache = {};
  // n: 파일 이름, tint: 'r,g,b' (흰색 텍스처에 색 입히기), hue: 색상 회전(3D 에셋 색 바꾸기)
  function sprite(n, tint, hue) {
    const k = n + '|' + (tint || '') + '|' + (hue || 0);
    if (spriteCache[k]) return spriteCache[k];
    const im = img(n);
    if (!ready(im)) return null;
    if (!tint && !hue) return (spriteCache[k] = im);
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const g = cv.getContext('2d');
    if (hue) { if ('filter' in g) g.filter = `hue-rotate(${hue}deg) saturate(1.1)`; g.drawImage(im, 0, 0); }
    else { g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${tint})`; g.fillRect(0, 0, cv.width, cv.height); }
    return (spriteCache[k] = cv);
  }
  function blit(c, sp, x, y, w, h, rot, sx, sy, a) {
    if (!sp || a <= 0.003) return;
    c.save(); c.translate(x, y);
    if (rot) c.rotate(rot);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.globalAlpha = Math.min(1, a);
    c.drawImage(sp, -w / 2, -h / 2, w, h);
    c.restore();
  }
  const opt = (v) => (Array.isArray(v) ? rand(v[0], v[1]) : v);

  // 공통 파티클 엔진 — 효과는 아래 설정으로만 정의
  function emitter(cfg) {
    return () => {
      let P = [], W = 1, H = 1;
      const looks = cfg.looks; // [{ n, tint, hue }]
      const make = (init) => {
        const s = opt(cfg.size), sp = opt(cfg.speed || 0), look = pick(looks);
        const p = { look, s, sp, ph: rand(0, TAU), rot: opt(cfg.rot0 || [0, 0]), vr: opt(cfg.spin || 0), a: opt(cfg.alpha || 1), life: 0, ls: opt(cfg.life || 0.5), x: rand(0, W), y: rand(0, H), vx: 0, vy: 0 };
        switch (cfg.motion) {
          case 'fall': p.y = init ? rand(-s, H) : -s; p.x = rand(-W * 0.05, W * 1.05); break;
          case 'rise': p.y = init ? rand(0, H + s) : H + s; break;
          case 'wind': p.x = init ? rand(-W * 0.2, W) : rand(-W * 0.4, W * 0.8); p.y = init ? rand(-s, H) : -s; break;
          case 'across': p.x = init ? rand(-s, W) : -s * 1.5; p.y = rand(H * (cfg.band ? cfg.band[0] : 0.1), H * (cfg.band ? cfg.band[1] : 0.6)); break;
          case 'drift': p.vx = rand(-1, 1) * sp; p.vy = rand(-1, 1) * sp; break;
          case 'twinkle': p.life = init ? rand(0, 1) : 0; break;
          default: break;
        }
        return p;
      };
      const alive = (p) => {
        const m = cfg.margin || p.s;
        switch (cfg.motion) {
          case 'fall': return p.y < H + m && p.x < W + m * 2;
          case 'rise': return p.y > -m && p.life < 1;
          case 'wind': return p.y < H + m && p.x < W + m;
          case 'across': return p.x < W + m * 1.5;
          case 'twinkle': return p.life < 1;
          default: return true;
        }
      };
      return {
        resize(w, h) {
          W = w; H = h;
          const n = Math.max(cfg.min || 4, Math.min(cfg.max || 200, Math.round((w * h) / cfg.density)));
          P = Array.from({ length: n }, () => make(true));
        },
        step(dt, t) {
          for (const p of P) {
            const sway = cfg.sway ? Math.sin(t * (cfg.swayF || 1.2) + p.ph) * cfg.sway : 0;
            switch (cfg.motion) {
              case 'fall': p.y += p.sp * dt; p.x += (sway + (cfg.drift || 0)) * dt; break;
              case 'rise': p.y -= p.sp * dt; p.x += sway * dt; if (cfg.life) p.life += dt * p.ls; break;
              case 'wind': p.y += p.sp * dt; p.x += p.sp * (cfg.windX || 1) * dt; break;
              case 'across': p.x += p.sp * dt; p.y += Math.sin(t * (cfg.swayF || 2) + p.ph) * (cfg.sway || 20) * dt; break;
              case 'drift':
                p.vx += Math.sin(t * 0.7 + p.ph) * p.sp * 0.6 * dt; p.vy += Math.cos(t * 0.9 + p.ph) * p.sp * 0.6 * dt;
                p.vx *= 0.99; p.vy *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt;
                if (p.x < -p.s) p.x = W + p.s; if (p.x > W + p.s) p.x = -p.s; if (p.y < -p.s) p.y = H + p.s; if (p.y > H + p.s) p.y = -p.s;
                break;
              case 'twinkle': p.life += dt * p.ls; break;
              default: break;
            }
            p.rot += p.vr * dt;
            if (!alive(p)) Object.assign(p, make(false));
          }
        },
        draw(c, t) {
          c.save();
          if (cfg.blend) c.globalCompositeOperation = cfg.blend;
          for (const p of P) {
            let a = p.a, s = p.s, sx = 1, sy = 1;
            if (cfg.motion === 'twinkle') { const k = Math.sin(Math.PI * Math.min(1, p.life)); a *= k; s *= 0.4 + 0.6 * k; }
            if (cfg.motion === 'rise' && cfg.fadeTop) a *= Math.min(1, p.y / (H * cfg.fadeTop));
            if (cfg.motion === 'rise' && cfg.life) a *= 1 - p.life;
            if (cfg.pulse) a *= 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(t * cfg.pulse + p.ph)), 2);
            if (cfg.flip) sx = Math.cos(t * cfg.flip + p.ph);
            if (cfg.flipY) sy = 0.45 + 0.55 * Math.abs(Math.cos(t * cfg.flipY + p.ph));
            if (cfg.flap) sx = 0.25 + 0.75 * Math.abs(Math.sin(t * cfg.flap + p.ph));
            if (cfg.flapY) sy = 0.35 + 0.65 * Math.abs(Math.sin(t * cfg.flapY + p.ph));
            if (cfg.glow) {
              c.save(); c.globalCompositeOperation = 'lighter';
              blit(c, sprite(cfg.glow.n, cfg.glow.tint), p.x, p.y + (cfg.glow.dy || 0) * s, s * cfg.glow.scale, s * cfg.glow.scale, 0, 1, 1, a * cfg.glow.alpha * (cfg.glow.flicker ? 0.8 + 0.2 * Math.sin(t * 9 + p.ph) : 1));
              c.restore();
            }
            const look = p.look;
            const sp = sprite(look.n, look.tint, look.hue);
            if (cfg.streak) {
              const ang = Math.atan2(cfg.motion === 'wind' ? 1 : 1, cfg.motion === 'wind' ? (cfg.windX || 1) : 0) - Math.PI / 2;
              blit(c, sp, p.x, p.y, s * cfg.streak, s, cfg.motion === 'wind' ? -Math.atan(cfg.windX || 0) : (cfg.tilt || 0), 1, 1, a);
              void ang;
            } else {
              blit(c, sp, p.x, p.y, s, s * (cfg.aspect || 1), p.rot, sx, sy, a);
            }
          }
          c.restore();
        },
      };
    };
  }

  const L = (n, tint, hue) => ({ n, tint, hue });
  const WHITE = '255,255,255';

  const EFFECTS = {
    none: null,

    /* 날씨 · 계절 */
    snow: emitter({ looks: [L('k_circle_05', WHITE)], motion: 'fall', density: 5200, max: 240, size: [4, 11], speed: [22, 55], sway: 14, swayF: 0.8, alpha: [0.55, 0.95] }),
    snowflake: emitter({ looks: [L('e_snowflake')], motion: 'fall', density: 26000, max: 40, size: [18, 34], speed: [26, 50], sway: 18, spin: [-0.8, 0.8], rot0: [0, TAU], alpha: [0.75, 1] }),
    snowstorm: emitter({ looks: [L('k_circle_05', WHITE)], motion: 'wind', windX: 1.1, density: 2200, max: 420, size: [3, 9], speed: [160, 280], alpha: [0.4, 0.9] }),
    rain: emitter({ looks: [L('k_trace_07', '210,228,255')], motion: 'wind', windX: -0.12, density: 2400, max: 380, size: [30, 52], streak: 0.25, speed: [700, 980], alpha: [0.4, 0.75] }),
    lightning: () => {
      let W = 1, H = 1, timer = 1.2, flash = 0, bolt = null;
      return {
        resize(w, h) { W = w; H = h; },
        step(dt) {
          timer -= dt; flash = Math.max(0, flash - dt * 2.4);
          if (timer <= 0) { flash = 1; bolt = { n: pick(['k_spark_05', 'k_spark_06']), x: rand(W * 0.15, W * 0.85), h: H * rand(0.7, 1), flip: Math.random() < 0.5 ? -1 : 1 }; timer = rand(2.6, 5.5); }
          if (flash <= 0) bolt = null;
        },
        draw(c) {
          if (!flash) return;
          c.save();
          c.globalAlpha = flash * 0.3; c.fillStyle = '#dfe8ff'; c.fillRect(0, 0, W, H);
          c.globalCompositeOperation = 'lighter';
          if (bolt) {
            blit(c, sprite('k_circle_05', '150,180,255'), bolt.x, bolt.h * 0.35, bolt.h * 0.9, bolt.h * 0.9, 0, 1, 1, flash * 0.35);
            blit(c, sprite(bolt.n, '225,235,255'), bolt.x, bolt.h * 0.45, bolt.h * 0.9, bolt.h * 0.9, 0, bolt.flip, 1, Math.min(1, flash * 1.5));
          }
          c.restore();
        },
      };
    },
    fog: emitter({ looks: [L('k_smoke_01', WHITE), L('k_smoke_04', WHITE), L('k_smoke_07', WHITE)], motion: 'drift', density: 26000, max: 30, min: 8, size: [180, 420], speed: [6, 14], spin: [-0.05, 0.05], rot0: [0, TAU], alpha: [0.08, 0.16] }),
    petals: emitter({ looks: [L('e_cherry_blossom')], motion: 'fall', drift: 22, density: 15000, max: 80, size: [16, 30], speed: [30, 60], sway: 26, spin: [-1.4, 1.4], rot0: [0, TAU], flipY: 1.6, alpha: [0.85, 1] }),
    leaves: emitter({ looks: [L('e_fallen_leaf'), L('e_maple_leaf')], motion: 'fall', drift: 26, density: 18000, max: 60, size: [20, 36], speed: [34, 66], sway: 30, spin: [-1.6, 1.6], rot0: [0, TAU], flipY: 1.4, alpha: [0.9, 1] }),
    flowers: emitter({ looks: [L('e_tulip'), L('e_cherry_blossom'), L('e_tulip', null, 60), L('e_tulip', null, 200)], motion: 'fall', drift: 10, density: 20000, max: 50, size: [20, 34], speed: [30, 55], sway: 22, spin: [-1.2, 1.2], rot0: [0, TAU], alpha: [0.9, 1] }),
    clover: emitter({ looks: [L('e_four_leaf_clover')], motion: 'fall', drift: 12, density: 22000, max: 45, size: [18, 30], speed: [30, 55], sway: 24, spin: [-1.4, 1.4], rot0: [0, TAU], flipY: 1.5, alpha: [0.9, 1] }),

    /* 반짝임 */
    sparkle: emitter({ looks: [L('k_star_06', '255,246,224'), L('k_star_07', WHITE), L('k_star_08', '255,236,200')], motion: 'twinkle', blend: 'lighter', density: 15000, max: 90, size: [18, 46], life: [0.35, 0.8], rot0: [0, 0.6], spin: [-0.4, 0.4], alpha: [0.75, 1] }),
    stars: () => {
      const base = emitter({ looks: [L('k_star_01', WHITE), L('k_circle_05', WHITE)], motion: 'drift', blend: 'lighter', density: 3200, max: 260, size: [3, 9], speed: [0, 0.5], pulse: 1.6, alpha: [0.5, 1] })();
      let W = 1, H = 1, shoot = null, next = 2;
      return {
        resize(w, h) { W = w; H = h; base.resize(w, h); },
        step(dt, t) {
          base.step(dt, t); next -= dt;
          if (next <= 0 && !shoot) { shoot = { x: rand(W * 0.35, W), y: rand(0, H * 0.3), vx: -rand(380, 520), vy: rand(140, 200), life: 1 }; next = rand(3, 6); }
          if (shoot) { shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; shoot.life -= dt * 1.3; if (shoot.life <= 0) shoot = null; }
        },
        draw(c, t) {
          base.draw(c, t);
          if (!shoot) return;
          c.save(); c.globalCompositeOperation = 'lighter';
          const ang = Math.atan2(shoot.vy, shoot.vx) + Math.PI / 2, len = Math.min(W, H) * 0.35;
          blit(c, sprite('k_trace_01', WHITE), shoot.x - Math.cos(ang - Math.PI / 2) * len * 0.5, shoot.y - Math.sin(ang - Math.PI / 2) * len * 0.5, len * 0.12, len, ang, 1, 1, shoot.life);
          blit(c, sprite('k_flare_01', WHITE), shoot.x, shoot.y, 36, 36, 0, 1, 1, shoot.life);
          c.restore();
        },
      };
    },
    meteor: () => {
      let W = 1, H = 1, M = [], timer = 0;
      return {
        resize(w, h) { W = w; H = h; },
        step(dt) {
          timer -= dt;
          if (timer <= 0) { const v = rand(520, 820); M.push({ x: rand(W * 0.2, W * 1.25), y: rand(-H * 0.25, H * 0.35), vx: -v, vy: v * 0.48, life: 1, len: rand(0.25, 0.45) * Math.min(W, H) }); timer = rand(0.16, 0.5); }
          M = M.filter((m) => { m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt * 0.85; return m.life > 0 && m.x > -300; });
        },
        draw(c) {
          c.save(); c.globalCompositeOperation = 'lighter';
          for (const m of M) {
            const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
            const bx = m.x - Math.cos(ang - Math.PI / 2) * m.len * 0.5, by = m.y - Math.sin(ang - Math.PI / 2) * m.len * 0.5;
            blit(c, sprite('k_trace_01', '210,226,255'), bx, by, m.len * 0.1, m.len, ang, 1, 1, m.life);
            blit(c, sprite('k_flare_01', WHITE), m.x, m.y, 30, 30, 0, 1, 1, m.life);
          }
          c.restore();
        },
      };
    },
    fireflies: emitter({ looks: [L('k_circle_05', '220,255,150')], motion: 'drift', blend: 'lighter', density: 24000, max: 55, min: 10, size: [10, 20], speed: [10, 22], pulse: 1.3, glow: { n: 'k_circle_05', tint: '170,255,110', scale: 3.2, alpha: 0.4 } }),
    dust: emitter({ looks: [L('k_circle_05', '255,240,214')], motion: 'drift', blend: 'lighter', density: 7000, max: 200, size: [3, 7], speed: [3, 8], pulse: 0.9, alpha: [0.4, 0.8] }),
    bokeh: emitter({ looks: [L('k_light_01', '255,214,160'), L('k_light_02', '255,180,200'), L('k_light_01', '180,210,255'), L('k_circle_05', '255,240,220')], motion: 'drift', blend: 'lighter', density: 28000, max: 36, min: 10, size: [50, 140], speed: [4, 10], pulse: 0.5, alpha: [0.18, 0.35] }),
    magic: emitter({ looks: [L('k_magic_05', '200,170,255'), L('k_star_04', '170,220,255'), L('k_star_06', '255,200,250')], motion: 'rise', blend: 'lighter', density: 11000, max: 120, size: [10, 30], speed: [24, 60], sway: 30, swayF: 2, life: [0.25, 0.5], spin: [-1, 1], rot0: [0, TAU] }),
    starfall: emitter({ looks: [L('e_star')], motion: 'fall', density: 26000, max: 40, size: [18, 32], speed: [30, 60], sway: 14, spin: [-1, 1], rot0: [0, TAU], glow: { n: 'k_circle_05', tint: '255,220,120', scale: 2.4, alpha: 0.45 } }),

    /* 축하 */
    confetti: emitter({ looks: ['255,120,150', '255,210,90', '120,200,255', '150,230,150', '200,160,255', '255,255,255', '255,170,110'].map((c) => L('k_trace_06', c)), motion: 'fall', density: 6500, max: 240, size: [22, 34], aspect: 1.6, speed: [50, 100], sway: 30, swayF: 1.8, spin: [-6, 6], rot0: [0, TAU], flip: 5, alpha: [0.85, 1] }),
    fireworks: () => {
      let W = 1, H = 1, rockets = [], sparks = [], rings = [], timer = 0.3;
      const cols = ['255,210,120', '255,120,160', '130,200,255', '170,255,170', '210,160,255', '255,255,255'];
      const explode = (x, y) => {
        const col = pick(cols), n = 46, sp = Math.min(W, H) / 3.2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rand(-0.05, 0.05), v = rand(0.55, 1) * sp;
          sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1, 1.6), max: 1.6, col, s: rand(10, 18) });
        }
        rings.push({ x, y, life: 1, col, r: sp * 0.9 });
      };
      return {
        resize(w, h) { W = w; H = h; },
        explode: (x, y) => explode(x, y),
        step(dt) {
          timer -= dt;
          if (timer <= 0) { rockets.push({ x: rand(W * 0.15, W * 0.85), y: H, vy: -rand(H * 0.95, H * 1.25), ty: rand(H * 0.15, H * 0.45) }); timer = rand(0.55, 1.1); }
          rockets = rockets.filter((r) => { r.y += r.vy * dt; if (r.y <= r.ty) { explode(r.x, r.y); return false; } return true; });
          sparks = sparks.filter((s) => { s.vx *= 0.965; s.vy = s.vy * 0.965 + H * 0.15 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; return s.life > 0; });
          rings = rings.filter((r) => { r.life -= dt * 2.2; return r.life > 0; });
        },
        draw(c) {
          c.save(); c.globalCompositeOperation = 'lighter';
          for (const r of rockets) { blit(c, sprite('k_trace_01', '255,230,190'), r.x, r.y + 18, 6, 44, 0, 1, 1, 0.8); blit(c, sprite('k_flare_01', WHITE), r.x, r.y, 24, 24, 0, 1, 1, 1); }
          for (const r of rings) { const k = 1 - r.life; blit(c, sprite('k_light_01', r.col), r.x, r.y, r.r * k * 2, r.r * k * 2, 0, 1, 1, r.life * 0.5); }
          for (const s of sparks) blit(c, sprite('k_star_04', s.col), s.x, s.y, s.s, s.s, 0, 1, 1, Math.max(0, s.life / s.max));
          c.restore();
        },
      };
    },
    balloons: emitter({ looks: [L('e_balloon'), L('e_balloon', null, 45), L('e_balloon', null, 160), L('e_balloon', null, 210), L('e_balloon', null, 280)], motion: 'rise', fadeTop: 0.05, density: 30000, max: 26, min: 6, size: [34, 58], speed: [30, 55], sway: 12, swayF: 1, alpha: 1 }),
    hearts: emitter({ looks: [L('e_red_heart'), L('e_pink_heart'), L('e_growing_heart')], motion: 'rise', fadeTop: 0.35, density: 17000, max: 60, size: [20, 34], speed: [26, 52], sway: 18, swayF: 1.4, spin: [-0.4, 0.4], rot0: [-0.3, 0.3] }),
    lanterns: emitter({ looks: [L('e_red_paper_lantern')], motion: 'rise', fadeTop: 0.12, density: 32000, max: 24, min: 6, size: [22, 44], speed: [14, 30], sway: 8, swayF: 0.6, glow: { n: 'k_circle_05', tint: '255,170,80', scale: 3, alpha: 0.5, flicker: true } }),
    bubbles: emitter({ looks: [L('k_circle_02', '210,240,255'), L('k_circle_02', '255,215,245'), L('k_circle_02', '220,255,230')], motion: 'rise', fadeTop: 0.08, blend: 'lighter', density: 18000, max: 55, size: [18, 48], speed: [24, 55], sway: 18, swayF: 1.6, alpha: [0.45, 0.75], glow: { n: 'k_circle_05', tint: WHITE, scale: 0.28, alpha: 0.8, dy: -0.22 } }),
    notes: emitter({ looks: [L('e_musical_note'), L('e_musical_notes')], motion: 'rise', fadeTop: 0.3, density: 20000, max: 40, size: [20, 34], speed: [22, 44], sway: 22, swayF: 1.3, spin: [-0.5, 0.5], rot0: [-0.3, 0.3] }),

    /* 분위기 */
    embers: emitter({ looks: [L('k_circle_05', '255,190,120'), L('k_circle_05', '255,150,80')], motion: 'rise', blend: 'lighter', density: 9000, max: 150, size: [4, 10], speed: [30, 80], sway: 20, swayF: 3, life: [0.25, 0.5], pulse: 6, glow: { n: 'k_circle_05', tint: '255,110,40', scale: 3.5, alpha: 0.5 } }),
    butterflies: emitter({ looks: [L('e_butterfly'), L('e_butterfly', null, 120), L('e_butterfly', null, 260)], motion: 'across', band: [0.1, 0.85], density: 40000, max: 14, min: 6, size: [30, 46], speed: [40, 75], sway: 40, swayF: 1.6, flap: 11, rot0: [-0.2, 0.2] }),
    bats: emitter({ looks: [L('e_bat')], motion: 'across', band: [0.06, 0.5], density: 60000, max: 12, min: 4, size: [36, 60], speed: [70, 120], sway: 22, swayF: 2, flapY: 12 }),
    ghosts: emitter({ looks: [L('e_ghost')], motion: 'drift', density: 70000, max: 8, min: 3, size: [36, 60], speed: [10, 20], pulse: 0.6, alpha: [0.6, 0.85], rot0: [-0.15, 0.15] }),
    jamo: (() => {
      const make = emitter({ looks: [L('k_circle_05', WHITE)], motion: 'fall', density: 13000, max: 80, size: [14, 30], speed: [25, 55], alpha: 0 });
      return () => {
        const chars = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'];
        let P = [], W = 1, H = 1;
        const mk = (init) => ({ x: rand(0, W), y: init ? rand(0, H) : -30, s: rand(14, 30), v: rand(25, 55), r: rand(-0.4, 0.4), vr: rand(-0.6, 0.6), ch: pick(chars) });
        void make;
        return {
          resize(w, h) { W = w; H = h; P = Array.from({ length: Math.min(80, Math.round((w * h) / 13000)) }, () => mk(true)); },
          step(dt) { for (const p of P) { p.y += p.v * dt; p.r += p.vr * dt; if (p.y > H + 40) Object.assign(p, mk(false)); } },
          draw(c) { for (const p of P) { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = 0.75; c.fillStyle = '#fff'; c.font = `500 ${p.s}px 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`; c.textAlign = 'center'; c.fillText(p.ch, 0, 0); c.restore(); } },
        };
      };
    })(),
    film: () => {
      let W = 1, H = 1, tiles = [], scratch = null, timer = 1;
      const makeTile = () => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const g = cv.getContext('2d'), d = g.createImageData(128, 128);
        for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
        g.putImageData(d, 0, 0); return cv;
      };
      return {
        resize(w, h) { W = w; H = h; if (!tiles.length) tiles = [makeTile(), makeTile(), makeTile()]; },
        step(dt) { timer -= dt; if (timer <= 0) { scratch = { x: rand(0, W), y: rand(0, H * 0.5), life: rand(0.15, 0.4), r: rand(-0.2, 0.2) }; timer = rand(0.7, 2); } if (scratch) { scratch.life -= dt; if (scratch.life <= 0) scratch = null; } },
        draw(c) {
          c.save();
          c.globalAlpha = 0.07; c.globalCompositeOperation = 'overlay';
          c.translate(rand(-64, 0), rand(-64, 0)); c.fillStyle = c.createPattern(pick(tiles), 'repeat'); c.fillRect(0, 0, W + 64, H + 64);
          c.restore();
          c.save();
          const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
          v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
          c.fillStyle = v; c.fillRect(0, 0, W, H);
          if (scratch) blit(c, sprite('k_scratch_01', WHITE), scratch.x, scratch.y + H * 0.25, H * 0.5, H * 0.9, scratch.r, 1, 1, 0.35);
          c.restore();
        },
      };
    },
  };

  // 에셋 미리 불러오기
  ['k_circle_05', 'k_star_04', 'k_flare_01'].forEach(img);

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
          blit(c, sprite('k_star_04', p.col), p.x, p.y, p.r * 6, p.r * 6, 0, 1, 1, Math.max(0, p.life));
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
      const cols = ['255,255,255', '255,243,214', '255,225,234', '220,236,255'];
      for (let i = 0; i < 34; i++) {
        const a = rand(0, TAU), v = rand(70, 240);
        bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, life: rand(0.6, 1.1), r: rand(1.2, 2.6), col: pick(cols) });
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
    { id: 'none', ko: '없음', icon: 'none', group: '' },
    { id: 'snow', ko: '눈', icon: 'k_circle_05', group: '날씨 · 계절' },
    { id: 'snowflake', ko: '눈송이', icon: 'e_snowflake', group: '날씨 · 계절' },
    { id: 'snowstorm', ko: '눈보라', icon: 'k_circle_05', group: '날씨 · 계절' },
    { id: 'rain', ko: '비', icon: 'k_trace_07', group: '날씨 · 계절' },
    { id: 'lightning', ko: '번개', icon: 'k_spark_05', group: '날씨 · 계절' },
    { id: 'fog', ko: '안개', icon: 'k_smoke_04', group: '날씨 · 계절' },
    { id: 'petals', ko: '벚꽃', icon: 'e_cherry_blossom', group: '날씨 · 계절' },
    { id: 'leaves', ko: '낙엽', icon: 'e_maple_leaf', group: '날씨 · 계절' },
    { id: 'flowers', ko: '꽃비', icon: 'e_tulip', group: '날씨 · 계절' },
    { id: 'clover', ko: '네잎클로버', icon: 'e_four_leaf_clover', group: '날씨 · 계절' },
    { id: 'sparkle', ko: '반짝이', icon: 'k_star_06', group: '반짝임' },
    { id: 'stars', ko: '별빛', icon: 'k_star_01', group: '반짝임' },
    { id: 'meteor', ko: '유성우', icon: 'k_flare_01', group: '반짝임' },
    { id: 'starfall', ko: '별똥', icon: 'e_star', group: '반짝임' },
    { id: 'fireflies', ko: '반딧불', icon: 'k_circle_05', group: '반짝임' },
    { id: 'dust', ko: '먼지빛', icon: 'k_circle_05', group: '반짝임' },
    { id: 'bokeh', ko: '보케', icon: 'k_light_01', group: '반짝임' },
    { id: 'magic', ko: '마법', icon: 'k_magic_05', group: '반짝임' },
    { id: 'confetti', ko: '꽃가루', icon: 'k_trace_06', group: '축하' },
    { id: 'fireworks', ko: '불꽃놀이', icon: 'k_star_08', group: '축하' },
    { id: 'balloons', ko: '풍선', icon: 'e_balloon', group: '축하' },
    { id: 'hearts', ko: '하트', icon: 'e_red_heart', group: '축하' },
    { id: 'lanterns', ko: '풍등', icon: 'e_red_paper_lantern', group: '축하' },
    { id: 'bubbles', ko: '비눗방울', icon: 'k_circle_02', group: '축하' },
    { id: 'notes', ko: '음표', icon: 'e_musical_notes', group: '축하' },
    { id: 'embers', ko: '불씨', icon: 'k_circle_05', group: '분위기' },
    { id: 'butterflies', ko: '나비', icon: 'e_butterfly', group: '분위기' },
    { id: 'bats', ko: '박쥐', icon: 'e_bat', group: '분위기' },
    { id: 'ghosts', ko: '유령', icon: 'e_ghost', group: '분위기' },
    { id: 'jamo', ko: '한글', icon: 'text:ㄱ', group: '분위기' },
    { id: 'film', ko: '필름', icon: 'k_scratch_01', group: '분위기' },
  ];

  window.DigDoodle = { EFFECTS, EFFECT_LIST, ASSET_BASE, createStage, compressImage };
})();
