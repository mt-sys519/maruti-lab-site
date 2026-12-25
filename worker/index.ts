/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    const response = await handler.fetch(request, env, ctx);
    if (url.pathname === "/bit/airhockey") return withResultCard(response, url.searchParams.get("r"));
    if (url.pathname === "/bit/bowling") {
      const en = url.searchParams.get("l") === "en"; // sent by someone playing in English
      const s = url.searchParams.get("s"), room = url.searchParams.get("room");
      return withRoomCard(withThrowCard(en ? withEnglishCard(response) : response, s, en), room, en);
    }
    return response;
  },
};

// AIR HOCKEY's shared results (/bit/airhockey?r=pro-legend-win) are the same
// page with its result's card (public/og/bit/airhockey, made by
// scripts/generate-airhockey-result-og.mjs) in place of the page's own picture,
// so X shows the card under the post. No page of its own per result: the
// canonical URL stays /bit/airhockey.
interface MetaElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  remove(): void;
}

const AIRHOCKEY_RESULT =/^(arcade-(easy|normal|hard)|pro-(elite|champion|legend))-(win|lose)$|^2p-(blue|yellow)$/;

function withResultCard(response: Response, slug: string | null): Response {
  if (!slug || !AIRHOCKEY_RESULT.test(slug)) return response;
  return withCard(response, `https://marutilab.com/og/bit/airhockey/${slug}.jpg`, "/og/bit/airhockey-square.png");
}

// BOWLING's shared throws (/bit/bowling?s=<the throw>): the same page with a card and
// words that say a throw has arrived. The first byte of the throw says which lane it is
// (prototypes/bowling/page/js/share.js, pack: the version, then a hundred pins, then the
// night), so the card shows that lane. How it ends is left for the page to show.
function withThrowCard(response: Response, code: string | null, en: boolean): Response {
  if (!code || !/^[\w-]{120,4000}$/.test(code)) return response;
  const first = atob(code.slice(0, 4).replace(/-/g, "+").replace(/_/g, "/")).charCodeAt(0);
  if (first >> 4 !== 1) return response;
  const card = `https://marutilab.com/og/bit/bowling/${en ? "en-" : ""}throw-${first & 4 ? "night" : "day"}${first & 8 ? "-100" : ""}.jpg`;
  return withCard(response, card, "/og/bit/bowling-square.png", en ? {
    title: "A throw for you | BOWLING",
    description: "Open the link to watch it, then throw one yourself. Free, no sign-up.",
  } : {
    title: "一投が届きました｜BOWLING",
    description: "リンクを開くと、届いた一投が見られます。そのまま自分でも投げられます。無料、登録不要。",
  });
}

// BOWLING's invitations (/bit/bowling?room=<the room>), sent to a friend to play against.
function withRoomCard(response: Response, room: string | null, en: boolean): Response {
  if (!room || !/^[A-Z0-9]{8}$/.test(room)) return response;
  return withCard(response, `https://marutilab.com/og/bit/bowling/${en ? "en-" : ""}room.jpg`, "/og/bit/bowling-square.png", en ? {
    title: "You're invited to a match | BOWLING",
    description: "Open the link, enter a name, and bowl one on one. Free, no sign-up.",
  } : {
    title: "対戦の招待が届きました｜BOWLING",
    description: "リンクを開いて名前を入れると、1対1の対戦が始まります。無料、登録不要。",
  });
}

// The page itself, sent by someone playing in English (/bit/bowling?l=en).
function withEnglishCard(response: Response): Response {
  return withCard(response, "https://marutilab.com/og/bit/bowling/en-game.jpg", "/og/bit/bowling-square.png", {
    title: "BOWLING | Realistic 3D bowling in your browser",
    description: "Swipe to throw, and hook the ball if you like. Ranks, a tournament, 100 pins, and online matches with a friend. Free, no sign-up.",
  });
}

function withCard(response: Response, card: string, squareEnd: string, words?: { title: string; description: string }): Response {
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  // the page also offers a square picture after the wide one; its four tags go,
  // so the card is the only picture
  let dropSquare = 0;
  const rewriter = new HTMLRewriter()
    .on('meta[property^="og:image"]', {
      element(el: MetaElement) {
        const property = el.getAttribute("property");
        const content = el.getAttribute("content") ?? "";
        if (property === "og:image" && content.endsWith(squareEnd)) dropSquare = 4;
        if (dropSquare > 0) {
          dropSquare--;
          el.remove();
          return;
        }
        if (property === "og:image") el.setAttribute("content", card);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el: MetaElement) {
        el.setAttribute("content", card);
      },
    });
  if (words) {
    const say = (selector: string, text: string) =>
      rewriter.on(selector, {
        element(el: MetaElement) {
          el.setAttribute("content", text);
        },
      });
    say('meta[property="og:title"]', words.title);
    say('meta[name="twitter:title"]', words.title);
    say('meta[property="og:description"]', words.description);
    say('meta[name="twitter:description"]', words.description);
  }
  return rewriter.transform(response);
}

export default worker;
