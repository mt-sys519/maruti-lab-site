/* eslint-disable @next/next/no-html-link-for-pages -- vinext requires a document navigation for local routes */
import { BitGuide } from "./BitGuide";

// PAKU's longer read: where to drop the food, what was left out, and where the tank
// came from. The fish themselves are on the page already (BitNotes); this does not
// repeat them. Food per tap follows feedData in public/scripts/paku/aquarium.js.
export function PakuGuide() {
  return (
    <BitGuide title="餌の落とし方と、この水槽のなりたち">
      <h3>餌を落とす場所で、来る魚が変わる</h3>
      <p>
        1回タップすると、餌が3粒ずつ落ちます。水槽に浮かんでいられる餌は40粒ほどまでで、それ以上はタップしても増えません。3種類の魚は泳ぐ高さが決まっているので、どこに落とすかで寄ってくる魚が変わります。水面の近くに落とせばランプアイが、真ん中あたりならネオンテトラの群れが突っ込んできます。食べ残された餌はそのまま底まで沈んでいき、それを片づけるのがコリドラスです。餌が沈みきってから少し待つと、ヒゲで砂を探りながら見つけに来る様子を見られます。指を動かしている時間より、魚が来るのを待って眺めている時間のほうが長いゲームです。
      </p>

      <h3>水の管理は、あえて入れていない</h3>
      <p>
        本物の水槽では、水質や温度の管理、バクテリアを育てることが欠かせず、合わないと魚が死んでしまいます。PAKUではそうした部分をあえて省き、餌をあげたときの魚の動きを楽しむことだけを残しました。熱帯魚を飼ったことのない人にも、その楽しさを感じてもらうためです。PAKUで魚を眺めるのが楽しくなったら、本物の水槽への入口にしてもらえたらうれしいです。始めるときのコツは、魚を先に買わず、水を作るところから始めることです。
      </p>

      <h3>もとは別の水槽ゲームだった</h3>
      <p>
        PAKUの中身は、CyberAquariumという別の企画のコードです。CyberAquariumは魚とエビを10種類、水草を12種類用意して、種類ごとに入れる・入れないを切り替えたり、匹数を上限まで決めたりできるものでしたが、水草の表現に納得できず、サイバーな感じもあと一歩だったため、公開しませんでした。PAKUでは操作を餌やりだけに削り、魚の動きはそのまま残しています。作った理由は、LabNoteの「<a href="/blog/paku">タップで餌をやるだけの熱帯魚の水槽ゲームを作った理由</a>」に書いています。
      </p>
    </BitGuide>
  );
}
