/* eslint-disable @next/next/no-html-link-for-pages -- vinext requires a document navigation for local routes */
import { BitGuide } from "./BitGuide";

// HYPER PROP's longer read: the take-off, the nine stages, the fingers, and the console
// it runs in. Facts follow hyperPropSim.js (STAGES), hyperPropEngine.js (KEYS, records)
// and the LabNotes hyper-prop-making and mb-01-retro.
export function HyperPropGuide() {
  return (
    <BitGuide title="離陸のコツと、9つのステージ">
      <h3>離陸がいちばんの山場</h3>
      <p>
        HYPER PROPは、高台で機体を抱えて走り、赤い杭のところで飛び乗って、ペダルを漕いで空へ出るゲームです。いちばん難しいのは、乗り込んでから機体が浮き上がるまでです。ここで漕ぐ手がゆるむと、機体はそのまま湖へ落ちてしまいます。
      </p>
      <p>
        離陸の難しさは、操縦のくせがちがう自動の操縦役を何通りも作り、何度も飛ばしながら決めました。きれいに左右交互に押せていれば<strong>1秒に7回ほど</strong>、多少雑でも8回ほど押せていれば飛び立てます。逆に言えば、その速さを保てるかどうかが勝負で、手を止めた瞬間に落ちていきます。空に出てからは、▲▼で機首を上げ下げしながら、400m先のGOALを目指します。
      </p>

      <h3>湖からナイル、夜の街へ</h3>
      <p>
        ステージは全部で9つで、湖、ナイル川、夜の街の3つの景色を3面ずつ飛びます。1面のLAKESIDE HILLで飛び方を覚えたら、2面は鳥をよけて飛ぶBIRD CROSSING、3面のBALLOON LAKEでは湖の上の風船をプロペラで割っていきます。4面からはナイル川の上で、6面のGREAT SPHINXではスフィンクスの上を越えます。7面から9面は夜の街で、最後のSKYSCRAPERSを飛びきるとエンディングです。
      </p>
      <p>
        GOALまで届けばクリアで、いちばん速かったタイムが記録に残ります。途中で落ちても、そこまで飛べた距離が記録に残るので、届かなかったステージでも「前より遠くまで行けた」が分かります。
      </p>

      <h3>指の置き方</h3>
      <p>
        スマホでは、画面下の左右2つの赤いボタンを、人差し指と中指で交互に押します。最初の版では、iPhoneでだけペダルがときどき空振りしていました。片方の指で連打しているあいだ、押しっぱなしのもう片方の指まで「今、触られた」とiPhoneが知らせてきて、それを新しい連打と取り違えていたのが原因です。いまは指ごとに分けて数えているので、2本の指で交互に押せば、そのぶんきちんと進みます。
      </p>
      <p>
        パソコンでは、←と→（またはAとD）でペダルを漕ぎ、↑と↓（またはWとS）で機首を上げ下げします。EnterかSpaceでスタートです。連打は指や手首に負担がかかるので、疲れたらステージの合間に一度手を休めてください。
      </p>

      <h3>連打のゲーム機、MB-01 RETRO</h3>
      <p>
        HYPER PROPが入っているのは、MB-01 RETROという、ブラウザの中の携帯ゲーム機です。連打用の赤いボタン2つと、上下のボタンを付けた本体で、もともとはHYPER PROPのために作ったものです。昭和60年ごろ、ファミコンの連打ゲームに夢中になって、爪が黒く焦げるまで連打した思い出がもとになっています。この本体は、これから作るRETROシリーズで共通して使う予定です。
      </p>
      <p>
        主人公は、NEON BREAKやAOGANEにも出てくるAOIです。機体は、卵形のゴンドラに丸い尾翼、自転車の車輪と木のプロペラ。どこかで見たような機体ではなく、絵本に出てきそうな手作りの機体を目指しました。作った話は、LabNoteの「<a href="/blog/hyper-prop-making">ペダルを連打して空を飛ぶブラウザゲームHYPER PROPを作りました</a>」に書いています。
      </p>
    </BitGuide>
  );
}
