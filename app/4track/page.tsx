import type { Metadata } from "next";
import styles from "./FourTrackPage.module.css";
import { SiteFooter } from "../SiteFooter";
import { FourTrackMark } from "../icons";
import { ToolBrand } from "../SiteHeader";
import { PrAds } from "../PrAds";

const title = "4TRACK CASSETTE SAMPLER";
const description = "音を切る、並べる、録る。ブラウザだけで使える4トラック・カセットサンプラー。";

const features = [
  { label: "トラック操作", color: "#FF7A29", copy: "各トラックのV(音量)・P(パン)・EQ・M(ミュート)・S(ソロ)・REC(マイク録音)をまとめて調整できます。" },
  { label: "レベルメーター", color: "#1CADA0", copy: "緑→黄→赤で音の大きさを表示するL/Rメーター。黄色に入る手前が目安、赤は歪みの合図です。" },
  { label: "テンポを変える", color: "#F0B429", copy: "元のBPMを自動推定し、音程はそのまま、テンポだけ変えた新しいサンプルを作ります。" },
  { label: "センターにモノラル化", color: "#C24B3A", copy: "マイク録音が左右どちらかに片寄ってしまった時、中央から鳴る新しいサンプルに変換します。" },
  { label: "MASTER", color: "#3A6EA5", copy: "全体の音量とEQプリセットを調整。クリップランプが赤く光ったら音量を下げてください。" },
  { label: "LO-FI", color: "#8B5FA8", copy: "テープのサチュレーションや劣化感を加えるエフェクトです。ON/OFFと強さを調整できます。" },
  { label: "CLICK(メトロノーム)", color: "#3FA34D", copy: "BPMと拍子を設定してモニター用のクリック音を鳴らします。WAV書き出しには含まれません。" },
  { label: "ズーム", color: "#E8A33D", copy: "タイムライン左上の+/-でクリップの表示倍率を変更できます。" },
  { label: "元に戻す・やり直す", color: "#5FAE9D", copy: "Ctrl+Z / Ctrl+Shift+Zまたはインスペクターのボタンで、クリップの追加・削除・移動・音量/フェード変更を取り消せます。" },
  { label: "プロジェクトをクリア", color: "#D94F3D", copy: "サンプル・トラック・保存データを全消去します。確認ポップアップが出て、取り消しはできません。" },
  { label: "自動保存", color: "#2E4A63", copy: "作業内容はブラウザに自動保存され、次に開いた時に復元されます。別端末・別ブラウザには引き継がれません。" },
];

export const metadata: Metadata = {
  // A search result is read by someone who has never heard the name, so the
  // title says what the tool does first, as YURAMEKI's does.
  title: { absolute: "ブラウザで音を切って並べる｜4TRACK CASSETTE SAMPLER" },
  description,
  alternates: { canonical: "/4track" },
  // Its own tab icon: the cassette from the tool's toolbar, minus the hub dots that
  // vanish at sixteen pixels, on the page's cream.
  icons: {
    icon: [
      { url: "/tools/4track/icons/favicon.svg", type: "image/svg+xml" },
      { url: "/tools/4track/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/tools/4track/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: "/4track",
    title: `${title} | Maruti Lab`,
    description,
    images: [{ url: "/og/4track.png", width: 1200, height: 630, alt: "4TRACK CASSETTE SAMPLER" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} | Maruti Lab`,
    description,
    images: ["/og/4track.png"],
  },
};

export default function FourTrackPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: title,
    url: "https://marutilab.com/4track",
    description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "JPY" },
    creator: { "@type": "Organization", name: "Maruti Lab", url: "https://marutilab.com/" },
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <ToolBrand
          name="4TRACK"
          href="/4track"
          mark={<FourTrackMark />}
          className={styles.brand}
          markClassName={styles.brandMark}
        />
        <nav aria-label="ページナビゲーション">
          <a href="#guide">使い方</a>
          <a href="/privacy">Privacy</a>
          <a className={styles.support} href="https://buymeacoffee.com/marutilab" target="_blank" rel="noreferrer">Coffee</a>
        </nav>
      </header>

      <section className={styles.intro} aria-labelledby="fourtrack-title">
        <div>
          <p className={styles.kicker}>MARUTI LAB / BROWSER TOOL</p>
          <h1 id="fourtrack-title">4TRACK <span>CASSETTE SAMPLER</span></h1>
        </div>
        <div className={styles.lead}>
          <p>音を切る、並べる、録る。<br />ブラウザだけで使える4トラック・サンプラー。</p>
          <span>LOCAL PROCESSING · FREE · NO SIGN-UP</span>
        </div>
      </section>

      <section className={styles.toolSection} aria-label="4TRACK CASSETTE SAMPLER 本体">
        <div className={styles.toolBar}>
          <span>STUDIO / READY</span>
          <span>PC・タブレット推奨</span>
          <a href="/tools/4track/index.html" target="_blank" rel="noreferrer">大きな画面で開く</a>
        </div>
        <div className={styles.portraitNotice}>
          <strong>画面を横向きにしてください</strong>
          <p>4トラック編集画面は横向きで使用できます。</p>
        </div>
        <iframe
          className={styles.studioFrame}
          src="/tools/4track/index.html"
          title="4TRACK CASSETTE SAMPLER"
          allow="microphone"
          sandbox="allow-scripts allow-same-origin allow-downloads"
        />
      </section>

      <section id="guide" className={styles.guide} aria-labelledby="guide-title">
        <div className={styles.guideHeading}>
          <p>QUICK START</p>
          <h2 id="guide-title">音を置いて、<br />4本のテープへ。</h2>
        </div>
        <ol>
          <li><span>01</span><div><strong>音源を読み込む</strong><p>WAVまたはMP3をドロップします。音源は外部へ送信されません。</p></div></li>
          <li><span>02</span><div><strong>範囲を選んで配置</strong><p>波形から使う部分を選び、4つのトラックへ追加します。</p></div></li>
          <li><span>03</span><div><strong>音を整える</strong><p>音量、PAN、EQ、テンポ、MASTERとLO-FIの質感を調整します。</p></div></li>
          <li><span>04</span><div><strong>WAVで書き出す</strong><p>完成したミックスを端末へ保存します。ページを閉じる前に書き出してください。</p></div></li>
        </ol>
      </section>

      <section className={styles.featureSection} aria-labelledby="features-title">
        <p className={styles.featureKicker}>REFERENCE / 11 FUNCTIONS</p>
        <h3 id="features-title">細部まで、テープをまとって。</h3>
        <div className={styles.featureGrid}>
          {features.map((f) => (
            <div className={styles.featureItem} key={f.label}>
              <i className={styles.featureDot} style={{ background: f.color }} aria-hidden="true" />
              <div>
                <strong>{f.label}</strong>
                <p>{f.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <aside className={styles.notes} aria-label="利用上の注意">
        <div><span>LOCAL</span><p>音源とマイク録音はブラウザ内で処理され、Maruti Labのサーバーへ送信されません。</p></div>
        <div><span>MIC</span><p>録音機能はブラウザのマイク許可が必要です。許可はいつでも端末側で取り消せます。</p></div>
        <div><span>SAVE</span><p>作業内容はブラウザに自動保存され、次に開いたときに復元されます。別端末・別ブラウザには引き継がれないため、完成したら必ずWAVで書き出してください。</p></div>
        <div><span>FORMAT</span><p>書き出しはWAVで、16bitか24bitを書き出しボタンの横で選べます(最初は16bit)。サンプリングレートは端末のオーディオ設定に準じます(多くの場合44.1kHzか48kHz)。カセットは見た目のモチーフで、LO-FIエフェクトをONにしない限り音質は変わりません。</p></div>
      </aside>

      <section className={styles.guide} aria-labelledby="faq-title">
        <div className={styles.guideHeading}>
          <p>FAQ</p>
          <h2 id="faq-title">よくある質問</h2>
        </div>
        <ol>
          <li><span>Q1</span><div><strong>なぜ作ったのですか</strong><p>「小節数ってなに？」というくらい音楽が分からなくても使える、簡単なDAW（音楽を作るソフト）があったら面白いと思って作りました。タイムラインの目盛りは小節ではなく秒で、音は好きな位置へドラッグして置くだけです。BPMやメトロノームは、使いたい人だけが使えば足ります。</p></div></li>
          <li><span>Q2</span><div><strong>MP3で書き出せますか</strong><p>書き出せるのはWAVだけです。MP3は読み込みにだけ使えます。MP3が必要なときは、書き出したWAVを変換ツールで変換してください。</p></div></li>
          <li><span>Q3</span><div><strong>長さやクリップの数に上限はありますか</strong><p>決まった上限はありません。ただ、長い音源や録音を重ねるほど端末のメモリを使い、自動保存もブラウザの保存領域に入ります。動きが重くなってきたら、いったんWAVで書き出してから新しく始めてください。</p></div></li>
          <li><span>Q4</span><div><strong>フェードはどこで付けますか</strong><p>クリップを選ぶと、タイムラインの下に音量とFadeIn・FadeOutの欄が出ます。FadeInに0.5と入れれば、そのクリップは頭の0.5秒で音が大きくなっていきます。</p></div></li>
          <li><span>Q5</span><div><strong>EQのCHEAPはどんな音ですか</strong><p>低音と高音を6dBずつ削り、中音を3dB持ち上げた音です。古いラジカセや小さなスピーカーから鳴っているような、細くて真ん中に寄った音になります。</p></div></li>
          <li><span>Q6</span><div><strong>ほかのトラックを聞きながら録音できますか</strong><p>できます。スピーカーで鳴らすとマイクがその音も拾うので、ヘッドホンで聞きながら録ってください。録った音は、RECを押した位置ではなく再生を始めた位置に置かれます。再生の途中でRECを押したときは、録ったあとにクリップをドラッグして位置を合わせてください。</p></div></li>
        </ol>
      </section>

      <PrAds kind="rakuten" />
      <SiteFooter className={styles.footer} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    </main>
  );
}
