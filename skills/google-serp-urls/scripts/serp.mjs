// 由 serp.sh 在开头注入 `const CFG = {...};` 后交给 `ego-browser nodejs` 执行。
// CFG: { keyword, outFile, num, profileId }

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const fs = await import("node:fs/promises");

// 在页面里提取 Google 第一页自然结果：只认带 h3 的结果链接，排除广告与 Google 自身链接
function extractResults() {
  const out = [];
  const seen = new Set();
  const c = { total: 0, withH3: 0, ad: 0, noHref: 0, dup: 0 };
  const root = document.querySelector("#rso") || document.querySelector("#search") || document.body;
  const h3Count = root.querySelectorAll("h3").length;
  const anchors = [...root.querySelectorAll("a")];
  c.total = anchors.length;
  for (const a of anchors) {
    const h3 = a.querySelector("h3");
    if (!h3) continue;
    c.withH3++;
    if (a.closest("#tads, #tadsb, [data-text-ad], [data-text-ad-container]")) { c.ad++; continue; }
    const href = a.getAttribute("href") || "";
    if (!href) { c.noHref++; continue; }
    if (seen.has(href)) { c.dup++; continue; }
    seen.add(href);
    const block = a.closest("div.MjjYud, div.g, div[data-hveid]") || a.parentElement;
    const cite = block?.querySelector("cite");
    out.push({
      href,
      title: (h3.textContent || "").trim(),
      cite: cite ? cite.textContent.trim() : null,
    });
  }
  return { results: out, h3Count, counters: c };
}

// 还原真实 URL：Google 常用 /goto?url=<加密串> 跳转，跟随重定向才能拿到最终地址
async function resolveUrl(href) {
  if (!href) return { url: null, err: "no href" };
  const abs = href.startsWith("http") ? href : "https://www.google.com" + href;
  let u;
  try {
    u = new URL(abs);
  } catch {
    return { url: null, err: "bad url" };
  }
  if (u.pathname === "/url") {
    const q = u.searchParams.get("q");
    if (q && /^https?:\/\//i.test(q)) return { url: q, err: null };
  }
  if (!/(\.|^)google\.[a-z.]+$/i.test(u.hostname)) return { url: abs, err: null };

  let last = "unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(abs, {
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": UA, accept: "text/html,*/*" },
      });
      if (r.url && !/(\.|^)google\.[a-z.]+$/i.test(new URL(r.url).hostname)) {
        return { url: r.url, err: null };
      }
      last = `status ${r.status}`;
    } catch (e) {
      last = String(e).slice(0, 120);
    }
    await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
  }
  return { url: null, err: last };
}

// 兜底：用 Google 显示的 cite 文本重建 URL（如 "https://topgames.gg › medrare"）
function fromCite(cite) {
  if (!cite || !/^https?:\/\//i.test(cite)) return null;
  const parts = cite.split(/\s*›\s*/);
  let url = parts[0].replace(/\/+$/, "");
  for (const p of parts.slice(1)) {
    if (!p || /\.\.\.$/.test(p)) return null;
    url += "/" + p;
  }
  return url;
}

const task = await taskSpace(`Google SERP ${CFG.keyword}`, { profileId: CFG.profileId });
const page = task.page("p1");
const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(CFG.keyword)}&num=${CFG.num}`;

await page.goto(searchUrl, { timeout: 45000 });

// 同意页：点掉再回搜索页
if (/consent\.google\./.test(await page.url())) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button, div[role=button]")].find((el) =>
      /accept all|accept the use of cookies|同意|接受全部/i.test(el.textContent || ""),
    );
    if (b) b.click();
  });
  await page.waitForTimeout(2000);
  await page.goto(searchUrl, { timeout: 45000 });
}

const pageText = await page.evaluate(() => document.body.innerText.slice(0, 600));
if (/unusual traffic|not a robot|verify you are human|detected unusual traffic/i.test(pageText)) {
  await fs.writeFile(
    CFG.outFile,
    JSON.stringify({ status: "blocked", keyword: CFG.keyword, profileId: CFG.profileId, url: await page.url() }, null, 1),
  );
  process.exit(0);
}

try {
  // 等结果标题出现，不只等 #rso 容器：容器先到、标题后渲染时抓不到结果
  await page.waitForSelector("#rso h3", { timeout: 20000 });
} catch {
  // 没有结果标题，交给下面的空结果分支
}
await page.waitForTimeout(2000);

let { results: raw, h3Count, counters } = await page.evaluate(extractResults);
if (!raw.length) {
  await page.waitForTimeout(3000);
  ({ results: raw, h3Count, counters } = await page.evaluate(extractResults));
}

// 串行解析：并发打 Google 跳转链接会被限流
const resolved = [];
for (const r of raw) {
  const res = await resolveUrl(r.href);
  resolved.push({ ...r, url: res.url, err: res.err });
  await new Promise((res2) => setTimeout(res2, 400));
}

const results = [];
const unresolved = [];
for (const r of resolved) {
  let url = r.url;
  let guessed = false;
  if (!url || !/^https?:\/\//i.test(url)) {
    url = fromCite(r.cite);
    guessed = !!url;
  }
  if (!url) {
    unresolved.push({ title: r.title, cite: r.cite, err: r.err });
    continue;
  }
  let u;
  try {
    u = new URL(url);
  } catch {
    unresolved.push({ title: r.title, cite: r.cite, err: r.err });
    continue;
  }
  if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname)) {
    unresolved.push({ title: r.title, cite: r.cite, err: r.err });
    continue;
  }
  const path = u.pathname.replace(/\/+$/, "");
  results.push({
    url,
    title: r.title,
    cite: r.cite,
    guessed,
    domain: u.hostname.replace(/^www\./, ""),
    isHome: path === "",
  });
}

await fs.writeFile(
  CFG.outFile,
  JSON.stringify(
    {
      status: results.length ? "ok" : "empty",
      keyword: CFG.keyword,
      profileId: CFG.profileId,
      searchUrl,
      finalUrl: await page.url(),
      h3Count,
      counters,
      unresolved,
      results,
    },
    null,
    1,
  ),
);

await task.finish({ keep: [] });
