---
name: gizmo-crosscheck
description: "Get a critical-issues-only review from the other model family, then apply confirmed fixes within the current task. Claude Code uses Codex Astra/max or Sol/max; Codex uses Claude. Supports plans and implementation, with one fix pass and one final re-review."
license: MIT
---

# Gizmo Crosscheck

Ask the other model family to review a plan or implementation. The calling agent owns the work: evaluate the findings, fix confirmed critical issues, and verify the result. Respect review-only and plan-only requests.

Requires Node.js >=22.18 and already authenticated Codex and Claude Code CLIs.

## Route the review

Use the family that authored the artifact, which can differ from the current host:

| Author | Reviewer | Default |
|---|---|---|
| Claude | Codex | Astra, `max` reasoning; `--model sol` selects Sol |
| Codex | Claude Code | Claude's configured model and effort; optionally pass `--model opus --effort max` |

The Codex model IDs come from `codex.astra` and `codex.sol` in `~/.agents/models.json` when that file exists. Otherwise the helper uses `gpt-6.3-astra` and `gpt-6.2-sol`. A file it cannot read as JSON, or an ID that is not a model name, stops the review.

The helper uses the installed CLIs and their existing authentication. Do not copy credentials, switch accounts, silently substitute a model, or install dependencies during a review. If `GIZMO_CROSSCHECK_ACTIVE=1`, this is already a reviewer session: do not invoke another review.

## Prepare one checkpoint

Choose `plan` before implementation or `code` after implementation and targeted verification. Keep a separate run directory outside the repo for each task/checkpoint. Reuse that directory for its final re-review; do not create another directory to evade the limit.

Write a UTF-8 review packet in a temporary file containing:

- The original task, acceptance criteria, and relevant project constraints.
- For a plan: the actual proposed plan and the files or contracts it depends on.
- For code: the exact scope and base, actual staged/unstaged diff, task-relevant untracked files, and actual verification results. Include the agreed plan when useful. Identify unrelated existing work so it is excluded.

Use only task-relevant, sanitized material. Exclude secrets, credential files, private transcripts, and customer data. The reviewer can inspect relevant workspace files. Claude receives file-reading tools only; Codex runs in a read-only sandbox with hooks, apps, plugins, and delegation disabled. Neither reviewer should run builds, make edits, or launch another model. The primary runs any checks that require writes.

```bash
# Claude-authored plan or code -> Astra/max
node <skill-dir>/scripts/review.ts --author claude --stage plan \
  --root /path/to/repo --packet /tmp/task-plan.txt --out /tmp/task-crosscheck-plan

# Select Sol/max for a Claude-authored implementation
node <skill-dir>/scripts/review.ts --author claude --stage code --model sol \
  --root /path/to/repo --packet /tmp/task-code.txt --out /tmp/task-crosscheck-code

# Codex-authored implementation -> Claude's configured model and effort
node <skill-dir>/scripts/review.ts --author codex --stage code \
  --root /path/to/repo --packet /tmp/other-task-code.txt --out /tmp/other-task-crosscheck-code
```

Replace `<skill-dir>` with this installed skill's absolute path. CLI details and the output contract live in [the launcher](scripts/review.ts) and [the response schema](report.schema.json). Run the launcher with `--help` for options. Each call has a ten-minute timeout and makes one review invocation, with no launcher retries.

## Critical issues only

Report only a demonstrated blocker: a crash or unusable core path, material data loss/corruption, exploitable security failure, build/deployment failure, or a direct contradiction of a central acceptance criterion that makes the requested change unusable. Require a specific location, triggering condition, and concrete evidence of impact.

Ignore style, naming, formatting, cleanup, preferences, optional refactors, minor bugs, missing tests alone, speculative edge cases, and unrelated pre-existing problems. Future implementation or test execution is not a gap in a plan review. In code reviews, the reviewer's inability to rerun tests is expected; use the primary's actual verification evidence. Never upgrade a nitpick to critical to justify another round. An empty findings list is a useful result.

## Apply findings and stop

1. Read the structured report. Verify each reported critical issue against the actual task and code. Reject unsupported or out-of-scope claims with a short reason; do not implement every suggestion mechanically.
2. Make **one fix pass** for confirmed critical issues within the already authorized task. For a plan checkpoint, revise the plan only. Run the relevant verification after code changes.
3. If anything was fixed, update the packet with the changes, verification, and dispositions, and run the helper **once more with the same arguments and run directory**. It rechecks the original blockers and critical regressions caused by their fixes.
4. Stop. There are at most **two reviewer invocations per checkpoint**, enforced on disk by the launcher. On the final review, report remaining blockers; do not start another fix/review loop. If no critical issues are found, continue the primary task immediately. An incomplete review is a reported limitation, not approval and not a reason for an automatic retry.

Give a concise handoff: reviewer/model/effort, confirmed critical fixes and verification, remaining blockers or review gaps, and the report path. This skill does not authorize commits, publishing, deployments, or tracker changes. It adds no automatic hooks or background watcher.
