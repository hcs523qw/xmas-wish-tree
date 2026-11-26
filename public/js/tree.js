/* 3D 圣诞树：螺旋针叶 + 串灯 + 挂在树上的贺卡灯饰
   纯 Canvas 2D 手写透视投影，无第三方依赖 */
(function () {
  const canvas = document.getElementById('tree');
  const ctx = canvas.getContext('2d');

  const CFG = {
    height: 2.62,      // 树高（世界单位）
    radius: 1.06,      // 底部半径
    turns: 12.5,       // 螺旋圈数
    needles: 1900,     // 针叶点数
    lights: 210,       // 串灯数
  };

  const PALETTE = [
    { rgb: '255,206,120' }, // 金
    { rgb: '255,140,150' }, // 玫瑰
    { rgb: '130,225,255' }, // 冰蓝
    { rgb: '205,160,255' }, // 紫
    { rgb: '150,240,170' }, // 青绿
  ];

  let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, focal = 900, camDist = 5.2;
  let yaw = 0.62, pitch = -0.05;
  let yawVel = 0, pitchVel = 0;
  let zoom = 1, zoomTo = 1;
  let build = 0, buildTo = 0, time = 0;
  let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0, moved = 0;
  let pinchStart = 0, pinchZoom0 = 1;
  let lastTap = 0, lastTapX = 0, lastTapY = 0;
  const pointers = new Map();

  let orns = [];      // 挂在树上的贺卡
  let hits = [];      // 命中区
  let showNames = true;

  /* ---------- 几何 ---------- */

  const pts = [];
  (function genNeedles() {
    const N = CFG.needles;
    for (let i = 0; i < N; i++) {
      const t = Math.pow((i + 0.5) / N, 0.92);              // 0 底 → 1 顶
      const rad = CFG.radius * Math.pow(1 - t, 1.05) * (0.52 + Math.random() * 0.48);
      const a = t * CFG.turns * Math.PI * 2 + (Math.random() - 0.5) * 2.2;
      pts.push({
        t,
        x: Math.cos(a) * rad,
        y: t * CFG.height - CFG.height * 0.5,
        z: Math.sin(a) * rad,
        s: 0.0050 + Math.random() * 0.0060,   // 世界半径
        l: 0.20 + Math.random() * 0.18,       // 亮度基准
        sat: 24 + Math.random() * 30,
        hue: 138 + (Math.random() - 0.5) * 16,
        col: null,
      });
    }
  })();

  const lights = [];
  (function genLights() {
    const N = CFG.lights;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      const rad = CFG.radius * Math.pow(1 - t, 1.0) * 1.0 + 0.025;
      const a = t * CFG.turns * Math.PI * 2;
      lights.push({
        t,
        x: Math.cos(a) * rad,
        y: t * CFG.height - CFG.height * 0.5,
        z: Math.sin(a) * rad,
        pi: Math.random() < 0.62 ? 0 : Math.floor(Math.random() * PALETTE.length),
        tw: Math.random() * Math.PI * 2,
        sp: 0.7 + Math.random() * 0.9,
      });
    }
  })();

  /* ---------- 光点贴图（预渲染，避免 shadowBlur） ---------- */

  const sprites = [];
  function sprite(i) {
    if (sprites[i]) return sprites[i];
    const S = 64;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const rgb = PALETTE[i].rgb;
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.16, 'rgba(' + rgb + ',0.95)');
    grd.addColorStop(0.42, 'rgba(' + rgb + ',0.34)');
    grd.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    sprites[i] = c;
    return c;
  }
  for (let i = 0; i < PALETTE.length; i++) sprite(i);

  /* ---------- 尺寸 ---------- */

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    cx = W / 2;
    cy = H * 0.555;
    focal = H * 1.12;
    // 保证整棵树宽度不超过屏宽 86%
    const need = (CFG.radius * 2.15 * focal) / (0.92 * W);
    camDist = Math.max(4.6, need);
  }

  function project(x, y, z, dist) {
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const X = x * cyw - z * syw;
    let Z = x * syw + z * cyw;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const Y = y * cp - Z * sp;
    Z = y * sp + Z * cp;
    const zc = Z + dist;
    if (zc < 0.45) return null;
    const s = focal / zc;
    return { x: cx + X * s, y: cy - Y * s, s: s, z: zc };
  }

  /* ---------- 绘制 ---------- */

  function drawGround() {
    const r = Math.max(W, H) * 0.55;
    const g = ctx.createRadialGradient(cx, H * 0.93, 0, cx, H * 0.93, r);
    g.addColorStop(0, 'rgba(247,214,138,0.10)');
    g.addColorStop(0.35, 'rgba(120,200,160,0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function needleColor(p, idx) {
    if (!p.col) p.col = [];
    let c = p.col[idx];
    if (!c) {
      const l = Math.min(0.56, p.l + 0.10 + idx * 0.085);
      const a = 0.42 + idx * 0.19;
      c = p.col[idx] = 'hsla(' + p.hue.toFixed(0) + ',' + p.sat.toFixed(0) + '%,' + (l * 100).toFixed(0) + '%,' + a.toFixed(2) + ')';
    }
    return c;
  }

  const pool = [];
  let poolN = 0;
  const order = [];

  function alloc() {
    let o = pool[poolN];
    if (!o) o = pool[poolN] = {};
    poolN++;
    return o;
  }

  function frame(dt) {
    time += dt;

    if (!dragging) {
      yaw += 0.000045 * dt + yawVel * dt;
      pitch += pitchVel * dt;
      const damp = Math.pow(0.9, dt / 16);
      yawVel *= damp;
      pitchVel *= damp;
      pitch = Math.max(-0.52, Math.min(0.42, pitch));
      if (Math.abs(yawVel) < 1e-6) yawVel = 0;
    }

    zoom += (zoomTo - zoom) * Math.min(1, dt / 90);
    build += (buildTo - build) * Math.min(1, dt / 300);

    ctx.clearRect(0, 0, W, H);
    drawGround();

    const dist = camDist / zoom;
    const zNear = dist - 1.55;
    const zFar = dist + 1.55;
    const span = zFar - zNear;

    poolN = 0;
    order.length = 0;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.t > build) continue;
      const q = project(p.x, p.y, p.z, dist);
      if (!q) continue;
      const o = alloc();
      o.k = 0; o.p = p; o.x = q.x; o.y = q.y; o.s = q.s; o.z = q.z;
      order.push(o);
    }

    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (l.t > build) continue;
      const q = project(l.x, l.y, l.z, dist);
      if (!q) continue;
      const o = alloc();
      o.k = 1; o.l = l; o.x = q.x; o.y = q.y; o.s = q.s; o.z = q.z;
      order.push(o);
    }

    hits.length = 0;
    for (let i = 0; i < orns.length; i++) {
      const m = orns[i];
      if (m.pop < 1) m.pop = Math.min(1, m.pop + dt / 520);
      const q = project(m.x, m.y, m.z, dist);
      if (!q) continue;
      const o = alloc();
      o.k = 2; o.m = m; o.x = q.x; o.y = q.y; o.s = q.s; o.z = q.z;
      order.push(o);
      const size = Math.max(20, 0.06 * q.s * 1.5);
      hits.push({ x: q.x, y: q.y, r: size, id: m.id });
    }

    {
      const q = project(0, CFG.height * 0.5 + 0.19, 0, dist);
      if (q) {
        const o = alloc();
        o.k = 3; o.x = q.x; o.y = q.y; o.s = q.s; o.z = q.z;
        order.push(o);
      }
    }

    order.sort((a, b) => b.z - a.z);

    for (let i = 0; i < order.length; i++) {
      const o = order[i];
      const f = (o.z - zNear) / span;
      const fog = Math.max(0.22, Math.min(1, 1 - f * 0.8));
      if (o.k === 0) drawNeedle(o, fog);
      else if (o.k === 1) drawLight(o, fog);
      else if (o.k === 2) drawOrn(o, fog);
      else drawStar(o, fog);
    }
  }

  function drawNeedle(o, fog) {
    const p = o.p;
    const r = Math.max(0.5, p.s * o.s);
    const idx = fog > 0.78 ? 3 : fog > 0.55 ? 2 : fog > 0.38 ? 1 : 0;
    ctx.fillStyle = needleColor(p, idx);
    ctx.fillRect(o.x - r * 0.5, o.y - r * 0.5, r, r);
  }

  function drawLight(o, fog) {
    const l = o.l;
    const tw = 0.66 + 0.34 * Math.sin(time * 0.0032 * l.sp + l.tw);
    const r = Math.max(4, 0.075 * o.s) * (0.72 + 0.28 * tw) * (0.75 + 0.25 * fog);
    ctx.globalAlpha = (0.30 + 0.70 * fog) * (0.75 + 0.25 * tw);
    ctx.drawImage(sprite(l.pi), o.x - r, o.y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawOrn(o, fog) {
    const m = o.m;
    const pop = m.pop;
    const ease = 1 - Math.pow(1 - pop, 3);
    const glowR = Math.max(17, 0.10 * o.s) * (0.5 + 0.5 * ease);
    const w = Math.max(14, 0.085 * o.s) * (0.6 + 0.4 * ease);
    const h = w * 0.68;

    ctx.globalAlpha = (0.30 + 0.55 * fog) * ease;
    ctx.drawImage(sprite(m.pi), o.x - glowR, o.y - glowR, glowR * 2, glowR * 2);
    ctx.globalAlpha = (0.55 + 0.45 * fog) * ease;

    // 信封
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = 'rgba(253,246,227,0.96)';
    ctx.strokeStyle = 'rgba(' + PALETTE[m.pi].rgb + ',0.95)';
    ctx.lineWidth = 1.1;
    roundRect(-w / 2, -h / 2, w, h, Math.min(3, w * 0.16));
    ctx.fill();
    ctx.stroke();

    // 封口
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2 + 0.5);
    ctx.lineTo(0, h * 0.1);
    ctx.lineTo(w / 2, -h / 2 + 0.5);
    ctx.stroke();

    // 小挂绳
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(0, -h / 2 - Math.max(4, h * 0.5));
    ctx.strokeStyle = 'rgba(247,214,138,' + (0.25 + 0.35 * fog) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 名字
    if (showNames && w > 13) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.4 * fog) + ')';
      ctx.font = '500 ' + Math.round(Math.max(9, Math.min(11, w * 0.42))) + 'px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const label = m.name.length > 6 ? m.name.slice(0, 6) + '…' : m.name;
      ctx.fillText(label, 0, h / 2 + 4);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawStar(o, fog) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 0.0026);
    const R = Math.max(9, 0.05 * o.s) * pulse;
    ctx.save();
    ctx.translate(o.x, o.y);

    ctx.globalAlpha = 0.5 * fog;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 4.2);
    g.addColorStop(0, 'rgba(255,247,214,0.95)');
    g.addColorStop(0.35, 'rgba(247,214,138,0.35)');
    g.addColorStop(1, 'rgba(247,214,138,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R * 4.2, 0, 6.2832);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff8df';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? R : R * 0.42;
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // 光芒
    ctx.globalAlpha = 0.30 * pulse * fog;
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const ang = time * 0.0004 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * R * 1.3, Math.sin(ang) * R * 1.3);
      ctx.lineTo(Math.cos(ang) * R * 5.5, Math.sin(ang) * R * 5.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- 贺卡灯饰 ---------- */

  function slotFor(i) {
    const g = 0.6180339887;
    const t = 0.09 + 0.80 * ((i * g) % 1);
    const ang = i * 2.3999632297;
    const rad = CFG.radius * Math.pow(1 - t, 1.0) * 1.04 + 0.04;
    return {
      x: Math.cos(ang) * rad,
      y: t * CFG.height - CFG.height * 0.5,
      z: Math.sin(ang) * rad,
    };
  }

  function hueIndex(hue) {
    const hues = [45, 350, 190, 285, 130];
    let best = 0, bd = 1e9;
    for (let i = 0; i < hues.length; i++) {
      const d = Math.abs(hues[i] - hue);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function setMessages(list) {
    orns = list.map((m, i) => {
      const s = slotFor(i);
      return {
        id: m.id,
        name: m.name || '匿名旅人',
        pi: hueIndex(m.hue || 45),
        x: s.x, y: s.y, z: s.z,
        pop: 0,
      };
    });
    showNames = orns.length <= 26;
  }

  function addMessage(m) {
    const i = orns.length;
    const s = slotFor(i);
    orns.push({
      id: m.id,
      name: m.name || '匿名旅人',
      pi: hueIndex(m.hue || 45),
      x: s.x, y: s.y, z: s.z,
      pop: 0,
    });
    showNames = orns.length <= 26;
  }

  function projectWorld(x, y, z) {
    const dist = camDist / zoom;
    return project(x, y, z, dist);
  }

  /* ---------- 交互 ---------- */

  function hitTest(x, y) {
    let best = null, bd = 1e9;
    for (const h of hits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < h.r && d < bd) { bd = d; best = h; }
    }
    return best;
  }

  function onDown(e) {
    try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      downX = e.clientX;
      downY = e.clientY;
      moved = 0;
      yawVel = 0;
      pitchVel = 0;
    } else if (pointers.size === 2) {
      dragging = false;
      const arr = Array.from(pointers.values());
      pinchStart = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      pinchZoom0 = zoomTo;
    }
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      const arr = Array.from(pointers.values());
      const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      if (pinchStart > 12) {
        zoomTo = Math.max(0.62, Math.min(2.7, (pinchZoom0 * d) / pinchStart));
      }
      return;
    }

    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.0062;
    pitch = Math.max(-0.5, Math.min(0.4, pitch + dy * 0.0034));
    yawVel = (dx * 0.0062) / 18;
  }

  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);

    if (pointers.size === 0) {
      dragging = false;
      if (moved < 9) {
        const now = performance.now();
        const isDouble = now - lastTap < 300 &&
          Math.hypot(downX - lastTapX, downY - lastTapY) < 40;
        if (isDouble) {
          zoomTo = zoomTo > 1.35 ? 1 : 1.95;
          lastTap = 0;
        } else {
          const h = hitTest(downX, downY);
          if (h) {
            window.dispatchEvent(new CustomEvent('ornamenttap', { detail: { id: h.id } }));
            if (navigator.vibrate) navigator.vibrate(12);
          }
          lastTap = now;
          lastTapX = downX;
          lastTapY = downY;
        }
      }
    }
    if (pointers.size < 2) pinchStart = 0;
  }

  function grow() { buildTo = 1; }

  let lastT = 0;
  function loop(ts) {
    const dt = lastT ? Math.min(48, ts - lastT) : 16;
    lastT = ts;
    frame(dt);
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    canvas.addEventListener('pointerdown', onDown, { passive: true });
    canvas.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerup', onUp, { passive: true });
    canvas.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('resize', function () {
      resize();
    });
    requestAnimationFrame(loop);
  }

  window.TreeScene = {
    init,
    resize,
    setMessages,
    addMessage,
    grow,
    projectWorld,
    getCenter: function () { return { x: cx, y: cy }; },
    getCount: function () { return orns.length; },
  };
})();
