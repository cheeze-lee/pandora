# Pandora — エージェントネイティブ リポテンプレート

[![en](https://img.shields.io/badge/lang-English-blue.svg)](README.md)
[![ko](https://img.shields.io/badge/lang-한국어-red.svg)](README.ko.md)
[![ja](https://img.shields.io/badge/lang-日本語-green.svg)](README.ja.md)

開発ライフサイクル全体（Issue → 開発 → 検証 → レビュー → マージ → デプロイ）をAIエージェントが実行し、人間が承認ゲートを管理するGitHubテンプレートリポジトリです。

## 仕組み

### パイプライン概要

```mermaid
flowchart LR
    Issue["📋 Issue\n(agent:dev)"]
    Dev["🤖 Dev エージェント"]
    PR["📝 Pull Request"]
    Verify["🧪 Verify エージェント"]
    Review["🔍 Review エージェント"]
    Human["👤 人間レビュー"]
    Merge["🔀 Merge エージェント"]
    Deploy["🚀 Deploy エージェント"]
    Prod["✅ 本番環境"]

    Issue -->|ラベルトリガー| Dev
    Dev -->|作成| PR
    PR -->|オープン| Verify
    Verify -->|通過| Review
    Review -->|レポート投稿| Human
    Human -->|承認| Merge
    Merge -->|mainマージ| Deploy
    Deploy --> Prod

    style Issue fill:#e1f5fe
    style Human fill:#fff3e0
    style Prod fill:#e8f5e9
```

### 詳細ステージフロー

```mermaid
stateDiagram-v2
    [*] --> Issue : Issue作成 + agent&#58;devラベル

    Issue --> Dev : dev.ymlトリガー
    Dev --> PR : ブランチ作成、コードコミット

    PR --> Verify : verify.ymlトリガー
    Verify --> ハーネス検出 : verify-harness-*.yml探索
    ハーネス検出 --> ハーネス実行 : 各ハーネス実行
    ハーネス実行 --> 結果集約 : 結果収集
    結果集約 --> 検証レポート : 検証レポート投稿

    検証レポート --> Review : review.ymlトリガー（検証成功時）
    Review --> レビューレポート : レビューレポート投稿

    レビューレポート --> 人間ゲート : 人間がPRを確認
    人間ゲート --> フィードバック : 変更リクエスト
    人間ゲート --> Merge : 承認

    フィードバック --> Dev : feedback.ymlトリガー
    Dev --> PR : 更新プッシュ

    Merge --> Main : merge.ymlがPRマージ
    Main --> Deploy : deploy.ymlトリガー
    Deploy --> [*] : ヘルスチェック + レポート

    state 人間ゲート {
        direction LR
        レポート確認 --> 判断
    }
```

### フィードバックループ

人間がPRにコメントを残すと、フィードバックループが動作します。レビュアーが満足するまでエージェントが繰り返します。

```mermaid
sequenceDiagram
    participant H as 👤 人間
    participant GH as GitHub
    participant F as 🤖 フィードバックエージェント
    participant V as 🧪 Verifyエージェント
    participant R as 🔍 Reviewエージェント

    H->>GH: PRにコメント
    GH->>F: feedback.ymlトリガー
    F->>F: コメント読み取り、リクエスト分析
    F->>GH: コード変更プッシュ
    GH->>V: verify.ymlトリガー
    V->>GH: 検証レポート投稿
    GH->>R: review.ymlトリガー
    R->>GH: レビューレポート投稿
    H->>GH: 再確認
    alt 満足
        H->>GH: PR承認
    else 追加作業が必要
        H->>GH: 再度コメント
        GH->>F: feedback.ymlトリガー（繰り返し）
    end
```

## クイックスタート

1. **テンプレートを使用** — GitHubで「Use this template」をクリックしてリポジトリを作成
2. **シークレットを追加** — リポジトリのシークレットに `ANTHROPIC_API_KEY`（オプションで `OPENAI_API_KEY`、`GEMINI_API_KEY`）を設定
3. **設定** — `.agent/config.yml` でプロバイダーとモデルを指定
4. **コンテキストを作成** — `.agent/context/architecture.md` と `.agent/context/conventions.md` を記入
5. **Issueを作成** — `agent:dev` ラベルを付けるとパイプラインが自動で動作

## アーキテクチャ

### エンジン内部構造

```mermaid
flowchart TB
    CLI["CLIエントリーポイント\n(index.ts)"]
    Config["設定パーサー\n(Zod + YAML)"]
    Resolver["プロバイダーリゾルバー\n(自動検出)"]

    subgraph Providers["プロバイダーレイヤー"]
        direction LR
        Anthropic["Anthropic\nSDK"]
        OpenAI["OpenAI\nSDK"]
        Google["Google AI\nSDK"]
        LiteLLM["LiteLLM\nプロキシ"]
    end

    subgraph Loaders["ローダーシステム"]
        direction LR
        PromptLoader["プロンプト\nローダー"]
        SkillLoader["スキル\nローダー"]
        McpLauncher["MCP\nランチャー"]
    end

    ImportResolver["インポートリゾルバー\n(SHAピン留め)"]
    MultiRunner["マルチランナー\n(並列実行)"]
    Reporter["レポーター\n(PRコメント)"]

    CLI --> Config
    Config --> Resolver
    Resolver --> Providers
    CLI --> Loaders
    PromptLoader --> ImportResolver
    Providers --> MultiRunner
    MultiRunner --> Reporter
    Reporter -->|Octokit| GitHub["GitHub API"]

    style Providers fill:#f3e5f5
    style Loaders fill:#e8eaf6
```

### レイヤード設定

プロンプト、スキル、MCPサーバーはレイヤードオーバーライドシステムに従います：

```mermaid
flowchart LR
    subgraph Layers["設定解決順序"]
        direction TB
        Baseline["📦 ベースライン\n(テンプレートデフォルト)"]
        Import["📥 インポート\n(外部、SHAピン留め)"]
        Override["✏️ プロジェクトオーバーライド\n(カスタマイズ)"]
    end

    Baseline -->|置換| Import
    Import -->|置換| Override
    Override --> Final["最終設定"]

    style Baseline fill:#e3f2fd
    style Import fill:#fff3e0
    style Override fill:#e8f5e9
    style Final fill:#f3e5f5
```

### プロバイダー解決フロー

```mermaid
flowchart TD
    Start["ステージリクエスト\n(例: 'dev')"]
    CheckStage{"マルチプロバイダー\n設定?"}
    MultiFilter["利用可能キーで\nフィルタリング"]
    SingleResolve["単一プロバイダー\n名前解決"]
    CheckAvail{"プロバイダー\n利用可能?"}
    Fallback{"フォールバック\n設定済み?"}
    UseFallback["フォールバック\nプロバイダー使用"]
    UseAny["利用可能な\nプロバイダー使用"]
    Error["❌ エラー:\nプロバイダーなし"]
    Result["✅ ResolvedProvider\n(名前, モデル, ドライバー)"]

    Start --> CheckStage
    CheckStage -->|はい| MultiFilter --> Result
    CheckStage -->|いいえ| SingleResolve --> CheckAvail
    CheckAvail -->|はい| Result
    CheckAvail -->|いいえ| Fallback
    Fallback -->|はい| UseFallback --> Result
    Fallback -->|いいえ| UseAny
    UseAny -->|利用可能| Result
    UseAny -->|なし| Error
```

### ディレクトリ構造

```
.agent/
├── config.yml          # パイプライン設定
├── imports.yml         # 外部スキル/プロンプトのインポート
├── engine/             # TypeScript オーケストレーションエンジン
│   └── src/
│       ├── config.ts           # Zodベースの設定パーサー
│       ├── index.ts            # CLIエントリーポイント
│       ├── providers/          # LLMプロバイダーアダプター
│       ├── loader/             # プロンプト、スキル、MCPローダー
│       ├── resolver/           # インポートリゾルバー
│       └── reporter/           # PRコメントフォーマッター
├── prompts/            # ステージ別エージェントプロンプト
├── skills/             # エージェントスキル（バンドル + カスタム）
├── mcps/               # MCPサーバー設定
└── context/            # プロジェクトコンテキストドキュメント

.github/
└── workflows/
    ├── dev.yml         # Issue → PR パイプライン
    ├── verify.yml      # テストハーネスオーケストレーター
    ├── review.yml      # AIコードレビュー
    ├── feedback.yml    # 人間のフィードバック → エージェント反映
    ├── merge.yml       # 承認時の自動マージ
    └── deploy.yml      # マージ後のデプロイ
```

## 設定

### プロバイダー

Pandoraは複数のLLMプロバイダーをサポートしています：

| プロバイダー | 環境変数 | ドライバー |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | direct |
| OpenAI | `OPENAI_API_KEY` | direct |
| Google (APIキー) | `GEMINI_API_KEY` | direct |
| Google (Vertex AI) | `GOOGLE_APPLICATION_CREDENTIALS` + `VERTEX_PROJECT` | direct |
| 全プロバイダー (LiteLLM) | `LITELLM_BASE_URL` + `LITELLM_API_KEY` | litellm |

### マルチプロバイダー クロスバリデーション

レビューのような重要なステージでは、複数のプロバイダーを並列実行できます：

```mermaid
flowchart LR
    Request["エージェント\nリクエスト"]
    subgraph Parallel["Promise.allSettled"]
        direction TB
        A["Anthropic\n(プライマリ)"]
        B["OpenAI"]
    end
    Aggregate["結果\n集約"]
    Report["PRコメント\n(両方の意見を含む)"]

    Request --> Parallel
    A --> Aggregate
    B --> Aggregate
    Aggregate --> Report
```

### カスタマイズ

- **プロンプト:** `.agent/prompts/overrides/` でステージプロンプトをオーバーライド
- **スキル:** `.agent/skills/` にカスタムスキルを追加し `baseline.yml` に登録
- **MCP:** `.agent/mcps/` にプロジェクト固有のMCPサーバーを追加
- **コンテキスト:** アーキテクチャ、コーディング規約、サービスドキュメントを記入

詳細は[エージェントネイティブガイド](docs/agent-native-guide.md)をご覧ください。

## 検証ハーネス ライフサイクル

テストハーネスはコードベースとともに成長する累積プロジェクト資産です：

```mermaid
flowchart TD
    Change["コード変更\n(PR)"]
    Analyze["影響分析\n(どの領域が影響を受けるか?)"]
    CheckExist{"既存の\nハーネス?"}
    Evaluate["カバレッジ評価\n(まだ十分か?)"]
    Sufficient{"カバレッジ\n十分?"}
    Update["ハーネス更新\n(テストケース追加)"]
    Create["新規ハーネス作成\n(verify-harness-*.yml)"]
    NoChange["変更\n不要"]
    Verify["verify.yml\n全ハーネス実行"]

    Change --> Analyze
    Analyze --> CheckExist
    CheckExist -->|はい| Evaluate
    CheckExist -->|いいえ| Create
    Evaluate --> Sufficient
    Sufficient -->|はい| NoChange
    Sufficient -->|いいえ| Update
    Update --> Verify
    Create --> Verify
    NoChange --> Verify

    style Create fill:#e8f5e9
    style Update fill:#fff3e0
```

## 要件

- GitHub Actions セルフホストランナー（ARC/Kubernetes推奨）
- Node.js 20+
- LLMプロバイダーAPIキー 1つ以上

## ライセンス

MIT
