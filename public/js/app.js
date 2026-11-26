/* 主流程：加载动画 → 进场动画 → 圣诞树 → 留言 */
(function () {
  var API = '/api/messages';
  var LS_KEY = 'xmas_tree_msgs_v1';

  var messages = [];
  var offline = false;
  var bootDone = false;

  var loaderEl = document.getElementById('loader');
  var loaderBar = document.getElementById('loaderBar');
  var loaderPct = document.getElementById('loaderPct');
  var loaderText = document.getElementById('loaderText');
  var entryEl = document.getElementById('entry');
  var entryLetters = document.getElementById('entryLetters');
  var toastEl = document.getElementById('toast');
  var hintEl = document.getElementById('hint');

  /* ---------- 小工具 ---------- */

  var toastTimer = 0;
  function toast(text, ms) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2200);
  }

  function buzz(ms) { if (navigator.vibrate) navigator.vibrate(ms || 8); }

  function ripple(e) {
    var el = e.currentTarget;
    var r = el.getBoundingClientRect();
    var s = document.createElement('span');
    s.className = 'ripple';
    var d = Math.max(r.width, r.height) * 2;
    s.style.width = s.style.height = d + 'px';
    s.style.left = (e.clientX - r.left) + 'px';
    s.style.top = (e.clientY - r.top) + 'px';
    el.appendChild(s);
    setTimeout(function () { s.remove(); }, 640);
  }

  document.querySelectorAll('.btn').forEach(function (b) {
    b.addEventListener('pointerdown', ripple);
  });

  /* ---------- 本地兜底存储 ---------- */

  function loadLS() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveLS() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(messages.slice(-200))); } catch (e) {}
  }

  /* ---------- 数据 ---------- */

  function fetchMessages() {
    if (offline) return Promise.resolve(loadLS());
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
    return fetch(API, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('bad status');
        return r.json();
      })
      .then(function (j) {
        clearTimeout(timer);
        return Array.isArray(j.messages) ? j.messages : [];
      })
      .catch(function () {
        clearTimeout(timer);
        offline = true;
        return loadLS().length ? loadLS() : [];
      });
  }

  function submitMessage(payload) {
    if (offline) {
      var local = {
        id: 'local_' + Date.now().toString(36),
        name: payload.name || '匿名旅人',
        message: payload.message,
        hue: 45,
        ts: Date.now(),
      };
      messages.push(local);
      saveLS();
      onSent(local);
      return Promise.resolve({ ok: true });
    }

    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (r) {
        return r.json().then(function (j) { return { r: r, j: j }; });
      })
      .then(function (x) {
        if (!x.r.ok) {
          toast((x.j && x.j.error) || '发送失败了，再试一次');
          buzz(24);
          return { ok: false };
        }
        messages.push(x.j.message);
        onSent(x.j.message);
        return { ok: true };
      })
      .catch(function () {
        offline = true;
        var local = {
          id: 'local_' + Date.now().toString(36),
          name: payload.name || '匿名旅人',
          message: payload.message,
          hue: 45,
          ts: Date.now(),
        };
        messages.push(local);
        saveLS();
        onSent(local);
        toast('已保存在本机（当前为离线模式）');
        return { ok: true };
      });
  }

  function onSent(m) {
    if (window.TreeScene) window.TreeScene.addMessage(m);
    toast('祝福已经挂上圣诞树 ✧');
    buzz([12, 40, 18]);
    var c = window.TreeScene ? window.TreeScene.getCenter() : { x: innerWidth / 2, y: innerHeight / 2 };
    if (window.Cards) window.Cards.sparkleBurst(c.x, c.y - 40, 18);
    hintEl.classList.add('gone');
  }

  /* ---------- 加载动画 ---------- */

  var LOADER_LINES = [
    'Loading the magic',
    'Warming up the lights',
    'Collecting stardust',
    'Trimming the branches',
    'Almost there',
  ];

  var Loader = {
    pct: 0,
    timer: 0,
    lineIdx: 0,
    start: function () {
      var self = this;
      loaderText.textContent = LOADER_LINES[0];
      this.timer = setInterval(function () {
        var cap = self.ready ? 100 : 92;
        self.pct = Math.min(cap, self.pct + Math.random() * 7 + 1.5);
        self.render();
        if (self.pct > 82) {
          loaderText.textContent = 'Almost there';
        } else if (self.pct > 58) {
          loaderText.textContent = 'Collecting stardust';
        } else if (self.pct > 30) {
          loaderText.textContent = 'Warming up the lights';
        }
      }, 180);
    },
    render: function () {
      var v = Math.min(100, Math.round(this.pct));
      loaderBar.style.width = v + '%';
      loaderPct.textContent = v;
    },
    setReady: function () { this.ready = true; },
    finish: function () {
      var self = this;
      clearInterval(this.timer);
      this.pct = 100;
      this.render();
      loaderText.textContent = 'Welcome';
      setTimeout(function () {
        loaderEl.classList.add('done');
        setTimeout(function () { loaderEl.style.display = 'none'; }, 900);
      }, 320);
    },
  };

  /* ---------- 进场动画 ---------- */

  var Entry = {
    play: function () {
      var words = 'Merry Christmas'.split('');
      var html = '';
      var delay = 0;
      words.forEach(function (ch) {
        if (ch === ' ') {
          html += '<span class="ch sp" style="animation-delay:' + delay + 'ms">&nbsp;</span>';
          delay += 90;
        } else {
          html += '<span class="ch" style="animation-delay:' + delay + 'ms">' + ch + '</span>';
          delay += 55;
        }
      });
      entryLetters.innerHTML = html;
      entryEl.classList.add('show');

      setTimeout(function () {
        entryEl.style.transition = 'opacity 1.1s ease';
        entryEl.style.opacity = '0';
        setTimeout(function () { entryEl.style.display = 'none'; }, 1200);
      }, 2400);
    },
  };

  /* ---------- 启动 ---------- */

  function boot() {
    document.getElementById('hudYear').textContent = String(new Date().getFullYear());

    if (window.TreeScene) window.TreeScene.init();
    Loader.start();

    var minWait = new Promise(function (res) { setTimeout(res, 2350); });

    Promise.all([fetchMessages(), minWait]).then(function (arr) {
      messages = arr[0] || [];
      if (window.TreeScene) window.TreeScene.setMessages(messages);
      Loader.setReady();
      Loader.finish();

      setTimeout(function () {
        document.body.classList.remove('booting');
        if (window.TreeScene) window.TreeScene.grow();
        Entry.play();
        if (offline) {
          setTimeout(function () { toast('离线模式：留言只保存在这台设备'); }, 2600);
        }
      }, 620);

      bootDone = true;
    });
  }

  /* ---------- 交互 ---------- */

  document.getElementById('btnWrite').addEventListener('click', function () {
    if (window.Cards) window.Cards.openWrite(submitMessage);
  });

  document.getElementById('btnWall').addEventListener('click', function () {
    if (window.Cards) window.Cards.openWall(messages.slice().reverse());
  });

  window.addEventListener('ornamenttap', function (e) {
    var id = e.detail && e.detail.id;
    var m = messages.find(function (x) { return x.id === id; });
    if (m && window.Cards) window.Cards.open(m);
  });

  // 首次提示 6 秒后淡出
  setTimeout(function () { hintEl.classList.add('gone'); }, 8000);

  // 手机返回键：先关面板
  window.addEventListener('popstate', function () {
    if (window.Cards) window.Cards.closeAll();
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !offline && bootDone) {
      fetchMessages().then(function (list) {
        if (list.length > messages.length) {
          messages = list;
          if (window.TreeScene) window.TreeScene.setMessages(messages);
          toast('有新祝福挂上来了 ✧');
        }
      });
    }
  });

  boot();
})();
