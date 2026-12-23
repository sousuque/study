# Study メモ

学習教材へのリンクを並べたページ。`index.html` 1 枚だけでできている。見た目は sousuque.com の Apps ページ（`../sousuque.com/public/apps.html`）と同じ。

## 公開先

- https://study.sousuque.com （GitHub Pages、`main` ブランチの直下を公開。リポジトリは `sousuque/study`）
- DNS は Cloudflare の CNAME `study` → `sousuque.github.io`（プロキシはオフ）
- トップページからは eメニュー（é を続けて6回押すと出る）の「Study」で入る

## 守ること

- `CNAME` を消したり書き換えたりしない。消すと study.sousuque.com で開けなくなる。
- 検索結果に出さないページなので、`<meta name="robots" content="noindex, nofollow">` を消さない。
- 作業を始める前に `git pull` で最新を取り込む。force push で上書きはしない。
