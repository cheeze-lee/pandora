# Evaluate Harness

Assess whether an existing test harness adequately covers code changes.

## Process

1. **Read the harness workflow** (`.github/workflows/verify-harness-{area}.yml`)
2. **Compare against changes:** Does the harness test the new/modified behavior?
3. **Check services:** Are service dependencies still correct?
4. **Assess fixtures:** Do test fixtures cover the new scenarios?
5. **Identify gaps:** What new behavior is not tested?

## Evaluation Checklist

- [ ] Happy path covered for new functionality
- [ ] Error handling paths tested
- [ ] Edge cases considered
- [ ] Service dependencies match current requirements
- [ ] Fixtures are realistic and representative
- [ ] No stale test cases that no longer apply

## Decisions

- **No changes needed:** Harness already covers the changes
- **Update needed:** Harness needs additional test cases or service updates
- **Supplement needed:** A new harness should be created for uncovered areas
