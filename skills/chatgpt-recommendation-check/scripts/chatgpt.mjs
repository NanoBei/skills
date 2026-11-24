// 由 ask.sh 在开头注入 `const CFG = {...};` 后交给 `ego-browser nodejs` 执行。
// CFG.mode: "send" | "collect" | "keep"

const CHAT_URL = "https://chatgpt.com/?temporary-chat=true";
const log = (o) => console.log(JSON.stringify(o, null, 1));

// 注入到页面：截获 ChatGPT 自己的 SSE 流（只读页面已有流量，不调用任何 API）
function installHook(question) {
  window.__cg = { q: question, raw: "", streams: 0, sentAt: Date.now() };
  const of = window.fetch;
  window.fetch = async function (...args) {
    const res = await of.apply(this, args);
    try {
      if ((res.headers.get("content-type") || "").includes("event-stream")) {
        window.__cg.streams++;
        const reader = res.clone().body.getReader();
        const dec = new TextDecoder();
        (async () => {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            window.__cg.raw += dec.decode(value, { stream: true });
          }
        })();
      }
    } catch (e) { window.__cg.err = String(e); }
    return res;
  };
}

// 在页面里解析流和 DOM，返回精简结果
function extract() {
  const cg = window.__cg;
  if (!cg) return { status: "no_hook", url: location.href };
  const raw = cg.raw;
  const done = raw.includes("message_stream_complete") || raw.includes("data: [DONE]");
  const clean = (u) => (u || "").replace(/[?&]utm_source=chatgpt\.com/, "").replace(/\?$/, "");
  const queries = new Set(), results = new Map(), cited = new Set(), linked = new Set();
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    if (o.type === "search_model_queries" && Array.isArray(o.queries)) o.queries.forEach((q) => queries.add(q));
    if (o.type === "search_result" && o.url) {
      const u = clean(o.url);
      if (!results.has(u)) results.set(u, { title: o.title || "", domain: o.attribution || "" });
    }
    if ((o.type === "cite" || o.type === "link") && Array.isArray(o.safe_urls))
      o.safe_urls.forEach((s) => (o.type === "cite" ? cited : linked).add(clean(s.url || s)));
    Object.values(o).forEach(walk);
  };
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data: ")) continue;
    const d = line.slice(6).trim();
    if (!d || d === "[DONE]") continue;
    try { walk(JSON.parse(d)); } catch {}
  }
  const withTitle = (u) => ({ url: u, title: results.get(u)?.title || "" });
  const main = document.querySelector("main")?.innerText || "";
  const start = Math.max(main.lastIndexOf("ChatGPT 说："), main.lastIndexOf("ChatGPT said:"));
  let answer = start >= 0 ? main.slice(start).replace(/^ChatGPT (说：|said:)\s*/, "") : main;
  answer = answer.split(/ChatGPT 可能会出错|ChatGPT can make mistakes/)[0].trim().slice(0, 8000);
  const blocked = /verify you are human|确认您是真人|Just a moment|登录|Log in/i.test(document.title + main.slice(0, 300)) && !raw;
  return {
    status: done ? "done" : blocked ? "blocked" : cg.streams ? "streaming" : "no_stream",
    question: cg.q,
    url: location.href,
    waitedSec: Math.round((Date.now() - cg.sentAt) / 1000),
    searched: results.size > 0 || queries.size > 0,
    queries: [...queries], // 为空但 searched=true：ChatGPT 未暴露改写后的搜索词
    cited: [...cited].map(withTitle),
    linkedInAnswer: [...linked].map(withTitle),
    searchResults: [...results].map(([url, v]) => ({ url, ...v })),
    answer,
  };
}

if (CFG.mode === "send") {
  const task = await taskSpace(CFG.spaceName);
  const pages = [task.page("p1")];
  for (let i = 1; i < CFG.questions.length; i++) pages.push(await task.newPage());
  const sent = [];
  for (let i = 0; i < CFG.questions.length; i++) {
    const page = pages[i], q = CFG.questions[i];
    try {
      await page.goto(CHAT_URL, { timeout: 45000 });
      await page.waitForSelector(".ProseMirror", { timeout: 30000 });
      await page.evaluate(installHook, q);
      await page.click(".ProseMirror", { label: `输入问题 ${i + 1}` });
      await page.keyboard.insertText(q);
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => window.__cg.streams > 0, undefined, { timeout: 20000 });
      sent.push({ page: page.label, ok: true, q });
    } catch (e) {
      sent.push({ page: page.label, ok: false, q, error: String(e).slice(0, 300) });
    }
    await page.waitForTimeout(1500); // 错开提交，降低限流风险
  }
  log({ taskSpaceId: task.spaceId, sent });
}

if (CFG.mode === "collect") {
  const fs = await import("node:fs/promises");
  const entry = (await listTaskSpaces()).find((s) => s.id === CFG.spaceId);
  if (!entry) throw new Error(`space ${CFG.spaceId} 不存在`);
  const task = entry.ownership === "user" ? await claimTaskSpace(CFG.spaceId)
    : entry.ownership === "agentDelegatedToUser" ? await takeOverTaskSpace(CFG.spaceId)
    : await taskSpace(CFG.spaceId);
  let pages = await task.pages();
  if (!pages.length) for (const t of await task.tabs()) if (t.url.includes("chatgpt.com")) pages.push(await task.adopt(t.page));
  const deadline = Date.now() + CFG.timeoutSec * 1000;
  let out = [];
  for (;;) {
    out = [];
    for (const p of pages) out.push({ page: p.label, ...(await p.evaluate(extract)) });
    const pending = out.filter((r) => r.status === "streaming");
    if (!pending.length || Date.now() > deadline) break;
    await pages[0].waitForTimeout(10000);
  }
  await fs.writeFile(CFG.outFile, JSON.stringify({ taskSpaceId: task.spaceId, results: out }, null, 1));
  log({
    taskSpaceId: task.spaceId,
    outFile: CFG.outFile,
    pages: out.map((r) => ({ page: r.page, status: r.status, q: r.question, queries: r.queries.length, cited: r.cited.length })),
  });
}

if (CFG.mode === "keep") {
  const task = await taskSpace(CFG.spaceId);
  const labels = (await task.pages()).map((p) => p.label);
  await task.finish({ keep: labels });
  log({ taskSpaceId: CFG.spaceId, kept: labels });
}
