# Agent Native Development Guide

Detailed guide for setting up and customizing the Pandora agent pipeline.

## Prerequisites

- A GitHub repository created from this template
- Self-hosted GitHub Actions runners (ARC on Kubernetes recommended)
- Node.js 20+ available on runners
- At least one LLM provider API key

## Setup

### 1. Repository Secrets

Add these secrets in Settings > Secrets and variables > Actions:

| Secret | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes (if using Anthropic) | Anthropic API key |
| `OPENAI_API_KEY` | Optional | OpenAI API key |
| `OPENAI_ORG_ID` | Optional | OpenAI organization ID |
| `GEMINI_API_KEY` | Optional | Google AI API key |
| `GOOGLE_APPLICATION_CREDENTIALS` | Optional | Path to GCP service account JSON |
| `VERTEX_PROJECT` | Optional | Google Cloud project ID for Vertex AI |
| `VERTEX_LOCATION` | Optional | Vertex AI location (default: us-central1) |

### 2. Branch Protection

Configure branch protection for `main`:
- Require pull request reviews before merging
- Require status checks to pass (add "Agent Verify" and "Agent Review")
- Restrict who can push to matching branches

### 3. Environment Protection

For the deploy workflow:
- Create a "production" environment in Settings > Environments
- Add required reviewers for deployment approval
- Optionally add deployment branch rules

### 4. Provider Configuration

Edit `.agent/config.yml` to configure your preferred provider:

```yaml
driver: direct  # or 'litellm' for proxy mode
providers:
  default: anthropic
  anthropic:
    default_model: claude-sonnet-4-6
```

For multi-provider review with cross-validation:

```yaml
stages:
  review:
    providers:
      - provider: anthropic
        model: claude-opus-4-6
        primary: true
      - provider: openai
        model: gpt-5.4
```

## Customization

### Prompt Overrides

To customize agent behavior for a stage, create an override file:

```
.agent/prompts/overrides/dev.md
```

Override files completely replace the baseline prompt for that stage.

### Custom Skills

1. Create a skill file: `.agent/skills/my-skill.md` (or directory `.agent/skills/my-skill/`)
2. Register in `.agent/skills/baseline.yml`:

```yaml
skills:
  - name: my-skill
    source: user
    stages: [dev, verify]
```

3. To disable a bundled skill, add it to `.agent/skills/_disabled.yml`

### Custom MCP Servers

Add project-specific MCP servers in `.agent/mcps/`:

```yaml
# .agent/mcps/project.yml
servers:
  my-database:
    command: npx -y @my-org/db-mcp
    description: Database access for testing
    stages: [verify]
```

### Project Context

Fill in these documents so the agent understands your project:

- `.agent/context/architecture.md` — System architecture and component overview
- `.agent/context/conventions.md` — Coding standards and patterns
- `.agent/context/services.yml` — Service catalog for test harness generation

### Importing External Skills

Pin external skills/prompts in `.agent/imports.yml`:

```yaml
imports:
  - name: company-review-standards
    source: github:my-org/agent-skills
    commit: abc123...
    sha256: def456...
    path: skills/review-standards.md
```

Add the source to `trusted_sources` in `config.yml`:

```yaml
trusted_sources:
  - "github:my-org/*"
```

## Pipeline Stages

### Dev (Issue → PR)

Triggered when an issue is labeled `agent:dev`. The agent:
1. Reads the issue description and acceptance criteria
2. Creates a feature branch
3. Implements the feature with tests
4. Creates a PR linking to the issue

### Verify (PR → Test Results)

Triggered on PR open/update. The orchestrator:
1. Discovers harness workflows (`verify-harness-*.yml`)
2. Runs each harness
3. Aggregates results and posts a verify report

### Review (Verification → Code Review)

Triggered when verify passes. The agent:
1. Reviews the PR diff
2. Assesses business logic correctness
3. Evaluates harness coverage quality
4. Checks context document staleness
5. Posts a review report with confidence level

### Feedback (Human Comment → Agent Iteration)

Triggered when a human comments on a PR. The agent:
1. Reads the feedback
2. Makes requested changes
3. Pushes updates (triggering verify/review again)

### Merge (Approval → Merge)

Triggered when a human approves the PR. The agent:
1. Performs the merge using configured strategy (squash/merge/rebase)
2. Labels the issue on conflict

### Deploy (Merge → Production)

Triggered on push to main. The agent:
1. Executes deployment (project-specific)
2. Runs healthchecks
3. Decides on rollback if needed
4. Posts a deploy report

## Troubleshooting

### Agent gets stuck

If the dev agent fails, it adds the `agent:blocked` label to the issue. Check the GitHub Actions logs for details.

### Merge conflicts

The merge agent adds `agent:conflict` label and comments when conflicts are detected. Resolve manually and re-trigger.

### Missing harness coverage

The verify and review agents will flag gaps. Create new harnesses using the harness-manager skills or manually.
