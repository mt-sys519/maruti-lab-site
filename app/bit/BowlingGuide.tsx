"use client";

import { BitGuide } from "./BitGuide";
import { useBowlingLang } from "./bowling/BowlingLang";

// BOWLING's longer read: what decides the ball, how to take a strike and a spare, what the
// oil and the balls change, the opponents, and what a shared throw is - each as this game
// does it (prototypes/bowling/page: stroke.js, lane.js, solo.js, tour.js, share.js, net.js).
export function BowlingGuide() {
  return useBowlingLang().lang === "en" ? <GuideEn /> : <GuideJa />;
}

function GuideJa() {
  return (
    <BitGuide title="ストライクの取り方とレーンの読み方">
      <h3>ストライクのねらい目</h3>
      <p>
        先頭の1番ピンに正面から当てると、両端のピンが残りやすくなります。ねらうのは<strong>1番ピンと、そのすぐ横のピンのあいだ</strong>です。まっすぐ投げるより、外へふくらませてから斜めに入れるほうが、球が奥のピンまで押し込んでくれます。まずは同じ場所から同じ形の線をなぞって、いつも同じ所に当てられるように練習してください。
      </p>
      <p>
        投げたあとは、なぞった線と球の通った道がレーンに残ります。右へ外れたら、次は放す位置か線の向きを少し左へ。一度に両方は変えず、1つずつ試してください。
      </p>

      <h3>左投げ</h3>
      <p>
        はじめの画面の「設定」で、<strong>「右投げ」と「左投げ」</strong>を選べます。左投げでは、投げる人も手本の線も左右が反対になります。球の曲がり方とピンの倒れ方は、右投げと同じです。
      </p>

      <h3>スペアの取り方</h3>
      <p>
        2投目は、画面の下の<strong>「スペア用」</strong>に替えられます。ほとんど曲がらない球なので、残ったピンへまっすぐ投げるだけです。残りが2本以上のときは、手前のピンの、倒したいピンとは反対側に当てると、はじかれたピンが隣を倒してくれます。
      </p>

      <h3>オイルの種類と曲がり方</h3>
      <table>
        <tbody>
          <tr>
            <th>ハウス</th>
            <td>真ん中が濃く、外は薄い。外へ外れても戻ってくるので、いちばん投げやすい</td>
          </tr>
          <tr>
            <th>ショート</th>
            <td>油が短く、同じ線でも大きく曲がる</td>
          </tr>
          <tr>
            <th>ロング</th>
            <td>油が長く、奥まで滑って曲がりが小さい</td>
          </tr>
          <tr>
            <th>フラット</th>
            <td>内も外も同じ濃さ。外れたら戻ってこない</td>
          </tr>
        </tbody>
      </table>
      <p>
        オイルは、球が通るたびに少しずつ減ります。さっきまでストライクだった線が急に曲がりすぎるようになったら、立つ場所を少しずらしてください。難しさを「やさしい」にすると、オイルは減りません。
      </p>

      <h3>球の種類と重さ</h3>
      <p>
        画面の下の球をタップすると、種類、重さ、パワー、色を選べます。<strong>迷ったらハイブリッド</strong>。早めに曲がりはじめるソリッド、奥で鋭く曲がるパール、動きの読みやすいウレタン、油の多いレーンでも曲がるヘビーロールがあります。
      </p>

      <h3>遊べるモード</h3>
      <p>
        シングルは、10級の70点からマスターの225点まで、段ごとの合格点に挑みます。合格のほかに課題が2つずつあり、集めると新しい球の色が増えます。大会は、一回戦の久我から決勝の鷹野まで、投げ方の違う4人との勝ち抜きです。どちらも、途中でやめても続きから投げられます。チャレンジでは、離れて残ったピンをねらうスプリットが10問、3投まで。1投目で取れば星が3つ付きます。100ピンは、広いレーンに並んだ100本を倒す1ゲームで、満点は3000点です。
      </p>

      <h3>オンライン対戦のはじめ方</h3>
      <p>
        はじめの画面の「オンライン対戦」で<strong>「友だちを招待する」</strong>を押すと、招待のリンクができます。相手がリンクを開いて名前を入れると始まります。1フレームずつ交互に投げて、10フレームの点を比べます。相手の投げた球は、自分の画面でも同じ線を通り、同じようにピンが倒れます。
      </p>
      <p>
        レーンは2人で同じ1本を使います。難しさを「やさしい」にしていても、対戦ではオイルが減ります。途中で通信が切れたときは、開き直せば続きから投げられます。
      </p>

      <h3>ナイトモード</h3>
      <p>
        はじめの画面で「通常」と<strong>「ナイト」</strong>を切り替えられます。ナイトでは場内の灯りが落ちて球とピンが光り、店内に音楽が流れます。ストライクが続くと、文字と歓声が派手になっていきます。球の転がり方とピンの倒れ方は通常と同じなので、いつもの線で投げられます。
      </p>

      <h3>投げた一投の送り方</h3>
      <p>
        投げ終わったあとの<strong>「シェア」</strong>を押すと、ピンが弾けた瞬間の画像と、その一投のリンクができます。リンクを開いた相手の画面では、同じ球が同じ線を通って、同じようにピンが倒れます。相手はアプリも登録もいりません。見終わったら、そのまま相手も投げられます。
      </p>
    </BitGuide>
  );
}

function GuideEn() {
  return (
    <BitGuide title="How to strike, and how to read the lane">
      <h3>Where to aim for a strike</h3>
      <p>
        Hit the head pin square on and the pins at both ends tend to stay up. Aim for <strong>the gap between the head pin and the one next to it</strong>. Swing the ball out and bring it in at an angle, and it drives through to the back pins better than a straight one. Start by drawing the same line from the same spot until you hit the same place every time.
      </p>
      <p>
        After a throw, the line you drew and the path of the ball stay on the lane. If you missed to the right, move your release or your line a little to the left. Change one of the two at a time.
      </p>

      <h3>Left-handed</h3>
      <p>
        Under Settings on the title screen you can pick <strong>Right-handed or Left-handed</strong>. Left-handed mirrors the bowler and the guide line. The hook and the way the pins fall are the same.
      </p>

      <h3>Picking up spares</h3>
      <p>
        For the second ball you can switch to the <strong>Spare ball</strong> at the bottom of the screen. It hardly hooks, so you can throw straight at what is left. With two or more pins standing, hit the front one on the side away from the pin you want, and it knocks its neighbor down.
      </p>

      <h3>Oil patterns</h3>
      <table>
        <tbody>
          <tr>
            <th>House</th>
            <td>Heavy in the middle, light outside. A ball sent too wide comes back, so it is the easiest to bowl on</td>
          </tr>
          <tr>
            <th>Short</th>
            <td>A short coat of oil. The same line hooks more</td>
          </tr>
          <tr>
            <th>Long</th>
            <td>A long coat of oil. The ball skids deep and hooks less</td>
          </tr>
          <tr>
            <th>Flat</th>
            <td>The same oil all the way across. A miss does not come back</td>
          </tr>
        </tbody>
      </table>
      <p>
        The oil wears a little with every ball. When a line that was striking suddenly hooks too much, move where you stand a little. On Easy, the oil never wears.
      </p>

      <h3>Balls and weights</h3>
      <p>
        Tap the ball at the bottom of the screen to choose its type, weight, power and color. <strong>Not sure? Take the Hybrid</strong>. Solid starts to hook early, Pearl turns sharply at the end, Urethane is easy to read, and Heavy Roll hooks even on heavy oil.
      </p>

      <h3>Modes</h3>
      <p>
        Single has a score to pass for each rank, from 70 at Kyu 10 to 225 at Master. Each rank also has two goals, and the medals you collect unlock new ball colors. Tournament is a knockout against four bowlers with different styles, from Kuga in round 1 to Takano in the final. You can leave either one and pick it up later. Challenge has 10 splits to clear within three balls, with three stars for doing it on the first. 100 Pins is one game against 100 pins on a wide lane, where a perfect score is 3000.
      </p>

      <h3>Playing a friend online</h3>
      <p>
        Choose Online match on the title screen and press <strong>Invite a friend</strong> to make a link. The match starts when your friend opens it and enters a name. You take turns, a frame each, and compare scores after 10 frames. Your friend&apos;s ball takes the same line on your screen, and the pins fall the same way.
      </p>
      <p>
        You both bowl on the same lane. The oil wears in a match even if you play on Easy. If the connection drops, open the page again and carry on from there.
      </p>

      <h3>Night mode</h3>
      <p>
        Switch between Day and <strong>Night</strong> on the title screen. At night the lights go down, the ball and pins glow, and music plays in the hall. The lettering and the cheers get bigger as you string strikes together. The ball and the pins behave the same as by day, so your usual line still works.
      </p>

      <h3>Sending a throw</h3>
      <p>
        Press <strong>Share</strong> after a throw to make a picture of the moment the pins scatter and a link to that throw. Whoever opens the link sees the same ball take the same line and the pins fall the same way. They need no app and no account, and can bowl right after watching.
      </p>
    </BitGuide>
  );
}
