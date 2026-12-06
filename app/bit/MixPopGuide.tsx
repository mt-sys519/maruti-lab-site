import { BitGuide } from "./BitGuide";
import { CROWD, DRINKS, FLAVOUR, PAIR, TRIO } from "./mixPopNames";

// MIX POP's longer read: how a glass gets its name, and every name there is. The
// tables are drawn from the same lists the game names a glass with, so they can't
// drift from what the game says.
const label = (id: string) => DRINKS.find((d) => d.id === id)?.label ?? id;
const combo = (key: string) => key.split("-").map(label).join(" ＋ ");
const byName = (table: Record<string, string>) => Object.entries(table).sort(([a], [b]) => a.localeCompare(b));

export function MixPopGuide() {
  return (
    <BitGuide title="名前の決まり方と、ぜんぶの名前">
      <h3>名前は、くじではなく量で決まる</h3>
      <p>
        できた一杯の名前は、グラスに入っている量から決まります。くじ引きではないので、<strong>同じ配分なら何度作っても同じ名前</strong>になります。決まり方は次のとおりです。
      </p>
      <ul>
        <li>1種類だけなら、そのままの名前です。コーラはコーラ、オレンジはオレンジジュース。</li>
        <li>2番目に多い味が全体の15%に届かないときは、一番多い味の「ブレンド」（{FLAVOUR.cola}・ブレンドなど）。</li>
        <li>3番目に多い味も15%以上あれば、上の3つの組み合わせの名前（20通り）。</li>
        <li>そうでなければ、上の2つの組み合わせの名前（15通り）。</li>
        <li>5種類か6種類を全部入れたときだけは、組み合わせではなく専用の名前になります。</li>
      </ul>
      <p>
        1タップは30ml、グラスは300mlまでです。満杯のグラスなら、1タップ（30ml）だけ入れた味は10%なので隠し味の扱い、2タップ（60ml）入れると20%で名前に数えられます。<strong>狙った名前を出したいときは、2タップを目安に</strong>すると外しません。氷は6個まで入れられますが、名前には関係しません。
      </p>

      <h3>2種類の名前（15通り）</h3>
      <table>
        <tbody>
          {byName(PAIR).map(([key, name]) => (
            <tr key={key}>
              <th>{name}</th>
              <td>{combo(key)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>3種類の名前（20通り）</h3>
      <table>
        <tbody>
          {byName(TRIO).map(([key, name]) => (
            <tr key={key}>
              <th>{name}</th>
              <td>{combo(key)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>5種類、6種類を全部入れたとき</h3>
      <p>
        ここまで混ぜると、もうレシピではありません。誰も狙っていない一杯なので、名前もそういうものにしてあります。どれになるかは配分で決まります。
      </p>
      <table>
        <tbody>
          <tr>
            <th>5種類</th>
            <td>{CROWD[5].join("、")}</td>
          </tr>
          <tr>
            <th>6種類</th>
            <td>{CROWD[6].join("、")}</td>
          </tr>
        </tbody>
      </table>
      <p className="bitGuideNote">4種類入れたときは、量の多い上の3つ（または2つ）で名前が決まります。</p>

      <h3>1種類のときに名前をつけない理由</h3>
      <p>
        最初は、コーラだけを注いでも「コーラ・スパーク」のような専用の名前が出るようにしていました。でも、コーラを注いで出てきたのはコーラです。何も作っていないのに、何かを作ったような名前がつくのはおかしいので、1種類のときはその飲み物の名前をそのまま出すことにしました。名前がつくのは、2種類以上を混ぜたときだけです。
      </p>
      <p>
        注ぐ音、氷の音、飲む音は、合成ではなく実際の録音を使っています。炭酸の入った味（コーラ、メロンソーダ、レモンソーダ）を多く入れるほど、グラスの中の泡も増えます。
      </p>
    </BitGuide>
  );
}
