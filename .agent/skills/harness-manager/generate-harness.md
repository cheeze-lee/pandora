# Generate Harness

Create a new verification harness workflow for a feature area.

## Output Format

Generate `.github/workflows/verify-harness-{area}.yml` with this structure:

```yaml
name: "Verify Harness: {Area}"
on:
  workflow_call:

jobs:
  test-{area}:
    runs-on: self-hosted
    services:
      # Add required services here
      # Example:
      # postgres:
      #   image: postgres:16
      #   env:
      #     POSTGRES_DB: test
      #     POSTGRES_PASSWORD: test
      #   ports:
      #     - 5432:5432
    steps:
      - uses: actions/checkout@v4
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm ci
      - name: Run {area} tests
        run: npm test -- --filter={area}
```

## Guidelines

- Use `workflow_call` trigger so verify.yml can invoke it
- Define services from the project's service catalog (`.agent/context/services.yml`)
- Keep harnesses focused: one feature area per harness
- Include setup steps for fixtures and test data
- Use `self-hosted` runners (ARC/K8s — no Docker-in-Docker)
- Services run as Kubernetes sidecar containers, not Docker containers

## Partial Verification Harnesses

When full verification is not possible in CI, generate a partial harness that maximizes automated coverage. See `limitation-strategies` skill for patterns:

- **Mock harness** — external paid APIs (Stripe, Twilio) → mock server + shape validation
- **Software-path harness** — hardware-dependent (GPU) → CPU fallback path
- **Sampled harness** — long-running suites → representative subset with seed
- **Contract harness** — internal/VPN services → schema/contract validation only
- **Dry-run harness** — credential-gated APIs → request build + fixture response parsing
- **Layered harness** — multi-service (5+) → unit per service + pairwise integration
- **Retry harness** — flaky tests → retry with threshold monitoring

Always set `verificationStrategy` in the harness metadata to indicate partial coverage:

```yaml
# verify-harness-payment.yml metadata comment
# verification-strategy: mock
# unverified: [live-charge, real-webhooks, rate-limits]
# escalation: needs-manual-verify when mock divergence suspected
```
