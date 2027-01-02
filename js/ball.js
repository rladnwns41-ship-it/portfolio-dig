// 첫 화면의 공. 벽에 튕기며 떠다니고, 지나가는 자리의 글자를 흑백으로 뒤집고 굵기를 눌러 바꾼다.
// 마우스로 밀거나 화면을 눌러서 튕길 수 있다.
window.OrrnBall = {
  start(stage, ball, getLetters) {
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, R = 60, x = 0, y = 0, vx = 0, vy = 0, squash = 0, angle = 0;
    let raf = 0, last = 0, visible = true, mouse = null, grow = 0;
    const size = () => {
      const oldW = W, oldH = H;
      W = stage.clientWidth; H = stage.clientHeight;
      R = Math.max(50, Math.min(125, Math.min(W * 0.15, H * 0.17)));
      ball.style.width = ball.style.height = R * 2 + 'px';
      if (!oldW) { x = W / 2; y = H / 2; } else { x *= W / oldW; y *= H / oldH; }
      x = Math.max(R, Math.min(W - R, x)); y = Math.max(R, Math.min(H - R, y));
    };
    const hit = (v, a) => { squash = Math.min(0.28, Math.abs(v) / 2600); angle = a; };
    const paint = () => {
      ball.style.transform = `translate3d(${x - R}px,${y - R}px,0) rotate(${angle}rad) scale(${(1 - squash) * grow},${(1 + squash * 0.7) * grow}) rotate(${-angle}rad)`;
    };
    const weigh = () => {
      const base = stage.getBoundingClientRect();
      const all = getLetters().map(el => [el, el.getBoundingClientRect()]);
      all.forEach(([el, b]) => {
        const dx = (b.left + b.width / 2 - base.left - x) / (R * 1.9);
        const dy = (b.top + b.height / 2 - base.top - y) / (R * 1.9);
        const w = Math.round(820 - 600 * grow * Math.exp(-(dx * dx + dy * dy)));
        if (el._w !== w) { el._w = w; el.style.fontVariationSettings = `"wght" ${w}`; }
      });
    };
    const frame = (t) => {
      raf = 0;
      const dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t;
      grow += (1 - grow) * Math.min(1, dt * 5);
      // 마우스가 공에 닿으면 밀려난다
      if (mouse) {
        const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy) || 1;
        if (d < R * 1.15) { const f = (1 - d / (R * 1.15)) * 9000 * dt; vx += dx / d * f; vy += dy / d * f; }
      }
      const sp = Math.hypot(vx, vy);
      if (sp > 150) { const k = Math.exp(-1.1 * dt); vx *= k; vy *= k; }
      else if (sp > 1) { const k = 1 + (130 / sp - 1) * Math.min(1, dt); vx *= k; vy *= k; }
      x += vx * dt; y += vy * dt;
      if (x < R) { x = R; hit(vx, 0); vx = Math.abs(vx); } else if (x > W - R) { x = W - R; hit(vx, 0); vx = -Math.abs(vx); }
      if (y < R) { y = R; hit(vy, Math.PI / 2); vy = Math.abs(vy); } else if (y > H - R) { y = H - R; hit(vy, Math.PI / 2); vy = -Math.abs(vy); }
      squash *= Math.exp(-7 * dt);
      paint(); weigh();
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const run = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const at = (e) => { const b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const move = (e) => { if (e.pointerType === 'mouse') mouse = at(e); };
    const leave = () => { mouse = null; };
    const kick = (e) => {
      const p = at(e), dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
      vx = dx / d * 1150; vy = dy / d * 1150;
    };
    size();
    if (calm) { grow = 1; x = W - R * 1.5; y = H * 0.3; paint(); return { stop() {} }; }
    const a = Math.random() < 0.5 ? 0.55 : Math.PI - 0.55;
    vx = Math.cos(a) * 420; vy = Math.sin(a) * 420;
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; run(); });
    io.observe(stage);
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerleave', leave);
    stage.addEventListener('click', kick);
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', run);
    run();
    return { stop() {
      cancelAnimationFrame(raf); io.disconnect();
      stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerleave', leave); stage.removeEventListener('click', kick);
      window.removeEventListener('resize', size); document.removeEventListener('visibilitychange', run);
    } };
  },
};
