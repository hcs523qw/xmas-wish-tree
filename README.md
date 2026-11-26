# 🎄 圣诞许愿树 · Xmas Wish Tree

一棵会呼吸的、可以旋转的 3D 圣诞树。任何人打开网页都能写一张贺卡挂上去，别人再打开时也能看到 —— 留言存在服务端的 `data/messages.json` 里。

## 特点

- **加载动画**：转动的金色光环 + 描边画的圣诞树 + 英文进度提示（Loading the magic → Almost there）
- **进场动画**：`Merry Christmas` 逐字浮起、发光，随后圣诞树从底部一层层长出来
- **3D 圣诞树**：手写透视投影的螺旋针叶 + 串灯，拖动旋转、双指缩放、双击放大，松手有惯性
- **贺卡像贺卡**：米色纸纹、金边、红丝带、火漆印、楷体正文，3D 翻转弹出，打开时有星光爆开
- **贺卡墙**：横滑卡片，带吸附和指示点，点开可看整张
- **多人共享**：留言写入服务端 JSON，所有人都能看到（限流 8 条 / 10 分钟 / IP）
- **触控反馈**：按钮水波纹、点击震动、粒子星光、雪花视差
- **离线兜底**：接口不通时自动转本地存储，页面照常能用

## 启动

```bash
cd xmas
node server.js          # 或 npm start
```

默认端口 8686，启动后会打印本机和局域网地址。

- 手机自己看：`http://127.0.0.1:8686`
- 同一个 WiFi 下别人看：`http://<你的局域网IP>:8686`

## 让别人在公网打开

局域网之外的人要访问，用一条临时隧道即可（任选其一）：

```bash
# Cloudflare 临时隧道（免注册，给你一个 https 链接）
cloudflared tunnel --url http://localhost:8686

# 或者 ngrok
ngrok http 8686
```

把打印出来的公网地址发给朋友，手机打开就能留言。

## 数据

- 留言：`data/messages.json`（首次运行会写入 3 条示例祝福，删掉文件或清空 `messages` 即可重置）
- 最多保留 800 条，超出丢最早的
- 名字最长 12 字，留言最长 120 字，尖括号会被过滤

## 目录

```
xmas/
├── server.js              零依赖 HTTP 服务 + 留言 API
├── data/messages.json     留言数据
└── public/
    ├── index.html
    ├── style.css          全部视觉：夜空、加载、贺卡、面板
    └── js/
        ├── snow.js        夜空 / 雪 / 极光
        ├── tree.js        3D 圣诞树与交互
        ├── cards.js       贺卡弹层 / 贺卡墙 / 写贺卡
        └── app.js         启动流程、加载动画、接口调用
```

## 想改的地方

| 想改 | 位置 |
| --- | --- |
| 树的高矮胖瘦 | `tree.js` 里 `CFG.height` / `CFG.radius` / `CFG.turns` |
| 灯的颜色 | `tree.js` 里 `PALETTE` |
| 加载动画文案 | `app.js` 里 `LOADER_LINES` |
| 进场英文 | `app.js` 里 `Entry.play()` 的 `'Merry Christmas'` |
| 标题文字 | `index.html` 里 `.hud-title` |
| 主题色 | `style.css` 顶部 `:root` 变量 |
| 留言长度 / 条数上限 | `server.js` 里 `MAX_NAME` / `MAX_MSG` / `MAX_KEEP` |

祝你也有一棵，挂满别人心意的树。
