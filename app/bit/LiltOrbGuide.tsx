import { BitGuide } from "./BitGuide";

// LILT ORB's longer read: how the two faces differ to the touch. The particle count and
// the fallback full screen follow LiltOrbGame.tsx; the tap tempo is described above it
// on the page already.
export function LiltOrbGuide() {
  return (
    <BitGuide title="2つの面の手触り">
      <h3>2つの面は、見た目も手触りもまったく違う</h3>
      <p>
        LILT ORBの球体は、1,240個の粒でできています。画面をなぞると粒が指先に集まり、指を離すとふわっと散らばります。NATURALの面では、淡い水色の球体の中に、くすんだ青い粒がまばらに浮かんでいます。なぞったところに粒が寄り、離すとゆっくりほどけていく、静かな手触りです。CYBERの面に切り替えると、背景は黒くなり、粒は白と水色に光ります。なぞった跡に光の粒が尾を引くので、同じ動きでもずっと派手に見えます。
      </p>
      <p>
        使い分けは気分しだいです。落ち着きたいときや、何もせずに置いておきたいときはNATURAL、頭をすっきりさせたいときや、手を動かしていたいときはCYBERが合います。点数も勝ち負けもないので、仕事の合間や考えごとの途中に、少しだけ触って戻るような遊び方ができます。
      </p>

      <h3>全画面にして、指で遊ぶ</h3>
      <p>
        全画面のボタンで、球体を画面いっぱいに大きくできます。iPhoneのように、ブラウザの全画面に対応していない端末でも、ページの中で画面いっぱいに広げて表示します。大きくすると粒の集まり方や散らばり方がよく見え、CYBERのタップテンポ（4回続けてタップすると、その間隔でキックのループが始まります）もタップしやすくなります。
      </p>
    </BitGuide>
  );
}
