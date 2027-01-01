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

      <h3>放すタイミングと球の速さ</h3>
      <p>
        指を前へ速く振るほど、球も速くなります。ファウルラインが強く光っているあいだに放すと<strong>「ぴったり」</strong>で、振った速さのまま転がります。早くても遅くても、外れた分だけ球は遅くなります。難しさを上げると、「ぴったり」の幅は狭く、遅くなる量は大きくなります。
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
            <th style={{ whiteSpace: "nowrap" }}>ハウス</th>
            <td>真ん中が濃く、外は薄い。外へ外れても戻ってくるので、いちばん投げやすい</td>
          </tr>
          <tr>
            <th style={{ whiteSpace: "nowrap" }}>ショート</th>
            <td>油が短く、同じ線でも大きく曲がる</td>
          </tr>
          <tr>
            <th style={{ whiteSpace: "nowrap" }}>ロング</th>
            <td>油が長く、奥まで滑って曲がりが小さい</td>
          </tr>
          <tr>
            <th style={{ whiteSpace: "nowrap" }}>フラット</th>
            <td>内も外も同じ濃さ。外れたら戻ってこない</td>
          </tr>
        </tbody>
      </table>
      <p>
        オイルは、球が通るたびに少しずつ減ります。さっきまでストライクだった線が急に曲がりすぎるようになったら、立つ場所を少しずらしてください。難しさを「やさしい」にすると、オイルは減りません。
      </p>

      <h3>球の種類と重さ</h3>
      <p>
        画面の下の球をタップすると、種類、重さ、パワー、色を選べます。<strong>迷ったらハイブリッド</strong>。早めに曲がりはじめるソリッド、奥で鋭く曲がるパール、動きの読みやすいウレタン、油の多いレーンでも曲がるヘビーロールがあります。ほかに、メダルを36個集めた人とプロモードに合格した人がもらえる球が4つあります。
      </p>

      <h3>投げる人と服</h3>
      <p>
        「設定」の<strong>「投げる人」</strong>で、男性か女性か、右投げか左投げか、服を選べます。服はボウリングシャツとユニフォームの2種類で、色は5色ずつです。どれを選んでも、球の転がり方は変わりません。
      </p>

      <h3>遊べるモード</h3>
      <p>
        ボウリング検定は、10級の70点からマスターの225点まで、段ごとの合格点に挑みます。段ごとにメダルが3個あり、合格で1個、2つの課題で1個ずつもらえます。集めると、選べる球の色が増えます。大会は、一回戦の久我から決勝の鷹野まで、投げ方の違う4人との勝ち抜きです。どちらも、途中でやめても続きから投げられます。チャレンジでは、離れて残ったピンをねらうスプリット、レーンの上の壁をよけてピンを倒す壁、両方を合わせたスプリット＋壁が10問ずつあります。どれも3投までで、1投目で取れば星が3つ付きます。壁の問題は、1つ取ると次が開きます。100ピンは、広いレーンに並んだ100本を倒す1ゲームで、満点は3000点です。
      </p>

      <h3>プロモード</h3>
      <p>
        ボウリング検定のメダルを36個すべて集めると、<strong>「プロモード」</strong>が開きます。1級、三段、五段、マスターの4段を、狙いの目印とヒントなしでもう一度登り、最後にパーフェクトの300点に挑みます。難しさは全員「ふつう」です。開いた時に「モダンウレタン」、1つ合格すると「フリップ」、3つで「グリット」、300点で「クリスタル」の球がもらえます。
      </p>

      <h3>相手を探して対戦する</h3>
      <p>
        はじめの画面の「オンライン対戦」で<strong>「相手を探す」</strong>を押すと、同じように待っている人の中から、アベレージの近い人と1対1で対戦できます。待っている間は練習を投げられます。難しさは2人とも「ふつう」です。投げる時間は1投60秒で、残り20秒から秒読みが出ます。
      </p>
      <p>
        勝った数でランクが上がり、球の柄がもらえます。柄を変えても、転がり方は変わりません。負けてもランクは下がりません。ダイヤの先もあります。同じ相手からの勝ち星は、1日5つまでです。「ランキングを見る」を押すと、今日、今週、通算の勝利数ランキングが開き、自分の順位も出ます。ランキングには、対戦で使っている名前が出ます。途中でやめると、負けが1つ付きます。相手が途中で抜けた時は、コンピューターを相手に最後まで投げられます。
      </p>
      <table>
        <tbody>
          <tr>
            <th>1勝</th>
            <td>ブロンズ</td>
          </tr>
          <tr>
            <th>5勝</th>
            <td>シルバー</td>
          </tr>
          <tr>
            <th>10勝</th>
            <td>スイカ</td>
          </tr>
          <tr>
            <th>15勝</th>
            <td>ゴールド</td>
          </tr>
          <tr>
            <th>25勝</th>
            <td>地球</td>
          </tr>
          <tr>
            <th>40勝</th>
            <td>プラチナ</td>
          </tr>
          <tr>
            <th>70勝</th>
            <td>8番ボール</td>
          </tr>
          <tr>
            <th>100勝</th>
            <td>ダイヤ</td>
          </tr>
        </tbody>
      </table>

      <h3>友だちと対戦する</h3>
      <p>
        「オンライン対戦」で<strong>「友だちを招待する」</strong>を押すと、招待のリンクができます。相手がリンクを開いて名前を入れると始まります。1フレームずつ交互に投げて、10フレームの点を比べます。相手の投げた球は、自分の画面でも同じ線を通り、同じようにピンが倒れます。
      </p>
      <p>
        難しさは招待する人が決めます。「やさしい」「ふつう」「プロ」なら2人とも同じ条件になり、「各自」ならそれぞれの設定で投げます。相手の難しさは、名前の横に出ます。レーンは2人で同じ1本を使い、オイルは「やさしい」のほかでは2人ぶん減っていきます。場内の光は、通常とナイトから、自分の画面のぶんを選べます。途中で通信が切れたときは、開き直せば続きから投げられます。
      </p>

      <h3>ナイトモード</h3>
      <p>
        はじめの画面で「通常」と<strong>「ナイト」</strong>を切り替えられます。ナイトでは場内の灯りが落ちて球とピンが光り、店内に音楽が流れます。曲は6曲あり、曲ごとに照明が変わります。選ぶ時は、投げる前に画面の下の<strong>音符のボタン</strong>を押してください。曲の音量と光の強さも、そこで変えられます。ストライクが続くと、文字と歓声が派手になっていきます。球の転がり方とピンの倒れ方は通常と同じなので、いつもの線で投げられます。
      </p>

      <h3>投げた一投の送り方</h3>
      <p>
        投げ終わったあとの<strong>「シェア」</strong>を押すと、ピンが弾けた瞬間の画像と、その一投のリンクができます。リンクを開いた相手の画面では、同じ球が同じ線を通って、同じようにピンが倒れます。相手はアプリも登録もいりません。見終わったら、そのまま相手も投げられます。
      </p>

      <h3>記録を残しておく</h3>
      <p>
        段位、メダル、もらった球、対戦の勝ち数は、お使いの端末の中にあります。はじめの画面の「設定」の<strong>「記録を保存」</strong>でファイルにしておくと、機種を変えた時やアプリに移る時に「前の記録を読み込む」で戻せます。
      </p>

      <h3>実況・配信・動画</h3>
      <p>
        実況、配信、動画やスクリーンショットの投稿は<strong>自由</strong>にどうぞ。収益化もOKで、連絡はいりません。ナイトの曲は、このゲームのために作ったオリジナル曲なので、そのまま流せます。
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

      <h3>Timing and ball speed</h3>
      <p>
        The faster you flick your finger forward, the faster the ball. Let go while the foul line is glowing brightly for a <strong>Perfect</strong> release, and the ball keeps all of that speed. Early or late, it slows down by how far off you were. Harder settings make the Perfect window shorter and the loss bigger.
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
        Tap the ball at the bottom of the screen to choose its type, weight, power and color. <strong>Not sure? Take the Hybrid</strong>. Solid starts to hook early, Pearl turns sharply at the end, Urethane is easy to read, and Heavy Roll hooks even on heavy oil. Four more balls are prizes, for collecting all 36 medals and for passing ranks in Pro Mode.
      </p>

      <h3>Bowler and outfit</h3>
      <p>
        Under Settings, <strong>Bowler</strong> lets you pick a man or a woman, right- or left-handed, and an outfit. There are bowling shirts and uniforms, in five colors each. None of them changes how the ball rolls.
      </p>

      <h3>Modes</h3>
      <p>
        The Rank Test has a score to pass for each rank, from 70 at Kyu 10 to 225 at Master. Each rank has three medals, one for passing and one for each of its two goals, and collecting them unlocks new ball colors. Tournament is a knockout against four bowlers with different styles, from Kuga in round 1 to Takano in the final. You can leave either one and pick it up later. Challenge has three sets of 10: splits, walls to steer the ball around, and splits behind walls. You get three balls for each, with three stars for clearing it on the first. In the wall sets, clearing one opens the next. 100 Pins is one game against 100 pins on a wide lane, where a perfect score is 3000.
      </p>

      <h3>Pro Mode</h3>
      <p>
        Collect all 36 medals in the Rank Test to open <strong>Pro Mode</strong>. You climb four of the ranks again without the aiming guide or hints, and then try for a perfect 300. Everyone plays it on Normal. You get the Modern Urethane ball when it opens, Flip for passing one rank, Grit for three, and Crystal for the 300.
      </p>

      <h3>Finding an opponent</h3>
      <p>
        Choose Online match on the title screen and press <strong>Find an opponent</strong> to play one on one with someone else who is waiting, matched by average. You can throw practice balls while you wait. Both of you play on Normal. You have 60 seconds for each ball, with a countdown over the last 20.
      </p>
      <p>
        Wins raise your rank and earn ball designs. A design changes only the look, not the roll. Losing never lowers your rank, and there is more past Diamond. Up to five wins a day count against the same opponent. Tap Ranking to see the win ranking for today, this week and all time, with your own place in it. It shows the name you play under. Leaving a match counts as a loss. If your opponent leaves, you can play the rest against the computer.
      </p>
      <table>
        <tbody>
          <tr>
            <th>1 win</th>
            <td>Bronze</td>
          </tr>
          <tr>
            <th>5 wins</th>
            <td>Silver</td>
          </tr>
          <tr>
            <th>10 wins</th>
            <td>Watermelon</td>
          </tr>
          <tr>
            <th>15 wins</th>
            <td>Gold</td>
          </tr>
          <tr>
            <th>25 wins</th>
            <td>Earth</td>
          </tr>
          <tr>
            <th>40 wins</th>
            <td>Platinum</td>
          </tr>
          <tr>
            <th>70 wins</th>
            <td>8 Ball</td>
          </tr>
          <tr>
            <th>100 wins</th>
            <td>Diamond</td>
          </tr>
        </tbody>
      </table>

      <h3>Playing a friend online</h3>
      <p>
        Under Online match, press <strong>Invite a friend</strong> to make a link. The match starts when your friend opens it and enters a name. You take turns, a frame each, and compare scores after 10 frames. Your friend&apos;s ball takes the same line on your screen, and the pins fall the same way.
      </p>
      <p>
        Whoever sends the invitation sets the difficulty. Easy, Normal and Pro put both of you on the same terms, and Each lets you keep your own setting. Your friend&apos;s difficulty is shown next to their name. You both bowl on the same lane, and except on Easy the oil wears from both players&apos; balls. Day or Night is up to you, on your own screen. If the connection drops, open the page again and carry on from there.
      </p>

      <h3>Night mode</h3>
      <p>
        Switch between Day and <strong>Night</strong> on the title screen. At night the lights go down, the ball and pins glow, and music plays in the hall. There are six songs, each with its own lighting. To pick one, press the <strong>note button</strong> at the bottom of the screen before you throw. The music volume and the strength of the light show are set there too. The lettering and the cheers get bigger as you string strikes together. The ball and the pins behave the same as by day, so your usual line still works.
      </p>

      <h3>Sending a throw</h3>
      <p>
        Press <strong>Share</strong> after a throw to make a picture of the moment the pins scatter and a link to that throw. Whoever opens the link sees the same ball take the same line and the pins fall the same way. They need no app and no account, and can bowl right after watching.
      </p>

      <h3>Keeping your records</h3>
      <p>
        Your ranks, medals, balls and online wins are stored on your device. Under Settings on the title screen, <strong>Save records</strong> puts them in a file, and Load earlier records brings them back when you change phones or move to the app.
      </p>

      <h3>Streams and videos</h3>
      <p>
        You are free to stream BOWLING and to post videos and screenshots of it. Monetizing them is fine, and there is no need to ask. The night songs are originals made for this game, so you can leave them playing.
      </p>
    </BitGuide>
  );
}
