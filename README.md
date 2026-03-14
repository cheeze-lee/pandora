# Pandora — Agent Native Repo Template

[![en](https://img.shields.io/badge/lang-English-blue.svg)](README.md)
[![ko](https://img.shields.io/badge/lang-한국어-red.svg)](README.ko.md)
[![ja](https://img.shields.io/badge/lang-日本語-green.svg)](README.ja.md)

A GitHub template repository where the entire development lifecycle runs through AI agents with human oversight gates.

## How It Works

### Pipeline Overview

```mermaid
flowchart LR
    Issue["📋 Issue\n(agent:dev)"]
    Dev["🤖 Dev Agent"]
    PR["📝 Pull Request"]
    Verify["🧪 Verify Agent"]
    Review["🔍 Review Agent"]
    Human["👤 Human Review"]
    Merge["🔀 Merge Agent"]
    Deploy["🚀 Deploy Agent"]
    Prod["✅ Production"]

    Issue -->|label trigger| Dev
    Dev -->|creates| PR
    PR -->|opened| Verify
    Verify -->|passed| Review
    Review -->|report posted| Human
    Human -->|approved| Merge
    Merge -->|merged to main| Deploy
    Deploy --> Prod

    style Issue fill:#e1f5fe
    style Human fill:#fff3e0
    style Prod fill:#e8f5e9
```

### Detailed Stage Flow

```mermaid
stateDiagram-v2
    [*] --> Issue : Create issue + add agent-dev label

    Issue --> Dev : dev.yml triggered
    Dev --> PR : Branch created, code committed

    PR --> Verify : verify.yml triggered
    Verify --> HarnessDiscovery : Discover verify-harness-*.yml
    HarnessDiscovery --> HarnessExec : Run each harness
    HarnessExec --> Aggregate : Collect results
    Aggregate --> VerifyReport : Post verify report

    VerifyReport --> Review : review.yml triggered (on verify success)
    Review --> ReviewReport : Post review report

    ReviewReport --> HumanGate : Human reviews PR
    HumanGate --> Feedback : Request changes
    HumanGate --> Merge : Approve

    Feedback --> Dev : feedback.yml triggered
    Dev --> PR : Push updates

    Merge --> Main : merge.yml merges PR
    Main --> Deploy : deploy.yml triggered
    Deploy --> [*] : Healthcheck + report

    state HumanGate {
        direction LR
        ReadReport --> Decide
    }
```

### Feedback Loop

When a human leaves a comment on the PR, the feedback loop kicks in — the agent iterates until the reviewer is satisfied.

```mermaid
sequenceDiagram
    participant H as 👤 Human
    participant GH as GitHub
    participant F as 🤖 Feedback Agent
    participant V as 🧪 Verify Agent
    participant R as 🔍 Review Agent

    H->>GH: Comment on PR
    GH->>F: feedback.yml triggered
    F->>F: Read comment, analyze request
    F->>GH: Push code changes
    GH->>V: verify.yml triggered
    V->>GH: Post verify report
    GH->>R: review.yml triggered
    R->>GH: Post review report
    H->>GH: Review again
    alt Satisfied
        H->>GH: Approve PR
    else Needs more work
        H->>GH: Comment again
        GH->>F: feedback.yml triggered (repeat)
    end
```

## Quick Start

1. **Use this template** — Click "Use this template" on GitHub to create your repo
2. **Add secrets** — Set `ANTHROPIC_API_KEY` (and optionally `OPENAI_API_KEY`, `GEMINI_API_KEY`) in repo secrets
3. **Configure** — Edit `.agent/config.yml` to set your preferred provider and model
4. **Add context** — Fill in `.agent/context/architecture.md` and `.agent/context/conventions.md`
5. **Create an issue** — Label it `agent:dev` and watch the pipeline work

## Architecture

### Engine Internal Architecture

```mermaid
flowchart TB
    CLI["CLI Entrypoint\n(index.ts)"]
    Config["Config Parser\n(Zod + YAML)"]
    Resolver["Provider Resolver\n(auto-detect)"]

    subgraph Providers["Provider Layer"]
        direction LR
        Anthropic["Anthropic\nSDK"]
        OpenAI["OpenAI\nSDK"]
        Google["Google AI\nSDK"]
        LiteLLM["LiteLLM\nProxy"]
    end

    subgraph Loaders["Loader System"]
        direction LR
        PromptLoader["Prompt\nLoader"]
        SkillLoader["Skill\nLoader"]
        McpLauncher["MCP\nLauncher"]
    end

    ImportResolver["Import Resolver\n(SHA-pinned)"]
    MultiRunner["Multi-Runner\n(parallel exec)"]
    Reporter["Reporter\n(PR comments)"]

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

### Layered Configuration

Prompts, skills, and MCP servers follow a layered override system:

```mermaid
flowchart LR
    subgraph Layers["Config Resolution Order"]
        direction TB
        Baseline["📦 Baseline\n(template defaults)"]
        Import["📥 Import\n(external, SHA-pinned)"]
        Override["✏️ Project Override\n(your customization)"]
    end

    Baseline -->|replaced by| Import
    Import -->|replaced by| Override
    Override --> Final["Final Config"]

    style Baseline fill:#e3f2fd
    style Import fill:#fff3e0
    style Override fill:#e8f5e9
    style Final fill:#f3e5f5
```

### Provider Resolution

```mermaid
flowchart TD
    Start["Stage Request\n(e.g. 'dev')"]
    CheckStage{"Stage has\nmulti-provider?"}
    MultiFilter["Filter by\navailable keys"]
    SingleResolve["Resolve single\nprovider name"]
    CheckAvail{"Provider\navailable?"}
    Fallback{"Fallback\nconfigured?"}
    UseFallback["Use fallback\nprovider"]
    UseAny["Use any\navailable"]
    Error["❌ Error:\nNo provider"]
    Result["✅ ResolvedProvider\n(name, model, driver)"]

    Start --> CheckStage
    CheckStage -->|yes| MultiFilter --> Result
    CheckStage -->|no| SingleResolve --> CheckAvail
    CheckAvail -->|yes| Result
    CheckAvail -->|no| Fallback
    Fallback -->|yes| UseFallback --> Result
    Fallback -->|no| UseAny
    UseAny -->|available| Result
    UseAny -->|none| Error
```

### Directory Structure

```
.agent/
├── config.yml          # Pipeline configuration
├── imports.yml         # External skill/prompt imports
├── engine/             # TypeScript orchestration engine
│   └── src/
│       ├── config.ts           # Zod-validated config parser
│       ├── index.ts            # CLI entrypoint
│       ├── providers/          # LLM provider adapters
│       ├── loader/             # Prompt, skill, MCP loaders
│       ├── resolver/           # Import resolver
│       └── reporter/           # PR comment formatters
├── prompts/            # Stage-specific agent prompts
├── skills/             # Agent skills (bundled + custom)
├── mcps/               # MCP server configurations
└── context/            # Project context documents

.github/
└── workflows/
    ├── dev.yml         # Issue → PR pipeline
    ├── verify.yml      # Test harness orchestrator
    ├── review.yml      # AI code review
    ├── feedback.yml    # Human feedback → agent iteration
    ├── merge.yml       # Auto-merge on approval
    └── deploy.yml      # Post-merge deployment
```

## Configuration

### Providers

Pandora supports multiple LLM providers:

| Provider | Env Variable | Driver |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | direct |
| OpenAI | `OPENAI_API_KEY` | direct |
| Google (API Key) | `GEMINI_API_KEY` | direct |
| Google (Vertex AI) | `GOOGLE_APPLICATION_CREDENTIALS` + `VERTEX_PROJECT` | direct |
| Any (via LiteLLM) | `LITELLM_BASE_URL` + `LITELLM_API_KEY` | litellm |

### Multi-Provider Cross-Validation

For critical stages like review, you can run multiple providers in parallel:

```mermaid
flowchart LR
    Request["Agent\nRequest"]
    subgraph Parallel["Promise.allSettled"]
        direction TB
        A["Anthropic\n(primary)"]
        B["OpenAI"]
    end
    Aggregate["Aggregate\nResults"]
    Report["PR Comment\nwith both opinions"]

    Request --> Parallel
    A --> Aggregate
    B --> Aggregate
    Aggregate --> Report
```

### Customization

- **Prompts:** Override stage prompts in `.agent/prompts/overrides/`
- **Skills:** Add custom skills in `.agent/skills/` and register in `baseline.yml`
- **MCPs:** Add project-specific MCP servers in `.agent/mcps/`
- **Context:** Fill in architecture, conventions, and services docs

See [Agent Native Guide](docs/agent-native-guide.md) for detailed documentation.

## Verify Harness Lifecycle

Test harnesses are cumulative project assets that grow with the codebase:

```mermaid
flowchart TD
    Change["Code Change\nin PR"]
    Analyze["Analyze Impact\n(which areas affected?)"]
    CheckExist{"Existing\nharness?"}
    Evaluate["Evaluate Coverage\n(still sufficient?)"]
    Sufficient{"Coverage\nsufficient?"}
    Update["Update Harness\n(add test cases)"]
    Create["Create New Harness\n(verify-harness-*.yml)"]
    NoChange["No Changes\nNeeded"]
    Verify["verify.yml\nruns all harnesses"]

    Change --> Analyze
    Analyze --> CheckExist
    CheckExist -->|yes| Evaluate
    CheckExist -->|no| Create
    Evaluate --> Sufficient
    Sufficient -->|yes| NoChange
    Sufficient -->|no| Update
    Update --> Verify
    Create --> Verify
    NoChange --> Verify

    style Create fill:#e8f5e9
    style Update fill:#fff3e0
```

## Requirements

- GitHub Actions with self-hosted runners (ARC/Kubernetes recommended)
- Node.js 20+
- At least one LLM provider API key

## License

MIT
