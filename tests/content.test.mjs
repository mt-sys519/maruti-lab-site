import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

// The page module reads its posts through Vite's import.meta.glob, which only
// exists inside the bundler, so the test reads the same folder from disk and
// parses the front matter itself. That also keeps it from agreeing with a bug
// in the parser it is checking.
const postsDir = new URL("../content/posts/", import.meta.url);

async function readPosts() {
  const names = (await readdir(postsDir)).filter((name) => name.endsWith(".md"));
  return Promise.all(
    names.map(async (name) => {
      const source = await readFile(new URL(name, postsDir), "utf8");
      const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
      const data = {};
      for (const line of (match?.[1] ?? "").split(/\r?\n/)) {
        const at = line.indexOf(":");
        if (at !== -1) data[line.slice(0, at).trim()] = line.slice(at + 1).trim();
      }
      return { slug: name.replace(/\.md$/, ""), data, body: source.slice(match?.[0].length ?? 0) };
    }),
  );
}

async function render(path) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

const published = async () =>
  (await readPosts()).filter((post) => post.data.draft !== "true");

test("renders the notes index with every published post", async () => {
  const response = await render("/blog");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /LabNote/);
  for (const post of await published()) {
    assert.match(html, new RegExp(`href="/blog/${post.slug}"`));
    assert.ok(html.includes(post.data.title), `${post.slug} is missing its title`);
  }
});

test("renders a post as HTML rather than raw Markdown", async () => {
  const [post] = await published();
  if (!post) return;
  const response = await render(`/blog/${post.slug}`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(post.data.title));
  assert.match(html, /class="postBody"/);
  const body = html.slice(html.indexOf('class="postBody"'));
  // A body still showing "## " never went through the renderer.
  assert.doesNotMatch(body.slice(0, 6000), />\s*##\s/);
  if (/^##\s/m.test(post.body)) assert.match(body.slice(0, 6000), /<h2/);
});

test("drafts stay off the site", async () => {
  const drafts = (await readPosts()).filter((post) => post.data.draft === "true");
  const html = await (await render("/blog")).text();
  for (const draft of drafts) {
    assert.doesNotMatch(html, new RegExp(`href="/blog/${draft.slug}"`));
  }
  const missing = await render("/blog/this-slug-does-not-exist");
  assert.equal(missing.status, 404);
});

test("every post carries the metadata the article page needs", async () => {
  for (const post of await readPosts()) {
    assert.match(
      post.data.date ?? "",
      /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/,
      `${post.slug} needs a date: YYYY-MM-DD, optionally with HH:MM`,
    );
    assert.ok(post.data.title?.trim(), `${post.slug} needs a title`);
    assert.equal(
      post.slug,
      encodeURIComponent(post.slug),
      `${post.slug} needs a URL-safe file name`,
    );
  }
});

test("the notes are reachable from the site's navigation", async () => {
  const html = await (await render("/")).text();
  assert.match(html, /href="\/blog"/);
});

// The download page carried the argument for the product but not a word about
// using it, which is the shape of page that fails an AdSense review.
test("the CLOCK page explains how the app is actually used", async () => {
  const html = await (await render("/clock")).text();
  assert.match(html, /使い方/);
  for (const control of ["CLOCK MODE", "COLOR", "EFFECT", "PIN", "INFO"]) {
    assert.ok(html.includes(control), `${control} is missing from the guide`);
  }
  assert.match(html, /GREEN/);
  assert.match(html, /CORRUPT/);
  assert.match(html, /Windows 10 \/ 11/);
});

// SwiftCrop moved in from its own domain. The page has to carry the tool and
// enough of its own writing to be worth landing on.
test("the SwiftCrop page embeds the tool and explains it", async () => {
  const response = await render("/swiftcrop");
  assert.equal(response.status, 200);
  const html = await response.text();
  // The tool is part of this document now, not a frame pointing at a second
  // URL that said the same things: its markup, and its heading, are here.
  assert.match(html, /class="swiftcrop-app"/);
  assert.match(html, /id="file-input"/);
  assert.doesNotMatch(html, /<iframe/, "the tool is embedded again");
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, "the page should have one h1");
  assert.match(html, /使い方/);
  for (const heading of ["出力サイズ", "フォーマットと品質", "保存方法"]) {
    assert.ok(html.includes(heading), `${heading} is missing from the guide`);
  }
  // swiftcrop.jp redirects here now, so this is the copy search should see.
  assert.doesNotMatch(html, /content="noindex/);
  assert.doesNotMatch(html, /swiftcrop\.jp/);
});

test("the SwiftCrop FAQ came across whole", async () => {
  const html = await (await render("/swiftcrop/faq")).text();
  for (const q of [
    "SwiftCropは無料で使えますか？",
    "画像はサーバーへ送信・保存されますか？",
    "ZIP保存と個別保存の違いは？",
    "AIの自動タグ付けやモデル学習もできますか？",
  ]) {
    assert.ok(html.includes(q), `${q} is missing`);
  }
  assert.match(html, /FAQPage/);
  assert.doesNotMatch(html, /privacy\.html|contact\.html/);
});

// COLOR RE:FINE followed SwiftCrop in. Its model is 215MB in eleven parts, so
// the pieces and the licence notices matter as much as the page does.
test("the COLOR RE:FINE pages carry the tool, the help and the notices", async () => {
  const page = await (await render("/color-refine")).text();
  assert.match(page, /src="\/color-refine-app\/index\.html"/);
  assert.match(page, /215MB/);
  // color-refine.com redirects here now.
  assert.doesNotMatch(page, /content="noindex/);

  const help = await (await render("/color-refine/help")).text();
  for (const q of ["写真はサーバーへ送信されますか？", "2回目以降もダウンロードされますか？"]) {
    assert.ok(help.includes(q), `${q} is missing`);
  }

  // Apache 2.0 requires the notice to travel with the work.
  const licenses = await (await render("/color-refine/licenses")).text();
  assert.match(licenses, /DDColor/);
  assert.match(licenses, /ONNX Runtime Web/);
  assert.match(licenses, /Apache License 2\.0/);
  assert.match(licenses, /MIT License/);
});

test("every MarutiBit game has a screen photographed for the machine of the day", async () => {
  const games = await readFile(new URL("../app/bit/games.ts", import.meta.url), "utf8");
  const ids = [...games.matchAll(/\{ id: "([a-z-]+)"/g)].map((match) => match[1]);
  assert.ok(ids.length >= 8, "the catalog should have been parsed");
  const shots = await readdir(new URL("../public/games/shots/", import.meta.url));
  for (const id of ids) {
    // A new game added to the catalog without running
    // scripts/capture-game-shots.mjs would show a broken image on /bit on
    // whichever day the date happened to pick it.
    assert.ok(shots.includes(`${id}.webp`), `missing screen shot for ${id}`);
  }
});

// The note section is about to go from three articles to a hundred, and what
// is cheap to change now is expensive to change then. The URL a post answers
// on, the dates it reports and the way the index is paged are pinned here
// rather than left to be discovered at article ninety.
test("a post can be renamed without moving, and updated: stays honest", async () => {
  for (const post of await readPosts()) {
    // A post called page.md would sit under /blog/page/2's route.
    assert.notEqual(post.slug, "page", "page.md is a reserved file name");
    assert.notEqual(post.data.slug, "page", post.slug + " claims a reserved slug");
    if (post.data.updated === undefined) continue;
    assert.match(
      post.data.updated,
      /^\d{4}-\d{2}-\d{2}$/,
      post.slug + ": updated must be YYYY-MM-DD",
    );
    assert.ok(
      post.data.updated >= post.data.date,
      post.slug + ": updated is earlier than the date it was published",
    );
  }
});

test("an article says when it was published and when it last changed", async () => {
  for (const post of await published()) {
    const slug = post.data.slug || post.slug;
    // The date may carry a time for ordering; only the day is ever published.
    const day = post.data.date.slice(0, 10);
    const changed = post.data.updated || day;
    const html = await (await render(`/blog/${slug}`)).text();
    assert.match(html, /"@type":"BlogPosting"/, `${post.slug} carries no article schema`);
    assert.ok(
      html.includes(`"datePublished":"${day}"`),
      `${post.slug} reports the wrong publication date`,
    );
    // The whole point of updated: - an edited post that still announced its
    // publication date would be telling Google to ignore the edit.
    assert.ok(
      html.includes(`"dateModified":"${changed}"`),
      `${post.slug} reports the wrong modified date`,
    );
    assert.ok(
      html.includes(`<link rel="canonical" href="https://marutilab.com/blog/${slug}">`),
      `${post.slug} has no canonical URL`,
    );
  }
});

test("the sitemap reports the last change, not the first publication", async () => {
  const xml = await (await render("/sitemap.xml")).text();
  for (const post of await published()) {
    const slug = post.data.slug || post.slug;
    const changed = post.data.updated || post.data.date.slice(0, 10);
    assert.ok(
      xml.includes(`<loc>https://marutilab.com/blog/${slug}</loc><lastmod>${changed}</lastmod>`),
      `${post.slug} is missing or stale in the sitemap`,
    );
  }
});

test("a note folded into another sends its old address there", async () => {
  const moved = {
    "reverse-calculation": "brain-puzzles",
    "number-sequence-rules": "brain-puzzles",
    "triangle-angle-rules": "brain-puzzles",
    "flick-input-faster": "typing-practice-game",
    "colorize-with-reference": "colorize-old-photos",
    "post-animated-art-sns": "gif-apng-webp-mp4",
  };
  const xml = await (await render("/sitemap.xml")).text();
  for (const [from, to] of Object.entries(moved)) {
    const response = await render(`/blog/${from}`);
    assert.ok(response.status === 301 || response.status === 308, `${from} should redirect`);
    assert.equal(response.headers.get("location"), `/blog/${to}`);
    assert.equal((await render(`/blog/${to}`)).status, 200);
    assert.ok(!xml.includes(`/blog/${from}<`), `${from} is still in the sitemap`);
  }
});

test("a robot opening a page gets no visitor number", async () => {
  // No database here: a robot is turned away before it is needed (0), a person reaches it (503).
  const visit = async (userAgent) => {
    const { default: worker } = await import(new URL("../dist/server/index.js", import.meta.url).href);
    return worker.fetch(
      new Request("http://localhost/api/visit", { method: "POST", headers: { "user-agent": userAgent } }),
      { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
      { waitUntil() {}, passThroughOnException() {} },
    );
  };
  for (const robot of [
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 Chrome/159.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0)",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  ]) {
    const response = await visit(robot);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).no, 0);
  }
  for (const person of [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 21) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36",
  ]) assert.notEqual((await visit(person)).status, 200, `${person} was taken for a robot`);
});

test("pages of the index that do not exist answer with a real 404", async () => {
  // Page one is /blog and always will be; /blog/page/2 onwards is the rest.
  const first = await render("/blog");
  assert.equal(first.status, 200);
  assert.ok((await first.text()).includes('href="/blog/'));

  // A soft 404 - a page that answers 200 and merely asks not to be indexed -
  // is still a page to everything that reads the site. These are not pages.
  for (const path of ["/blog/page/999", "/blog/page/abc", "/blog/page/-3"]) {
    assert.equal((await render(path)).status, 404, `${path} should be a 404`);
  }
  // /blog/page/1 is the one exception: the page it names does exist.
  const one = await render("/blog/page/1");
  assert.ok(one.status === 301 || one.status === 308, "page 1 should redirect");
  assert.equal(one.headers.get("location"), "/blog");
});

// The application is in review, and the two tools came from domains that
// carried their own advertising. COLOR RE:FINE still loaded the AdSense script
// and drew an empty "ADVERTISEMENT" box above the fold months after the move.
test("the embedded tools serve no advertising of their own", async () => {
  for (const app of ["swiftcrop-app", "color-refine-app"]) {
    const html = await readFile(
      new URL(`../public/${app}/index.html`, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(html, /googlesyndication|adsbygoogle/, `${app} loads AdSense`);
    assert.doesNotMatch(html, /ad-placeholder|ADVERTISEMENT/, `${app} shows an empty ad slot`);
  }
});

// Reading a note is the moment someone is most likely to want to say thanks,
// and for five articles the only way to do it was one word among eleven in
// the footer.
test("a note ends with a way to buy the coffee", async () => {
  const [post] = await published();
  if (!post) return;
  const html = await (await render(`/blog/${post.data.slug || post.slug}`)).text();
  assert.match(html, /class="supportSection"/, "the support band is missing");
  assert.match(html, /コーヒーを一杯/);
  assert.match(html, /href="https:\/\/buymeacoffee\.com\/marutilab"/);
});

// Two notes went out on one day and the older one sat on top, because the
// comparator returned -1 for a tie - which is not an ordering - and the list
// fell back to the file names, backwards.
test("the index runs newest first, and a time settles a shared day", async () => {
  const notes = (await published())
    .map((post) => ({ slug: post.data.slug || post.slug, stamp: post.data.date }))
    .sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : 0));
  const html = await (await render("/blog")).text();
  const list = html.slice(html.indexOf('class="postGrid"'));
  const shown = [...list.matchAll(/href="\/blog\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(shown.slice(0, notes.length), notes.map((n) => n.slug));
});

// YURAMEKI came across as pages rather than as an iframe: its studio is a
// client component of this site, its stylesheet is scoped under .yuramekiPage,
// and its own writing kept its own URLs rather than being folded into the
// lab's About.
test("YURAMEKI is part of the site, not a frame in it", async () => {
  const pages = {
    "/yurameki": "一枚の絵に",
    "/yurameki/about": "イラストや写真を、動かす",
    "/yurameki/gallery": "動きのサンプル",
    "/yurameki/faq": "よくある質問",
    "/yurameki/credits": "制作と出所",
  };
  for (const [path, heading] of Object.entries(pages)) {
    const response = await render(path);
    assert.equal(response.status, 200, `${path} should answer`);
    const html = await response.text();
    assert.ok(html.includes(heading), `${path} lost its heading`);
    assert.match(html, /class="yuramekiPage"/, `${path} is not scoped`);
    // The whole point: no frame, and nothing left pointing at the old domain.
    assert.doesNotMatch(html, /<iframe/, `${path} should not be framed`);
    assert.doesNotMatch(html, /yurameki\.tokyo/, `${path} still points at the old site`);
  }
});

test("YURAMEKI says in plain words what it is", async () => {
  const studio = await (await render("/yurameki")).text();
  assert.match(studio, /<title>[^<]*イラストを動かす/, "the studio's title hides what it does");
  for (const phrase of ["YURAMEKIについて", "動かす場所を囲む", "GIF", "MP4"]) {
    assert.ok(studio.includes(phrase), `the studio's guide lost "${phrase}"`);
  }
  const about = await (await render("/yurameki/about")).text();
  for (const phrase of ["できること", "呼吸", "たなびき", "灯り", "波紋", "APNG"]) {
    assert.ok(about.includes(phrase), `About lost "${phrase}"`);
  }
  // Usage questions, not only the questions about rights.
  const faq = await (await render("/yurameki/faq")).text();
  assert.ok(faq.includes("どうやって画像を動かすのですか"), "the FAQ lost its first usage question");
});

test("the About page keeps the tools inside the site", async () => {
  // Both had moved in and both still 301 back here, so linking out sent a
  // reader round a redirect to arrive where they already were.
  const html = await (await render("/about")).text();
  assert.doesNotMatch(html, /swiftcrop\.jp/, "About still links out to the old SwiftCrop domain");
  assert.doesNotMatch(html, /color-refine\.com/, "About still links out to the old COLOR RE:FINE domain");
});

test("YURAMEKI's support link points at the page that exists", async () => {
  // It read an env var its old project set and this one does not, so all three
  // places that offer it said the support page was coming soon instead.
  for (const path of ["/yurameki", "/yurameki/about"]) {
    const html = await (await render(path)).text();
    assert.match(html, /buymeacoffee\.com\/marutilab/, `${path} lost the support link`);
    assert.ok(!html.includes("準備中です"), `${path} still calls the support page unfinished`);
  }
});

test("the studio carries no advertising or second analytics", async () => {
  const html = await (await render("/yurameki")).text();
  assert.doesNotMatch(html, /googlesyndication|adsbygoogle/);
  assert.doesNotMatch(html, /G-XGDEFLVL8W/);
});
