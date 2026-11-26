#!/usr/bin/env node
'use strict';

/* 圣诞许愿树 —— 零依赖 Node 服务
   静态页 + 极简留言 API（JSON 文件存储）
   启动：node server.js   （默认 8686 端口） */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'messages.json');
const PORT = Number(process.env.PORT || 8686);
const MAX_KEEP = 800;          // 最多保留的留言条数
const MAX_NAME = 12;
const MAX_MSG = 120;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const SEED = [
  { name: '圣诞老人', hue: 45, message: '今年也有好好长大，辛苦了。' },
  { name: '小麋鹿', hue: 350, message: '把喜欢的人名字写在雪地上，风会替我读给他听。' },
  { name: '雪孩子', hue: 190, message: '愿你在冬天遇到的每一个人，都带着热气腾腾的善意。' },
];

let store = { messages: [] };

function newId() {
  return crypto.randomBytes(6).toString('hex');
}

function save() {
  const tmp = DATA_FILE + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function loadStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && Array.isArray(parsed.messages)) store = parsed;
  } catch (e) {
    if (e.code === 'ENOENT') {
      const now = Date.now();
      store = {
        messages: SEED.map((s, i) => ({
          id: newId(),
          name: s.name,
          message: s.message,
          hue: s.hue,
          ts: now - (SEED.length - i) * 60000,
        })),
      };
      save();
      console.log('[init] 首次运行，已写入 3 条示例祝福');
    } else {
      console.log('[warn] 读取数据失败，使用空数据：', e.message);
    }
  }
}

/* ---------- 工具 ---------- */

function clean(str, max) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function json(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

/* 简易限流：单 IP 10 分钟内最多 8 条 */
const buckets = new Map();
function allow(ip) {
  const now = Date.now();
  const win = 10 * 60 * 1000;
  let b = buckets.get(ip);
  if (!b || now - b.start > win) {
    b = { start: now, n: 0 };
    buckets.set(ip, b);
  }
  if (b.n >= 8) return false;
  b.n++;
  return true;
}

function readBody(req, limit = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch (e) {
        reject(new Error('bad json'));
      }
    });
    req.on('error', reject);
  });
}

/* ---------- API ---------- */

async function handleApi(req, res, url) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (url.pathname === '/api/health') {
    return json(res, 200, { ok: true, total: store.messages.length });
  }

  if (url.pathname === '/api/messages' && req.method === 'GET') {
    const list = store.messages.slice().sort((a, b) => a.ts - b.ts);
    return json(res, 200, { messages: list, total: list.length });
  }

  if (url.pathname === '/api/messages' && req.method === 'POST') {
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
      || req.socket.remoteAddress || 'unknown';
    if (!allow(ip)) {
      return json(res, 429, { error: '写得太快啦，歇一会儿再来 ✧' });
    }
    let body;
    try {
      body = await readBody(req);
    } catch (e) {
      return json(res, 400, { error: '请求格式不对' });
    }
    const name = clean(body.name, MAX_NAME) || '匿名旅人';
    const message = clean(body.message, MAX_MSG);
    if (message.length < 1) {
      return json(res, 400, { error: '祝福不能是空的哦' });
    }
    const hues = [45, 350, 190, 285, 130];
    const msg = {
      id: newId(),
      name,
      message,
      hue: hues[Math.floor(Math.random() * hues.length)],
      ts: Date.now(),
    };
    store.messages.push(msg);
    if (store.messages.length > MAX_KEEP) {
      store.messages = store.messages.slice(-MAX_KEEP);
    }
    save();
    return json(res, 200, { ok: true, message: msg, total: store.messages.length });
  }

  return json(res, 404, { error: 'not found' });
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}

/* ---------- 静态文件 ---------- */

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    pathname = '/';
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end('forbidden');
    return;
  }

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      const notFound = path.join(PUBLIC_DIR, '404.html');
      fs.readFile(notFound, (e2, buf) => {
        if (e2) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('404 · 这里只有雪');
        } else {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(buf);
        }
      });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    fs.readFile(filePath, (e3, buf) => {
      if (e3) {
        res.writeHead(500).end('read error');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': buf.length,
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=600',
      });
      res.end(buf);
    });
  });
}

/* ---------- 启动 ---------- */

loadStore();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => {
      console.error(e);
      if (!res.headersSent) json(res, 500, { error: 'internal' });
    });
    return;
  }
  serveStatic(req, res, url);
});

function lanIPs() {
  const out = [];
  const nis = os.networkInterfaces();
  for (const k of Object.keys(nis)) {
    for (const ni of nis[k] || []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  🎄 圣诞许愿树已点亮');
  console.log('  ─────────────────────────────');
  console.log('  本机：  http://127.0.0.1:' + PORT);
  for (const ip of lanIPs()) console.log('  局域网：http://' + ip + ':' + PORT);
  console.log('  数据：  ' + DATA_FILE);
  console.log('');
});
