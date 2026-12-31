// アクセス解析（Microsoft Clarity）と、細かい計測。トップとFAQの両方で読み込む。
// 記録するもの：来た場所、アプリ、LINEボタンの位置、動画の再生、開いた質問、読んだ所。
// 自分の端末を数えない：https://nexima.net/?me=1 を開く（戻すときは ?me=0）。
(() => {
  const params = new URLSearchParams(location.search);
  const me = params.get('me');
  let mine = false;
  try {
    if (me === '1') localStorage.setItem('nexima-me', '1');
    if (me === '0') localStorage.removeItem('nexima-me');
    mine = localStorage.getItem('nexima-me') === '1';
  } catch { mine = me === '1'; }
  if (me === '1' || me === '0') addEventListener('DOMContentLoaded', () => {
    const p = document.createElement('p');
    p.textContent = mine ? 'この端末のアクセスは、数えない設定になりました。' : 'この端末のアクセスを、数える設定に戻しました。';
    p.style.cssText = 'position:fixed;z-index:99;inset:0 0 auto;margin:0;padding:14px;background:#fff3b0;color:#111;text-align:center;font-weight:bold';
    document.body.append(p);
  });
  if (mine) return;

  window.clarity = window.clarity || function () { (clarity.q = clarity.q || []).push(arguments); };
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.clarity.ms/tag/1003e1utoow';
  document.head.append(tag);

  const sent = new Set();
  const event = name => { if (!sent.has(name)) { sent.add(name); clarity('event', name); } };
  const lists = {};
  const add = (key, value) => {
    const list = lists[key] = lists[key] || [];
    if (!list.includes(value)) { list.push(value); clarity('set', key, list.slice()); }
  };

  // 来た場所：URLの目印（utm_source、utm_medium）を優先し、なければ参照元のサイト
  const ua = navigator.userAgent;
  const app = /\bLine\//i.test(ua) ? 'LINE' : /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV/.test(ua) ? 'Facebook'
    : /GSA\//.test(ua) ? 'Google' : /; wv\)/.test(ua) || (/iPhone|iPad/.test(ua) && !/Safari\//.test(ua)) ? 'その他のアプリ' : 'ふつうのブラウザ';
  let from = '';
  try { from = document.referrer && new URL(document.referrer).hostname; } catch {}
  const source = [params.get('utm_source'), params.get('utm_medium')].filter(Boolean).join('_');
  clarity('set', 'アプリ', app);
  if (source) clarity('set', '来た場所', source);
  else if (from !== location.hostname) clarity('set', '来た場所', from || '不明');

  const movies = { 'U6vWP0zMECw': '紹介', 'Bq1GIbFAY4Y': '使い方', 'D9EMM-PsQRQ': 'NFC' };
  const place = a => a.closest('.linebar') ? '画面下' : a.closest('.after') ? '質問の下' : a.closest('.cta, .coupon') ? '動画の下' : 'ページの最後';

  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    if (a.href.includes('lin.ee')) { event('LINE_' + place(a)); add('LINEを押した所', place(a)); }
    else if (a.dataset.src) { event('動画を押した_' + (movies[a.dataset.src.slice(0, 11)] || 'ほか')); setTimeout(follow); }
    else if (a.hostname.endsWith('youtube.com')) event('YouTubeで開いた');
  }, true);

  // 動画がどこまで再生されたか（YouTubeの再生枠からの知らせを受け取る）
  const follow = () => {
    const frame = document.querySelector('.poster iframe');
    if (!frame) return;
    let tries = 0;
    const timer = setInterval(() => {
      if (frame.dataset.heard || !frame.isConnected || ++tries > 40) return clearInterval(timer);
      frame.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', 'https://www.youtube-nocookie.com');
    }, 500);
  };
  let id = '', length = 0;
  addEventListener('message', e => {
    if (e.origin !== 'https://www.youtube-nocookie.com') return;
    let info;
    try { info = JSON.parse(e.data).info; } catch { return; }
    const frame = document.querySelector('.poster iframe');
    if (frame) frame.dataset.heard = 1;
    if (!info || typeof info !== 'object') return;
    if (info.videoData?.video_id && info.videoData.video_id !== id) { id = info.videoData.video_id; length = 0; }
    if (info.duration) length = info.duration;
    if (!id || !length || !(info.currentTime > 0)) return;
    const name = movies[id] || 'ほか', done = info.currentTime / length;
    if (info.currentTime >= 3) event('動画_' + name + '_始まった');
    if (done >= .5) event('動画_' + name + '_半分');
    if (done >= .9) event('動画_' + name + '_最後');
  });

  addEventListener('DOMContentLoaded', () => {
    const names = { same: '1枚ずつ違うか', others: '同じカードの人', lost: 'なくしたら', length: '何文字', forgot: '忘れたら', overlap: '同じ8文字', rules: '記号・文字数', wood: '木製カード', nfc: 'NFC非対応', kazoe: '数え方' };
    for (const q of document.querySelectorAll('details[id]')) q.addEventListener('toggle', () => {
      if (q.open) { event('質問_' + (names[q.id] || q.id)); add('開いた質問', names[q.id] || q.id); }
    });
    // 読んだ所：見出しが画面に入ったら記録する
    const seen = new IntersectionObserver(list => {
      for (const e of list) if (e.isIntersecting) { add('読んだ所', e.target.textContent.trim().slice(0, 20)); seen.unobserve(e.target); }
    });
    for (const h of document.querySelectorAll('main h2')) seen.observe(h);
  });
})();
