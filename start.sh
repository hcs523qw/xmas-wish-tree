#!/bin/sh
# 圣诞许愿树 · 一键启动（已在跑就只提示）
cd "$(dirname "$0")" || exit 1

if pgrep -f "node server[.]js" >/dev/null 2>&1; then
  echo "已经在跑了 → http://127.0.0.1:8686"
  exit 0
fi

setsid nohup node server.js > /tmp/xmas.log 2>&1 < /dev/null &
sleep 1.2

if pgrep -f "node server[.]js" >/dev/null 2>&1; then
  echo "已启动 → http://127.0.0.1:8686"
  echo "局域网：$(node -e '
    const os=require("os"),n=os.networkInterfaces();let o=[];
    for(const k of Object.keys(n))for(const i of n[k]||[])if(i.family==="IPv4"&&!i.internal)o.push(i.address);
    console.log(o.map(a=>"http://"+a+":8686").join("  "));' 2>/dev/null)"
else
  echo "启动失败，看看 /tmp/xmas.log"
fi
