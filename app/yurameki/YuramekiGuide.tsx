/**
 * What YURAMEKI is, in plain words, underneath the studio.
 *
 * The studio is the whole of /yurameki, and a workspace is all it is: its own
 * copy is a tagline and the labels on its controls. Someone arriving from a
 * search has never heard the name and reads none of that as an answer to
 * "what is this thing", so the answer is written out here, below the work
 * rather than in front of it.
 */
export default function YuramekiGuide() {
  return (
    <section className="guide" aria-labelledby="guide-title">
      <div className="guideHead">
        <p className="eyebrow">ABOUT YURAMEKI</p>
        <h2 id="guide-title">YURAMEKIについて</h2>
        <p>
          イラストや写真に奥行きの動きをつけ、髪や水面など好きな所だけを動かして、GIF・APNG・
          アニメーションWebP・MP4として書き出せる、無料のブラウザツールです。会員登録は要りません。
        </p>
      </div>
      <div className="guideBody">
        <ol className="guideSteps">
          <li>
            <b>一</b>
            <span>画像を置く</span>
            <small>手元のイラストや写真を選ぶか、そのまま画面へドロップします。絵の奥行きを読み取って、ひとりでに動き始めます。</small>
          </li>
          <li>
            <b>二</b>
            <span>動きを重ねる</span>
            <small>画面の下に並ぶ絵を押すと、その動きが重なります。髪や衣は指でぐるっとなぞり、灯りや波紋は置きたいところを押します。雪は、押すだけで降り出します。</small>
          </li>
          <li>
            <b>三</b>
            <span>保存する、共有する</span>
            <small>右上の「保存」を押して、形式と大きさを選びます。はじめはMP4の720です。</small>
          </li>
        </ol>
        <dl className="guideFacts">
          <div>
            <dt>動きの種類</dt>
            <dd>奥行き・呼吸・手鏡・たなびき・雪・灯り・波紋の7種類。いくつでも重ねられて、動きごと、場所ごとに強さや速さを変えられます。雪は絵の奥と手前に降り、手鏡は、なぞった道を日ざしが行き来します。</dd>
          </div>
          <div>
            <dt>奥行き</dt>
            <dd>左右、上下、ぐるっと、寄って引く、の4つの動き方があります。動かさない中心や、どこまで寄るか、止まる間、ぼけまで選べます。絵を指でなぞると、のぞき込めます。</dd>
          </div>
          <div>
            <dt>書き出せる形式</dt>
            <dd>GIF、APNG、アニメーションWebP、MP4。SNSへ上げるならMP4が扱いやすい形式です。</dd>
          </div>
          <div>
            <dt>形と大きさ</dt>
            <dd>もとの形・1:1・4:5・9:16・16:9から選び、絵を動かしたり拡大したりして、見せたい所を枠に合わせます。大きさは512・720・1080で、プレビューを引き伸ばさず、元画像から作り直します。</dd>
          </div>
          <div>
            <dt>スマートフォン</dt>
            <dd>使えます。絵はいつも画面の上に出たままなので、見ながら動きを重ねて整えられます。</dd>
          </div>
          <div>
            <dt>画像の扱い</dt>
            <dd>読み込み・加工・書き出しはすべてブラウザの中で行われ、画像が外部へ送信されることはありません。</dd>
          </div>
        </dl>
        <p className="guideMore">
          <a href="/yurameki/about">YURAMEKIについて詳しく</a>
          <a href="/yurameki/faq">よくある質問</a>
          <a href="/yurameki/gallery">動きのサンプル</a>
        </p>
      </div>
    </section>
  );
}
