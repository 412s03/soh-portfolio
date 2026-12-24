# 新島 壮のポートフォリオ

[公開サイト](https://soh-niijima-portfolio.netlify.app/) · [勤怠管理デモ](https://soh-niijima-portfolio.netlify.app/#demo)

![設計図と完成画面を重ねた勤怠管理デモ](assets/og.jpg)

業務システム、企業・店舗のWebサイト、個人制作のWebアプリをまとめた静的サイトです。HTML、CSS、JavaScriptで実装しています。

## デモの見どころ

1. 社員として出発チェックを行うと、時刻が朝から帰着時に進みます。カメラは画面内の疑似撮影です。
2. 帰着チェックを終えて報告を開くと、チェック時刻が15分単位で入ります。前回の番組・車両も呼び出せます。
3. 社長の画面では月の集計、修正申請、社員追加を試せます。

本番ではGoogle Apps ScriptとGoogleスプレッドシートを使っています。このリポジトリにはブラウザ内で動くデモを収録し、架空のデータを使用しています。会社のシステムへの送信や永続保存は行いません。

## ローカルでの確認

リポジトリのルートで次のコマンドを実行し、[localhost](http://127.0.0.1:8080/) を開きます。ビルドは不要です。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

## 構成と設計

| ファイル | 役割 |
| --- | --- |
| index.html | 作品一覧、自己紹介 |
| kintai.html / kintai.css / kintai.js | 勤怠管理の事例ページ |
| kintai-qr.js / kintai-r.html / netlify/functions/room.mjs | 事例ページのQRコード、スマホ側の画面、報告をPCへ渡す関数 |
| case.html | 以前の事例ページ。netlify.tomlの転送でkintai.htmlへ送る |
| study.js / study.css | ヒーローでデモ画面を複製し、設計図と完成画面の表示範囲をスライダーで変更 |
| az-demo.js / az-demo.css | 社員と社長の操作、時刻、稼働報告、集計サンプル |
| main.js / qr.js | ナビゲーション、作品へのリンク、動画再生とQRコード |
| style.css / finish.css | サイト共通の見た目と画面幅に応じた調整 |

動画の同時再生は1本に制限し、一覧に近づいてから各アプリのプレビュー画像を読み込みます。リンク変更時はHTMLとmain.jsの両方を確認し、アプリのURLを変えた場合はqr.jsの静的QRコードも更新してください。
