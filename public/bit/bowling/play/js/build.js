// 公開が切り替わる1分ほどのあいだは、新しいファイルと古いファイルが混ざって届くことがある。その時は、遊び始める前に読み直す
// 表と、それぞれのファイルに付ける印は、サイト用の写しを作る時に to-site.mjs が入れる。表が空なら(手元、下見のページ)何もしない
const LIST = {"exact.js":"67b662123a","spec.js":"419380673d","en.js":"3b9f093fcc","i18n.js":"a678ddf4f6","lane.js":"be60f83a0b","score.js":"44a8cf0835","rank.js":"9a3c06baba","solo.js":"250f05f5b9","deck.js":"3c0a697808","wall.js":"8b2225548d","chal.js":"530a98c709","stroke.js":"b1939e852c","view.js":"c391457357","hundred.js":"9941c266c5","audio.js":"3d89e92472","music.js":"ae193cdd93","neon.js":"110b70e7f1","earth.js":"328a8cc64f","prize.js":"e7d5f5b64b","medal.js":"70bb70d24f","juke.js":"c7aa07ffec","light.js":"d46092b9c7","figure.js":"e2287e8220","stage.js":"c8adada37b","hall.js":"2abf738906","aim.js":"2320a5c108","tour.js":"20a2381dc6","share.js":"25a96c38fc","net.js":"a08bfdc43a","lobby.js":"6f327d8c2f","say.js":"c610070210","card.js":"e697db1523","keep.js":"976ac88e24","main.js":"63a63ae903","index.html":"da0867adf1","style.css":"dc8bbab9f2"};
// main.js の最初に呼ぶ。ほかのファイルは、もう読み終わっている。何度読み直しても揃わない時は、そのまま始める
export function whole(mine) {
  const D = document.documentElement, have = { ...globalThis.__bf, 'main.js': mine, 'index.html': D.dataset.b, 'style.css': getComputedStyle(D).getPropertyValue('--b').trim().replace(/"/g, '') };
  const off = Object.keys(LIST).filter(k => LIST[k] !== have[k]); if (off.length && globalThis.bowlAgain?.()) throw new Error('mixed files: ' + off.join(' '));
}
