# jey3dayo.net

Astro と Cloudflare Workers Static Assets で構築した個人ポートフォリオサイトです。

## 技術スタック

- **フレームワーク**: Astro（静的出力 / Content Collections / MDX）
- **UI**: Tailwind CSS v4 / class-variance-authority（cva）
- **デプロイ**: Cloudflare Workers Static Assets（Wrangler / `public/_headers`）
- **環境変数**: dotenvx（暗号化した `.env` をリポジトリ管理）
- **開発ツール / 品質管理**: mise / pnpm / Biome / TypeScript / `node --test` / gh-actions-lock

## ルート構成

- `/` - ポートフォリオ（Hero / Works / About / Experience / Contact）
- `/404` - 404 ページ（`404.html` として配信）
- `/robots.txt` - クローラー向け制御
- `/sitemap.xml` - サイトマップ

> [!NOTE]
> ビルド時に解決したサイトオリジンが `https://jey3dayo.net` 以外の場合、生成する HTML に `noindex` を付けます。同じビルドを複数のドメインで配信すると、どのドメインでもこの設定が適用されます。

## コンテンツの更新箇所

| セクション | 編集対象 |
| --- | --- |
| Works（制作物） | `src/content/works/*.mdx` |
| Experience（経歴） | `src/content/experience.yaml` |
| About（`whoami.json`） | `src/data/whoami.json` |
| SNS リンク | `src/data/sns.ts` |

Works と Experience のスキーマは `src/content.config.ts` に、About（`whoami.json`）のスキーマは `src/data/whoami.ts` にあります。

## セットアップ

```bash
mise install
pnpm install
```

暗号化した環境変数を使う場合は、[復号鍵の復元手順](docs/env-keys.md#復元手順) に従って `.env.keys` を配置してください。

## 主なコマンド

コマンドの正本は [package.json](package.json) と [mise.toml](mise.toml) です。

- `pnpm dev` - Astro の開発サーバーを起動します。
- `pnpm build` - 静的サイトをビルドします。
- `pnpm test` - 単体テストを実行します。
- `pnpm lint` - Biome でコードをチェックします。
- `pnpm format` - Biome でコードを整形します。
- `mise run ci` - 型チェック、Biome によるチェック、テスト、ビルド、Cloudflare へのデプロイの事前検証（dry-run）を実行します。
- `mise run check` - コードを整形してから `mise run ci` と同じ項目を確認します。
- `pnpm run deploy` - ビルドして Cloudflare Workers にデプロイします。

開発時の共通ルールは [AGENTS.md](AGENTS.md)、ヒーローの可読性確認は [コントラスト計測手順](docs/contrast-measurement.md) を参照してください。

## 環境変数

鍵の保管・更新とサイトオリジンのフォールバック条件は [`.env.keys` と 1Password の運用](docs/env-keys.md) を参照してください。

`.env` の暗号化対象は次のとおりです。

- `PUBLIC_SITE_ORIGIN` - サイトオリジン
- `CLOUDFLARE_ACCOUNT_ID` - Cloudflare アカウント ID
- `CLOUDFLARE_API_TOKEN` - Cloudflare API トークン

ローカル実行時は `dotenvx run` が `.env.keys` を自動で読み込みます。CI やリモートデプロイでは、`.env.keys` 内の `DOTENV_PRIVATE_KEY` をシークレットとして渡してください。

## Cloudflare デプロイ

`wrangler.jsonc` の設定により、Astro が出力する `dist/` を Cloudflare Workers Static Assets として配信します（Worker 名は互換性のため `apps-site` を継続利用）。

カスタムドメイン:

- `jey3dayo.net`
- `www.jey3dayo.net`
- `apps.jey3dayo.net`

静的配信専用のため、Worker エントリポイント・DB・認証レイヤーは持っていません。

## GitHub Actions

- `checks.yml` - `push`（`main` / `codex/**`）および PR で `actions-lock:verify` と `mise run ci` を実行
- `deploy.yml` - `main` への `push` および手動実行（`workflow_dispatch`）で `mise run ci` 後にデプロイ
- `pr-insights-labeler.yml` - PR の規模・種別ラベルを自動付与
- `cloudflare-token-health.yml` - 毎週月曜と手動実行時に Cloudflare アカウントの API トークンを検証

必要なリポジトリシークレット:

- `DOTENV_PRIVATE_KEY`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
