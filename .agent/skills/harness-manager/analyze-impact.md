# Analyze Impact

Determine which test harnesses are affected by code changes.

## Process

1. **Read the git diff** to identify changed files and functions
2. **Map to feature areas:** Group changes by logical feature (auth, payment, etc.)
3. **Check existing harnesses:** List all `verify-harness-*.yml` files
4. **Match coverage:** For each feature area, identify which harnesses cover it
5. **Identify gaps:** Flag feature areas with no harness coverage

## Output

Produce a coverage map:

| Feature Area | Changed Files | Existing Harness | Coverage Status |
|---|---|---|---|
| auth | src/auth/*.ts | verify-harness-auth.yml | Covered |
| payment | src/payment/*.ts | (none) | Gap |

## Tips

- Look at import chains to find indirect impacts
- Check for shared utilities that multiple features depend on
- Consider infrastructure changes (DB migrations, config changes)
