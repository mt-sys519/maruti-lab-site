/* eslint-disable @next/next/no-html-link-for-pages -- vinext requires a document navigation for local routes */
import { BitGuide } from "./BitGuide";

// AVENUE's longer read: the room, how the sound is put together, and how to leave it
// running. Facts follow RainChimeGame.tsx (the scene timer) and useRainChimeAudio.ts
// (the recordings, their timing, BACKGROUND and the tab-hidden pause).
export function AvenueGuide() {
  return (
    <BitGuide title="この部屋の過ごし方">
      <h3>1996年、11番街の部屋</h3>
      <p>
        画面に映るのは、1996年のニューヨーク、11番街にあるアパートの一室です。窓は開いていて、外は雨。窓辺の椅子にはヘッドホンを首にかけた女の人が座り、膝には黒猫がいます。机の上にはブラウン管のパソコンとデスクライト、窓の外には非常階段とウインドチャイム、雨に濡れたタングドラム、その向こうに夜のビル街が見えます。ゲームのように何かを操作して進めるものではなく、この部屋の時間をそのまま流しておくためのページです。
      </p>
      <p>
        しばらく眺めていると、部屋の様子が少しずつ変わります。20秒から40秒ほどおきに、女の人がこちらを振り向いたり、キーボードに向かったり、猫が窓辺に移ったりして、しばらくするとまた元の姿に戻ります。どれが来るかも、いつ来るかも毎回ばらばらです。
      </p>

      <h3>音の鳴り方は、毎回ちがう</h3>
      <p>
        雨の音、ウインドチャイム、タングドラムは、どれも本物の録音を使っています。雨の音は、ひとつの長い雨の録音をずっと流していて、開くたびに録音のちがう場所から始まります。タングドラムは、数秒から10秒ほどの間をあけて、1打から3打ずつ、音の高さを変えながら鳴ります。ウインドチャイムは、ときどき風が通ったときのように、2分から3分ほどおきに鳴ります。どの音がいつ重なるかが毎回ちがうので、決まったひとつの曲を繰り返し聴いている感じにはなりません。
      </p>

      <h3>作業中に流しておくとき</h3>
      <p>
        使うのは、SOUND、BACKGROUND、FULLSCREENの3つだけです。ふだんは別のタブに切り替えると、少しして音が止まります。BACKGROUNDをオンにしておくと、別のタブで作業しているあいだも鳴り続けます。スマホでは、画面が消えると止まることがあるので、長く流しておくならパソコンのほうが向いています。
      </p>
      <p>
        音量は、聞こえるか聞こえないかくらいまで下げておくのがおすすめです。作業に集中したいときはタブの裏で音だけ、手を止めて眺めたいときはFULLSCREENで部屋を画面いっぱいに、と使い分けられます。流しっぱなしにするコツは、LabNoteの「<a href="/blog/rain-ambient">作業用の雨音をブラウザで流しっぱなしにする</a>」にも書いています。
      </p>
    </BitGuide>
  );
}
