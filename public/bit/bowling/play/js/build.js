// 公開が切り替わる1分ほどのあいだは、新しいファイルと古いファイルが混ざって届くことがある。その時は、遊び始める前に読み直す
// 表と、それぞれのファイルに付ける印は、サイト用の写しを作る時に to-site.mjs が入れる。表が空なら(手元、下見のページ)何もしない
const LIST = {"exact.js":"67b662123a","spec.js":"419380673d","en.js":"b939d0b5c0","i18n.js":"a678ddf4f6","lane.js":"be60f83a0b","score.js":"44a8cf0835","rank.js":"6350e1c53f","solo.js":"41460b0a9d","deck.js":"3c0a697808","wall.js":"8b2225548d","chal.js":"530a98c709","stroke.js":"b1939e852c","view.js":"c391457357","hundred.js":"9941c266c5","audio.js":"82e4033237","music.js":"ae193cdd93","neon.js":"110b70e7f1","earth.js":"328a8cc64f","newyear.js":"a676262ff4","prize.js":"0be1884ac0","medal.js":"5205da6b35","juke.js":"c7aa07ffec","light.js":"d46092b9c7","figure.js":"e2287e8220","stage.js":"0dab193ba3","hall.js":"2abf738906","aim.js":"2320a5c108","tour.js":"20a2381dc6","share.js":"25a96c38fc","net.js":"d54025b476","lobby.js":"6f327d8c2f","say.js":"4633a98b82","card.js":"c2824be3d3","keep.js":"6bf138981d","board.js":"3d6ff596c7","main.js":"c7eb8d478d","index.html":"4d17172b86","style.css":"a375fceee7"};
// main.js の最初に呼ぶ。ほかのファイルは、もう読み終わっている。何度読み直しても揃わない時は、そのまま始める
export function whole(mine) {
  const D = document.documentElement, have = { ...globalThis.__bf, 'main.js': mine, 'index.html': D.dataset.b, 'style.css': getComputedStyle(D).getPropertyValue('--b').trim().replace(/"/g, '') };
  const off = Object.keys(LIST).filter(k => LIST[k] !== have[k]); if (off.length && globalThis.bowlAgain?.()) throw new Error('mixed files: ' + off.join(' '));
}
