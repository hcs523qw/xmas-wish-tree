/* 贺卡：单张弹层 / 贺卡墙 / 写贺卡 */
(function () {
  const cardLayer = document.getElementById('cardLayer');
  const wallSheet = document.getElementById('wallSheet');
  const writeSheet = document.getElementById('writeSheet');

  const MAX_MSG = 120;
  const MAX_NAME = 12;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtDate(ts) {
    const d = new Date(ts || Date.now());
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  }

  function sparkleBurst(x, y, n) {
    n = n || 12;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      const ang = Math.random() * Math.PI * 2;
      const dist = 30 + Math.random() * 70;
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      s.style.animationDelay = Math.random() * 0.16 + 's';
      s.style.width = s.style.height = 3 + Math.random() * 4 + 'px';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1200);
    }
  }

  function buzz(ms) {
    if (navigator.vibrate) navigator.vibrate(ms || 8);
  }

  /* ---------- 单张贺卡 ---------- */

  let currentId = null;

  function open(msg) {
    currentId = msg.id;
    cardLayer.innerHTML =
      '<article class="card">' +
        '<div class="card-ribbon"><span>MERRY</span></div>' +
        '<button class="card-close" type="button" aria-label="关闭">×</button>' +
        '<div class="card-to">To. 圣诞树</div>' +
        '<p class="card-msg">' + esc(msg.message) + '</p>' +
        '<div class="card-from">—— <b>' + esc(msg.name || '匿名旅人') + '</b></div>' +
        '<div class="card-date">' + fmtDate(msg.ts) + '</div>' +
        '<div class="card-seal">❄</div>' +
      '</article>';

    cardLayer.classList.add('open');
    cardLayer.setAttribute('aria-hidden', 'false');

    cardLayer.querySelector('.card-close').addEventListener('click', close);

    const r = cardLayer.querySelector('.card').getBoundingClientRect();
    sparkleBurst(r.left + r.width / 2, r.top + 40, 10);
    buzz(10);
  }

  cardLayer.addEventListener('pointerdown', function (e) {
    if (e.target === cardLayer) close();
  });

  function close() {
    cardLayer.classList.remove('open');
    cardLayer.setAttribute('aria-hidden', 'true');
    currentId = null;
    setTimeout(() => {
      if (!cardLayer.classList.contains('open')) cardLayer.innerHTML = '';
    }, 400);
  }

  /* ---------- 贺卡墙 ---------- */

  function openWall(list) {
    let body;
    if (!list.length) {
      body =
        '<div class="wall-empty">树上还空着<br>写下第一句祝福，让它亮起来 ✧</div>';
    } else {
      body =
        '<div class="wall-track" id="wallTrack">' +
        list
          .map(function (m, i) {
            const tilt = ((i % 5) - 2) * 0.8;
            return (
              '<div class="wall-card" data-id="' + esc(m.id) + '" style="--tilt:' + tilt + '">' +
                '<div class="wc-name">' + esc(m.name || '匿名旅人') + '</div>' +
                '<div class="wc-msg">' + esc(m.message) + '</div>' +
                '<div class="wc-date">' + fmtDate(m.ts) + '</div>' +
              '</div>'
            );
          })
          .join('') +
        '</div><div class="wall-dots" id="wallDots"></div>';
    }

    wallSheet.innerHTML =
      '<div class="sheet-panel">' +
        '<div class="sheet-head">' +
          '<h2 class="sheet-title">贺卡墙</h2>' +
          '<span class="sheet-note">共 ' + list.length + ' 张 · 可左右滑动</span>' +
          '<button class="sheet-x" type="button" aria-label="关闭">×</button>' +
        '</div>' +
        body +
      '</div>';

    wallSheet.classList.add('open');
    wallSheet.setAttribute('aria-hidden', 'false');
    wallSheet.querySelector('.sheet-x').addEventListener('click', closeWall);
    wallSheet.addEventListener('pointerdown', function (e) {
      if (e.target === wallSheet) closeWall();
    });

    const track = wallSheet.querySelector('#wallTrack');
    const dotsBox = wallSheet.querySelector('#wallDots');
    if (!track) return;

    const cards = Array.from(track.querySelectorAll('.wall-card'));
    if (dotsBox) {
      dotsBox.innerHTML = cards
        .map(function (_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; })
        .join('');
    }

    // 点卡片看大图
    cards.forEach(function (el) {
      el.addEventListener('click', function () {
        const id = el.getAttribute('data-id');
        const m = list.find(function (x) { return x.id === id; });
        if (m) open(m);
      });
    });

    // 滑动指示
    let raf = 0;
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (!dotsBox) return;
        const w = track.clientWidth;
        const idx = Math.round(track.scrollLeft / Math.max(1, w * 0.78));
        const dots = dotsBox.children;
        for (let i = 0; i < dots.length; i++) {
          dots[i].className = i === Math.min(idx, dots.length - 1) ? 'on' : '';
        }
      });
    }, { passive: true });

    // 键盘/鼠标拖动也能滑
    let down = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      down = true; sx = e.clientX; sl = track.scrollLeft;
      track.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      track.scrollLeft = sl - (e.clientX - sx);
    });
    window.addEventListener('pointerup', function () {
      down = false;
      track.style.cursor = '';
    });
  }

  function closeWall() {
    wallSheet.classList.remove('open');
    wallSheet.setAttribute('aria-hidden', 'true');
    setTimeout(function () {
      if (!wallSheet.classList.contains('open')) wallSheet.innerHTML = '';
    }, 500);
  }

  /* ---------- 写贺卡 ---------- */

  let submitHandler = null;

  function openWrite(onSubmit) {
    submitHandler = onSubmit;
    writeSheet.innerHTML =
      '<div class="sheet-panel">' +
        '<div class="sheet-head">' +
          '<h2 class="sheet-title">写一张贺卡</h2>' +
          '<span class="sheet-note">会挂在树上，别人也能看到</span>' +
          '<button class="sheet-x" type="button" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="form">' +
          '<div class="field-label">你的名字</div>' +
          '<input class="field" id="wName" maxlength="' + MAX_NAME + '" placeholder="留空就是匿名旅人" ' +
            'autocomplete="off" spellcheck="false" enterkeyhint="next" />' +
          '<div class="field-label">想说的话</div>' +
          '<textarea class="field" id="wMsg" maxlength="' + MAX_MSG + '" ' +
            'placeholder="愿你今年所有的愿望，都悄悄实现。"></textarea>' +
          '<div class="form-foot">' +
            '<span class="count" id="wCount">0 / ' + MAX_MSG + '</span>' +
            '<button class="send" id="wSend" type="button">' +
              '<span class="label">挂上圣诞树 ✧</span>' +
              '<span class="dots"><i></i><i></i><i></i></span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    writeSheet.classList.add('open');
    writeSheet.setAttribute('aria-hidden', 'false');

    const nameEl = writeSheet.querySelector('#wName');
    const msgEl = writeSheet.querySelector('#wMsg');
    const countEl = writeSheet.querySelector('#wCount');
    const sendEl = writeSheet.querySelector('#wSend');

    writeSheet.querySelector('.sheet-x').addEventListener('click', closeWrite);

    msgEl.addEventListener('input', function () {
      const n = msgEl.value.length;
      countEl.textContent = n + ' / ' + MAX_MSG;
      countEl.classList.toggle('full', n >= MAX_MSG);
    });

    sendEl.addEventListener('click', function () {
      const text = msgEl.value.trim();
      if (!text) {
        msgEl.focus();
        msgEl.style.borderColor = 'rgba(242,133,122,0.8)';
        setTimeout(function () { msgEl.style.borderColor = ''; }, 900);
        buzz(20);
        return;
      }
      if (sendEl.classList.contains('loading')) return;
      sendEl.classList.add('loading');
      sendEl.disabled = true;
      Promise.resolve(
        submitHandler && submitHandler({ name: nameEl.value.trim(), message: text })
      )
        .then(function (res) {
          if (res && res.ok) {
            msgEl.value = '';
            nameEl.value = '';
            closeWrite();
          }
        })
        .catch(function () {})
        .then(function () {
          sendEl.classList.remove('loading');
          sendEl.disabled = false;
        });
    });

    setTimeout(function () { nameEl.focus(); }, 380);
  }

  function closeWrite() {
    writeSheet.classList.remove('open');
    writeSheet.setAttribute('aria-hidden', 'true');
    setTimeout(function () {
      if (!writeSheet.classList.contains('open')) writeSheet.innerHTML = '';
    }, 500);
  }

  function closeAll() {
    close();
    closeWall();
    closeWrite();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
  });

  window.Cards = { open, close, openWall, closeWall, openWrite, closeWrite, closeAll, sparkleBurst };
})();
