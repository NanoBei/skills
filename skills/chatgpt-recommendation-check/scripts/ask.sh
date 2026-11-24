#!/usr/bin/env bash
# 用法：
#   ask.sh send <questions.txt> [space名]      # 每行一个问题；每题一个临时聊天标签页并发送
#   ask.sh collect <spaceId> <out.json> [超时秒=480]  # 等回答完成，解析搜索词/引用，写入 JSON
#   ask.sh keep <spaceId>                      # 结束本轮但保留全部标签页给人检查
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
mode="${1:?mode: send|collect|keep}"

case "$mode" in
  send)
    cfg=$(python3 -I -c 'import json,sys
qs=[l.strip() for l in open(sys.argv[1],encoding="utf-8") if l.strip()]
print(json.dumps({"mode":"send","questions":qs,"spaceName":sys.argv[2]},ensure_ascii=False))' \
      "${2:?questions.txt}" "${3:-ChatGPT 推荐验证 $(date +%m%d-%H%M)}") ;;
  collect)
    out="$(cd "$(dirname "${3:?out.json}")" && pwd)/$(basename "$3")"
    cfg=$(printf '{"mode":"collect","spaceId":%d,"outFile":"%s","timeoutSec":%d}' "${2:?spaceId}" "$out" "${4:-480}") ;;
  keep)
    cfg=$(printf '{"mode":"keep","spaceId":%d}' "${2:?spaceId}") ;;
  *) echo "未知 mode: $mode" >&2; exit 2 ;;
esac

{ echo "const CFG = $cfg;"; cat "$DIR/chatgpt.mjs"; } | ego-browser nodejs
