/* 夜空：雪、星、极光 */
(function () {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');

  let W = 0, H = 0, DPR = 1;
  let snow = [], stars = [], time = 0;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    build();
  }

  function build() {
    const area = W * H;
    const n = Math.min(150, Math.max(60, Math.round(area / 9000)));
    snow = [];
    for (let i = 0; i < n; i++) {
      const depth = Math.random();
      snow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.7 + depth * 2.2,
        vy: 0.22 + depth * 0.85,
        vx: (Math.random() - 0.5) * 0.28,
        ph: Math.random() * Math.PI * 2,
        amp: 0.25 + Math.random() * 0.9,
        a: 0.22 + depth * 0.6,
        depth,
      });
    }
    stars = [];
    const ns = Math.min(90, Math.round(area / 14000));
    for (let i = 0; i < ns; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.66,
        r: Math.random() * 1.1 + 0.35,
        ph: Math.random() * Math.PI * 2,
        sp: 0.6 + Math.random() * 1.8,
        a: 0.25 + Math.random() * 0.6,
      });
    }
  }

  function drawAurora() {
    // 顶部两抹缓慢流动的极光
    const t = time * 0.00012;
    for (let k = 0; k < 2; k++) {
      const cx = W * (0.32 + 0.36 * k) + Math.sin(t + k * 2.1) * W * 0.12;
      const gy = H * (0.14 + 0.06 * k);
      const r = Math.max(W, H) * (0.42 + 0.1 * k);
      const g = ctx.createRadialGradient(cx, gy, 0, cx, gy, r);
      const c = k === 0 ? '120,235,180' : '90,190,255';
      g.addColorStop(0, 'rgba(' + c + ',0.10)');
      g.addColorStop(0.45, 'rgba(' + c + ',0.035)');
      g.addColorStop(1, 'rgba(' + c + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawAurora();

    // 星
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 0.0016 * s.sp + s.ph);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = '#fff8e2';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 雪
    for (const f of snow) {
      ctx.globalAlpha = f.a;
      ctx.fillStyle = f.depth > 0.7 ? '#ffffff' : 'rgba(238,246,255,0.9)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let last = 0;
  function loop(ts) {
    const dt = last ? Math.min(48, ts - last) : 16;
    last = ts;
    time += dt;
    const wind = Math.sin(time * 0.00035) * 0.5 + 0.5;
    for (const f of snow) {
      f.y += f.vy * dt * 0.06;
      f.x += (f.vx + Math.sin(time * 0.0009 + f.ph) * f.amp * 0.4 + wind * 0.25) * dt * 0.06;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
      if (f.x < -8) f.x = W + 8;
      if (f.x > W + 8) f.x = -8;
    }
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(loop);

  window.Sky = { resize };
})();
