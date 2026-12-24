// Package colors are the Memphis Pastel Arcade accents (see
// project_marutibit_toyshop_rebrand memory): coral #FF7A5C, teal #2BB3A3,
// yellow #F4C430, blush #F2A0C1, periwinkle #7B8CDE, plum #6B3FA0, and now
// orange #FE941A. Seven
// games share six colors, so sequence and avenue repeat periwinkle - they
// sit far apart in the grid (positions 3 and 7) so it doesn't read as a
// clash. Repeats are fine and expected from here on - the catalog is meant to
// keep growing well past the palette. What is not fine is a repeat that lands
// next to itself: the shelf runs as a loop, so the ninth machine stands
// beside the first, and mixpop in coral put two coral machines shoulder to
// shoulder with angle. It takes a seventh colour rather than one of the six:
// orange #FE941A, which is the juice the machine is pouring in its own
// artwork. Coral next to it is a redder thing, and the shelf has no other
// orange to sit beside.
// magnetboard, the tenth, now closes the loop: it stands between mixpop's
// orange and angle's coral, so both warm colours are out - and its own red
// plastic would read as a third coral anyway. It takes periwinkle, the
// shelf's blue, because the board also comes in blue (one of its three frame
// colours). The other two periwinkles, sequence and avenue, sit three or
// more machines away on either side.
// airhockey, the eleventh, takes magnetboard's place between it and angle, so
// periwinkle and coral are both out - and red would be the table's own colour
// repeated as a second coral. It takes teal, which nothing near it wears:
// paku, the other teal, is five machines away.
// billiards, the twelfth, now closes the loop between airhockey's teal and
// angle's coral, so both are out. It takes yellow (the user's pick), which is
// also the 1 and the 9 on its own table; blank, the other yellow, stands two
// machines away, past angle.
// bowling, the thirteenth, now stands between billiards' yellow and angle's coral, so
// both are out. It takes periwinkle, the blue of the ball in its own title; the other
// three periwinkles are three or more machines away on either side.
export const bitGames = [
  { id: "angle", number: "001", name: "ANGLE", kana: "アングル", kind: "角度当てゲーム", href: "/bit/angle", description: "三角形を組み合わせ、示された角度から答えを導く。", featured: true, color: "#FF7A5C" },
  { id: "blank", number: "002", name: "BLANK", kana: "ブランク", kind: "空欄補完ゲーム", href: "/bit/blank", description: "四則演算の空欄に入る数字を逆算する。", featured: true, color: "#F4C430" },
  { id: "sequence", number: "003", name: "SEQUENCE", kana: "シークエンス", kind: "順番推理ゲーム", href: "/bit/sequence", description: "数の並びに隠れた規則を見抜く。", featured: true, color: "#7B8CDE" },
  { id: "input-rain", number: "004", name: "INPUT RAIN", kana: "インプットレイン", kind: "タイピング／フリック入力ゲーム", href: "/bit/input-rain", description: "落ちてくる言葉を、消える前に打ち込む。", featured: true, color: "#6B3FA0" },
  { id: "paku", number: "005", name: "PAKU", kana: "パク", kind: "エサやりゲーム", href: "/bit/paku", description: "水槽の熱帯魚に、タップで餌をあげる。", featured: false, color: "#2BB3A3" },
  { id: "liltorb", number: "006", name: "LILT ORB", kana: "リルトオーブ", kind: "粒子操作トイ", href: "/bit/liltorb", description: "触れると粒子が集まる、癒しと刺激の球体トイ。", featured: false, color: "#F2A0C1" },
  { id: "avenue", number: "007", name: "AVENUE", kana: "アベニュー", kind: "ピクセルアート・アンビエント", href: "/bit/avenue", description: "1996年の雨の部屋で、偶然生まれる音を眺めて聴く。", featured: false, color: "#7B8CDE" },
  { id: "neonbreak", number: "008", name: "NEON BREAK", kana: "ネオンブレイク", kind: "ナインボール", href: "/bit/neonbreak", description: "ネオンの台で9番を狙う、ナインボール。", featured: false, color: "#6B3FA0" },
  { id: "mixpop", number: "009", name: "MIX POP", kana: "ミックスポップ", kind: "ドリンク調合トイ", href: "/bit/mixpop", description: "六つのジュースを混ぜて、できた一杯に名前をつける。", featured: false, color: "#FE941A" },
  { id: "magnetboard", number: "010", name: "MAGNET BOARD", kana: "マグネットボード", kind: "磁気お絵かきボード", href: "/bit/magnetboard", description: "砂鉄で描いて、つまみでシャーッと消す磁気お絵かきボード。", featured: false, color: "#7B8CDE" },
  { id: "airhockey", number: "011", name: "AIR HOCKEY", kana: "エアホッケー", kind: "エアホッケー", href: "/bit/airhockey", description: "カンッと打って、スーッと滑る。ゲームセンターのエアホッケー。", featured: false, color: "#2BB3A3" },
  { id: "billiards", number: "012", name: "BILLIARDS", kana: "ビリヤード", kind: "ビリヤード", href: "/bit/billiards", description: "引いて、離して撞く。7フィートの台で遊ぶ、ナインボールとエイトボール。", featured: false, color: "#F4C430" },
  { id: "bowling", number: "013", name: "BOWLING", kana: "ボウリング", kind: "ボウリング", href: "/bit/bowling", description: "リアル志向のボウリング。指でなぞって投げて、カーブもかけられます。", featured: false, color: "#7B8CDE" },
] as const;

// The home hero only teases a handful of games (not the whole, ever-growing
// catalog) - /bit is the full index.
export const featuredBitGames = bitGames.filter((game) => game.featured);

export type BitGameId = (typeof bitGames)[number]["id"];

// The RETRO series: games for the MB-01 RETRO handheld, each one a cartridge. Kept apart
// from the catalog above, whose games share MarutiBit's navs and shelf; on /bit the newest
// cartridge is shown first, above the rest.
export const retroGames = [
  {
    id: "nighttowngo",
    serial: "RETRO 02",
    name: "NIGHT TOWN GO",
    kind: "夜の町の連打ゲーム",
    href: "/bit/nighttowngo",
    label: "/bit/retro/nighttowngo-label.jpg",
    description: "町に灯りをともし、花火を打ち上げ、流れ星を撮って、夜汽車の屋根から大ジャンプ。",
  },
  {
    id: "hyperprop",
    serial: "RETRO 01",
    name: "HYPER PROP",
    kind: "人力飛行ゲーム",
    href: "/bit/hyperprop",
    label: "/bit/retro/hyperprop-label.jpg",
    description: "高台で機体を抱えて走り、飛び乗って、ペダルを連打して湖の向こうを目指す。",
  },
] as const;

// The one NEW on the whole site. A NEW on every section's latest meant three
// of them at once (a mini game, the RETRO cartridge, the desktop clock), and a
// sticker that is on everything says nothing. Whatever is named here - a mini
// game or a RETRO cartridge - wears the sticker, and nothing else does; the
// next release moves it by changing this one word.
export const newestRelease: string = "bowling";
