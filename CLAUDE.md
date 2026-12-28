# Study メモ

学習教材をまとめたリポジトリ。教材ごとに 1 フォルダで、`index.html`（直下）は一覧ページ。一覧ページの見た目は sousuque.com の Apps ページ（`../sousuque.com/public/apps.html`）と同じ。

## 公開先

- https://study.sousuque.com （GitHub Pages、`main` ブランチの直下を公開。リポジトリは `sousuque/study`）
- 各教材は https://study.sousuque.com/(フォルダ名)/ で開く。
- DNS は Cloudflare の CNAME `study` → `sousuque.github.io`（プロキシはオフ）
- トップページからは eメニュー（左上の Sousuqué を選択したまま、大きな é をダブルクリックすると出る）の「Study」で入る

## 守ること

- `CNAME` を消したり書き換えたりしない。消すと study.sousuque.com で開けなくなる。
- フォルダ名は小文字にする。教材の中のリンクや読み込みは相対パスで書く。
- 全教材が同じドメインなので、ブラウザの保存領域を共有する。保存名には教材名を付け、`localStorage.clear()` は使わない。
- 教材を足したら、`index.html` の一覧にも足す。
- english-communication と worldhistory はこのリポジトリに入れない。一覧からは元のURL（https://(教材名).sousuque.com/）へリンクし、中身は元のリポジトリで直す。
- 検索結果に出さないページなので、`<meta name="robots" content="noindex, nofollow">` を消さない。
- 作業を始める前に `git pull` で最新を取り込む。force push で上書きはしない。

## 元のリポジトリ

- 2026-12-23 に、教材ごとのリポジトリから最新版を写した。元のリポジトリは 2026-12-28 に削除した。
