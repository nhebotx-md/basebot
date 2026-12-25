'use strict';

// Experimental, owner-only test. No external links, user-supplied HTML or
// client-security bypass. The regular command and Rich HTML travel separately.
const canvasGame = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<style>
*{box-sizing:border-box}body{margin:0;background:#181421;color:#fff;font:16px system-ui;padding:16px;text-align:center}
main{max-width:320px;margin:auto}h2{color:#c1ff38;margin:4px 0}p{color:#cbb9ff;margin:8px}
canvas{width:100%;height:auto;display:block;border:2px solid #bbaeff;border-radius:14px;touch-action:none}
button{background:#c1ff38;color:#171421;border:0;padding:12px 24px;border-radius:12px;font-weight:800;margin-top:10px}
</style></head><body><main><h2>SHONHE ARCADE</h2><p>Tap Target • Skor <span id="score">0</span>/10</p>
<canvas id="board" width="300" height="300" aria-label="Permainan tap target"></canvas>
<button id="reset" type="button">Mulai ulang</button><p id="status">Sentuh kotak hijau!</p></main><script>
'use strict';const board=document.getElementById('board'),g=board.getContext('2d'),score=document.getElementById('score'),status=document.getElementById('status');
let count=0,target=4;function draw(){g.fillStyle='#272336';g.fillRect(0,0,300,300);for(let i=0;i<9;i++){let x=(i%3)*100+7,y=Math.floor(i/3)*100+7;g.fillStyle=count<10&&i===target?'#c1ff38':'#514867';g.fillRect(x,y,86,86);if(count<10&&i===target){g.fillStyle='#171421';g.font='bold 24px sans-serif';g.textAlign='center';g.fillText('TAP',x+43,y+52);}}}
board.addEventListener('pointerdown',e=>{if(count>=10)return;const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*3/r.width),y=Math.floor((e.clientY-r.top)*3/r.height);if(x<0||x>2||y<0||y>2||y*3+x!==target)return;count++;score.textContent=String(count);target=(target+4)%9;status.textContent=count===10?'MENANG!':'Sentuh target baru!';draw();});
document.getElementById('reset').addEventListener('click',()=>{count=0;target=4;score.textContent='0';status.textContent='Sentuh kotak hijau!';draw();});draw();
</script></body></html>`;

module.exports = {
  name: 'message-ujirich',
  commands: ['ujirich'],
  category: 'message',
  description: 'Uji Rich HTML Shonhe (eksperimental, khusus owner di chat pribadi).',
  usage: '.ujirich [counter|canvas|teks]',
  permissions: { ownerOnly: true, privateOnly: true },
  async execute(ctx) {
    if (!ctx.isOwner || !ctx.isPrivate) return;
    const args = (ctx.args || []).map(s => String(s).toLowerCase());
    const mode = args[0] || 'counter';
    const cmd = (ctx.prefix || '.') + 'ujirich';
    if (args.length > 1 || !['counter', 'canvas', 'teks'].includes(mode)) {
      return ctx.reply('Pakai ' + cmd + ' counter | canvas | teks');
    }
    const version = ctx.client.whatsappAdapter?.version || 'tidak diketahui';
    if (mode === 'teks') return ctx.reply('Kontrol teks OK • Shonhe ' + version);
    if (typeof ctx.client.sendRichHtml !== 'function') {
      return ctx.reply(
        'Rich HTML belum tersedia pada Shonhe ' + version + '. Pasang paket 0.1.1-beta.1 terlebih dahulu.'
      );
    }
    try {
      const result = await ctx.client.sendRichHtml(
        ctx.chat,
        mode === 'canvas'
          ? { requested: true, trusted: true, title: 'Shonhe Arcade • Tap Target', html: canvasGame }
          : { requested: true }
      );
      ctx.logger?.info?.('Uji Rich HTML diserahkan ke transport', {
        mode,
        hasMessageId: Boolean(result?.key?.id)
      });
      return ctx.reply(
        'Uji ' + mode + ' dikirim. Kalau panel tidak tampil, balas hasilnya ke Dot. Shonhe ' + version
      );
    } catch (error) {
      ctx.logger?.warn?.('Uji Rich HTML gagal.', { mode, error: error?.message });
      return ctx.reply(
        'Uji Rich HTML gagal/ belum terkonfirmasi. Tidak dikirim ulang otomatis. Cek ' + cmd + ' teks.'
      );
    }
  }
};
