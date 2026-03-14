# Limitation Strategies

When a test harness cannot fully run in GitHub Actions (self-hosted ARC/K8s), apply these strategies in order: **maximize automated verification → document what's uncovered → escalate to human.**

## Decision Flow

For each feature area, classify the constraint:

| Constraint | Strategy | Escalation Trigger |
|---|---|---|
| External paid API (Stripe, Twilio...) | Stub/Mock harness | Mock divergence suspected |
| Hardware-dependent (GPU, ARM, FPGA) | Software-path harness | Hardware-specific logic changed |
| Long-running (>30min) | Sampled harness | Full suite hasn't run in 7+ days |
| Internal/VPN service | Contract harness | Schema or endpoint changed |
| Flaky/non-deterministic | Retry + threshold harness | Flake rate > 20% |
| Manual/exploratory | Scripted-scenario harness | UX flow fundamentally changed |
| Multi-service orchestration (5+) | Layered harness | Cross-service contract broken |
| Credential-gated external API | Dry-run harness | Auth flow or scopes changed |

## Strategy Details

### 1. Stub/Mock Harness (External Paid APIs)

**What you CAN verify:** Request/response shape, error handling, retry logic, webhook parsing, idempotency keys.

```yaml
# verify-harness-payment.yml
steps:
  - name: Start mock server
    run: |
      npx mock-service-worker --config mocks/stripe.config.js &
      echo "STRIPE_API_URL=http://localhost:9091" >> $GITHUB_ENV
  - name: Run payment tests against mock
    run: npm test -- --filter=payment
    env:
      STRIPE_API_KEY: sk_test_mock_key
      STRIPE_API_URL: ${{ env.STRIPE_API_URL }}
```

**What you CANNOT verify:** Actual charge execution, real webhook delivery, rate limiting behavior.

**Report as:**
```
limitations: "Payment flow tested against mock Stripe server. Actual charge execution and real webhook delivery require manual verification or staging environment."
uncoveredAreas: ["live charge execution", "real webhook signature validation", "Stripe rate limit handling"]
```

### 2. Software-Path Harness (Hardware-Dependent)

**What you CAN verify:** CPU fallback paths, data preprocessing, output format validation, error handling for missing hardware.

```yaml
steps:
  - name: Run with CPU fallback
    run: npm test -- --filter=ml-inference
    env:
      CUDA_VISIBLE_DEVICES: ""  # Force CPU mode
      FORCE_CPU: "true"
```

**What you CANNOT verify:** GPU kernel performance, hardware-specific numerical precision, device memory limits.

**Report as:**
```
limitations: "ML inference tested on CPU fallback path only. GPU-specific kernel execution and CUDA memory behavior untested."
uncoveredAreas: ["GPU kernel execution", "CUDA memory management", "hardware-specific precision"]
assumptions: ["CPU and GPU code paths produce equivalent results within tolerance"]
```

### 3. Sampled Harness (Long-Running Tests)

**What you CAN verify:** A statistically representative subset within time budget.

```yaml
steps:
  - name: Run sampled test suite
    run: |
      npm test -- --filter=data-pipeline --sample=50 --seed=${{ github.run_id }}
    timeout-minutes: 25
```

**Sampling rules:**
- Select tests covering distinct code paths, not random
- Use deterministic seed (run_id) for reproducibility
- Target 80% code path coverage with 20% of tests
- Rotate sample across runs using seed

**Report as:**
```
limitations: "50/240 data pipeline tests executed (sampled). Full suite requires ~2h. Last full run: [date]."
uncoveredAreas: ["long-tail edge cases in batch #3-#5", "full dataset stress test"]
```

### 4. Contract Harness (Internal/VPN Services)

**What you CAN verify:** API contract conformance, request/response schema, error code handling.

```yaml
steps:
  - name: Validate contracts
    run: |
      npx dredd contracts/internal-api.yaml http://localhost:3000 --dry-run
  - name: Run contract tests
    run: npm test -- --filter=internal-api-contracts
```

**Contract sources:** OpenAPI spec, gRPC proto, GraphQL schema, JSON Schema.

**Report as:**
```
limitations: "Internal API tested against contract definition only. Live integration requires VPN access."
uncoveredAreas: ["actual internal API latency", "authentication token exchange", "network-level errors"]
assumptions: ["Contract spec in contracts/ matches deployed internal API version"]
```

### 5. Retry + Threshold Harness (Flaky Tests)

**What you CAN verify:** That tests pass with acceptable reliability.

```yaml
steps:
  - name: Run flaky-prone tests with retry
    run: |
      npx vitest run --filter=realtime --retry=3 --reporter=json > results.json
  - name: Check flake threshold
    run: |
      node -e "
        const r = require('./results.json');
        const retried = r.testResults.filter(t => t.retryCount > 0).length;
        const total = r.testResults.length;
        const flakeRate = retried / total;
        console.log('Flake rate: ' + (flakeRate * 100).toFixed(1) + '%');
        if (flakeRate > 0.2) { process.exit(1); }
      "
```

**Report as:**
```
limitations: "Realtime tests passed with 3 retries. Flake rate: 8.3% (threshold: 20%). Investigate if flake rate trends upward."
```

### 6. Scripted-Scenario Harness (Manual/Exploratory)

**What you CAN verify:** Scripted user flows via headless browser automation.

```yaml
steps:
  - name: Start app
    run: npm run dev &
  - name: Run scripted scenarios
    run: npx playwright test e2e/scenarios/ --project=chromium
```

**Convert manual test cases to scripted scenarios:**
1. Identify the manual test steps
2. Script what can be automated (navigation, form fill, assertion)
3. Flag what requires human judgment (visual appearance, UX feel, accessibility nuance)

**Report as:**
```
limitations: "12/15 manual test scenarios automated via Playwright. 3 require human judgment: visual regression, animation smoothness, screen reader navigation."
uncoveredAreas: ["visual regression comparison", "animation performance", "assistive technology compatibility"]
```

### 7. Layered Harness (Multi-Service Orchestration)

**What you CAN verify:** Each service boundary independently + pairwise integration.

```yaml
# verify-harness-checkout-flow.yml
jobs:
  unit-services:
    strategy:
      matrix:
        service: [cart, inventory, payment, shipping, notification]
    steps:
      - run: npm test -- --filter=${{ matrix.service }}

  pairwise-integration:
    needs: unit-services
    strategy:
      matrix:
        pair: [cart-inventory, inventory-payment, payment-shipping, shipping-notification]
    services:
      # Only the two services needed for this pair
    steps:
      - run: npm test -- --filter=integration-${{ matrix.pair }}
```

**Report as:**
```
limitations: "Checkout flow tested as unit (5 services) + pairwise integration (4 pairs). Full 5-service orchestration test requires dedicated staging environment."
uncoveredAreas: ["full end-to-end 5-service flow", "cascading failure recovery", "distributed transaction rollback"]
```

### 8. Dry-Run Harness (Credential-Gated APIs)

**What you CAN verify:** Everything up to the actual authenticated call.

```yaml
steps:
  - name: Run in dry-run mode
    run: npm test -- --filter=external-api --dry-run
    env:
      API_DRY_RUN: "true"
  - name: Validate request construction
    run: npm test -- --filter=external-api-request-builder
```

**Dry-run pattern:** Build the full request, validate it, log it, but don't send. Test response parsing with recorded fixtures.

**Report as:**
```
limitations: "External API calls tested in dry-run mode. Request construction and response parsing verified against fixtures. Actual API calls require credentials."
uncoveredAreas: ["live API authentication", "actual response handling", "API version compatibility"]
```

## Escalation Protocol

When a harness hits its limits:

1. **Always include in verify report:**
   - What was verified (with evidence)
   - What was NOT verified (with reason)
   - Risk assessment of unverified areas
   - Recommended manual verification steps

2. **Label the PR** with `needs-manual-verify` if:
   - Any uncovered area has HIGH risk impact
   - Mock/stub divergence is suspected
   - Full test suite hasn't run in 7+ days
   - Flake rate exceeds threshold

3. **Provide manual verification checklist** in PR comment:
   ```
   ## Manual Verification Needed
   - [ ] Run payment flow in staging with real Stripe test keys
   - [ ] Verify GPU inference matches CPU results within 0.01% tolerance
   - [ ] Run full data pipeline suite (est. 2h) before release
   ```

4. **Never claim full coverage when partial.** Always be explicit about what "verified" means in context.
