# Context Maintenance Rules

When modifying code, check whether related context documents need updating.

## Code-Change-to-Context-Update Mapping

| Code Change | Context Document | Update Trigger |
|---|---|---|
| New module/package added | `context/architecture.md` | Always |
| Module boundary changed | `context/architecture.md` | Always |
| New coding pattern introduced | `context/conventions.md` | When it becomes a pattern (used 2+ times) |
| Service dependency added/removed | `context/services.yml` | Always |
| API endpoint added/changed | `context/architecture.md` | Always |
| Database schema changed | `context/architecture.md` | When it affects component relationships |
| New test pattern established | `context/conventions.md` | When it should be followed by future code |

## Process

1. After implementing changes, review the mapping table above
2. For each matching trigger, check if the context document is still accurate
3. Update stale documents in the same commit or a follow-up commit
4. The review agent will flag stale context documents during code review
