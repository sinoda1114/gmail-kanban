# Gmail Kanban

業務委託エージェントとのメールのやり取りを、案件ごとのカンバンで管理するアプリです。
案件の状態、次にやること、面談の準備と記録をまとめて扱います。

## 主な機能

- 案件カンバン（ドラッグで状態を変更、検索、絞り込み）と、要対応一覧
- Gmail のスレッド取得（読み取りのみ）または貼り付けた本文からの、AI による案件情報の整理
- 面談の対策・準備・練習（テキスト、音声、ライブ）と、面談メモの振り返り
- Google カレンダーへの面談登録
- Free / Pro プラン（Stripe）

## 構成

Next.js（App Router）、React、Mantine、Clerk、Drizzle + Turso（libSQL）、AI SDK + Gemini、Stripe。
詳しくは [docs/06_tech_stack.md](docs/06_tech_stack.md) を参照してください。

## ローカルで動かす

1. `.env.local.example` を `.env.local` に写し、値を入れます。`TURSO_DATABASE_URL=file:./local.db` にすると、Turso の鍵なしで動きます。
2. 次を実行します。`pnpm db:push` は `.env.local` を読まないので、接続先を環境変数で渡します。

```bash
pnpm install --frozen-lockfile
TURSO_DATABASE_URL=file:./local.db pnpm db:push
pnpm dev
```

`pnpm db:push` は接続先の DB の表を書き換えます。接続先を確かめてから実行してください。

## 検証

| コマンド | 内容 |
|---|---|
| `pnpm typecheck` / `pnpm lint` | 型と lint |
| `pnpm test` | 単体テストと、一時ファイルの DB を使うテスト |
| `pnpm test:e2e` | ビルドして Playwright を実行（Clerk の開発用の鍵が必要） |

## 文書

- 開発の決まり: [AGENTS.md](AGENTS.md)、[notes/](notes/)
- 要件・仕様・画面・DB: [docs/](docs/)
