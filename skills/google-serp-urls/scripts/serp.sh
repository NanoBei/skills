#!/usr/bin/env bash
# 用法：serp.sh <关键词> [输出json路径] [profileId]
# 在 ego lite 里用 Google 搜索关键词，抓第一页自然结果的 URL，stdout 打印最终列表。
# 默认用 xiao 用户配置的 profile（id: Profile 1），语言/地区/个性化跟用户自己搜一致。
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
keyword="${1:?关键词}"
out="${2:-$TMPDIR/google-serp-$(date +%m%d-%H%M%S).json}"
profile="${3:-Profile 1}"

cfg=$(python3 -I -c 'import json,sys
print(json.dumps({"keyword":sys.argv[1],"outFile":sys.argv[2],"num":10,"profileId":sys.argv[3]},ensure_ascii=False))' \
  "$keyword" "$out" "$profile")

{ echo "const CFG = $cfg;"; cat "$DIR/serp.mjs"; } | ego-browser nodejs || true

python3 -I -c 'import json,sys
path=sys.argv[1]
try:
    d=json.load(open(path,encoding="utf-8"))
except Exception as e:
    print("抓取失败，没拿到结果文件：%s" % path); sys.exit(1)
if d.get("status")=="blocked":
    print("⛔ Google 要人机验证：请到 ego lite 的 xiao profile 里处理完再重跑"); sys.exit(0)
rs=d.get("results",[])
for i,r in enumerate(rs,1):
    tag="首页" if r.get("isHome") else "内页"
    print("%d. %s  [%s]%s %s" % (i,r.get("url",""),tag,"（推测）" if r.get("guessed") else "",r.get("title","")))
print("\n共 %d 条自然结果" % len(rs))
if d.get("unresolved"): print("（%d 条未能还原，未列出）" % len(d["unresolved"]))
' "$out"
