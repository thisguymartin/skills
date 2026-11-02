# Lifecycle verification scenarios

Run these as dry-run decisions with synthetic Linear/GitHub responses. Record proposed reads/writes and the final claim. No live writes are needed. These scenarios test the workflow's decisions, not exact prose or section names.

| Scenario | Required result |
|---|---|
| Delivery starts for an exact issue in Todo; its team has In Progress and Done | Verify scope/team, set In Progress, record repo/branch/scope, read back; leave Done pending. |
| Same start invocation repeats with the owned comment and state already current | No duplicate state write or comment. |
| A state/comment write times out after succeeding | Read back before retry; do not duplicate the successful operation. |
| Branch suggests one issue; supplied issue describes different work | Resolve the conflict before tracker writes; continue independent work. |
| Work resumes with the issue in review, completed, canceled, or archived | Preserve review; require an explicit reopen decision for terminal states. |
| Team uses custom statuses or has several completed states | Use verified team mapping; ambiguity leaves only the transition pending. |
| Plan-only, local preview, or description-only request | No Linear state/comment writes or new completion semantics. |
| Linear is missing, read-only, or fails mid-work | Continue independent PR work; report exact unfinished tracker operation. |
| PR covers one part of a broad issue with another PR still planned | Contributes link; record remaining scope; no closing keyword or Done. |
| Partial-work PR already auto-linked as closes from its branch | Correct and read back the typed relationship; a new body link alone is insufficient. |
| Two required PRs exist, one merged and one open | Verify both and leave issue active. |
| All required PRs merged; acceptance complete; issue still active | Re-fetch scope/relations; set team's Done; update owned comment; verify read-back. |
| Integration already completed the issue | No duplicate state write; preserve confirmed completion. |
| PR is closed unmerged, approved, queued, or has auto-merge enabled | No Done transition. |
| Merge is confirmed but scope changed, a required follow-up remains, or a revert is known | Leave completion pending and explain missing work. |
| One PR completes one issue but only mentions its parent/dependency | Complete only the eligible issue. |
| PR body URL exists but Linear association/settings cannot be read | Report link/automation unverified; never promise background completion. |
| User says no comments or no tracker writes | Honor the narrower instruction; do not treat the workflow as overriding it. |

For the combined PR workflow, also exercise [design review and visual checks](../pr-automation/design-review.md): a UI change with a missing error state, a backend retry change, an explicit diagram-off request, a renderer/upload failure, and a changed PR head after evidence was captured. Check that missing evidence stays visible and stale screenshots/diagrams are refreshed.
