---
name: linear-pr-lifecycle
description: "Keep a confirmed Linear issue associated with implementation and its GitHub PRs: mark work in progress, verify PR links, and complete the issue after verified merges. Use within idea-to-pr or PR delivery, or when asked to reconcile a merged PR with Linear. Plans and local previews stay read-only."
license: MIT
---

# Linear PR lifecycle

Keep the tracker tied to the actual work: confirmed issue -> In Progress -> linked PRs -> verified merges -> Done. Read back every change. Missing access is an explicit unfinished tracker step, not a reason to abandon independent implementation or PR work.

## Scope and authority

When explicitly invoked, or routed from an explicitly invoked `idea-to-pr`/`pr-automation` delivery, this workflow includes status changes, PR associations, and a concise progress comment on the confirmed issues being implemented. A request to reconcile a merged PR includes its completion update. Do not ask again for these scoped actions. Honor instructions such as read-only, no comments, or no tracker writes.

Planning, issue drafts, local PR previews, and description-only edits do not start work or change Linear status/comments. Description edits may preserve existing issue links; changing their relationship needs delivery or an explicit linking request. Do not merge PRs, create issues, reassign people, change projects/teams, or change team-wide automations as a side effect. Availability of a connector alone is not authorization.

## 1. Bind the issue to the work

Discover the available Linear and GitHub tools and use their current schemas. Resolve supplied issue URLs/IDs first, then existing PR issue associations and branch references. A text match or branch name is a candidate, not proof. Read the issue's full scope and acceptance criteria and compare them with the intended change.

Record a small mapping in the working brief/session: canonical issue UUID, identifier and URL; workspace/team; current state and type; repo and head branch; PR URL(s) when known; what this work covers and what remains. Re-fetch the issue by UUID for mutations. Do not update every issue mentioned in a discussion, parent, dependency, or commit history. Conflicting candidates need a focused clarification before tracker writes; continue independent work.

Read the issue's actual team statuses. Resolve In Progress to its intended `started` state and Done to its intended `completed` state, using the team's IDs. Prefer the team's exact In Progress/Done equivalents or its verified workflow mapping. If several states fit and no intended mapping is evident, leave that transition pending rather than guessing. Never copy status IDs between teams or create statuses.

## 2. Start implementation

When implementation starts on the confirmed scope, re-fetch the issue. Move an unstarted/backlog issue to the resolved In Progress state. If it is already in progress, leave it there; preserve a later review state on resumed work. Completed, canceled, duplicate, or archived issues require an explicit decision to reopen before starting a new lifecycle. Do not move them backward automatically.

Associate the work with the issue using the repo, branch, and scope in a short progress comment. Prefer the issue's suggested branch name for a new task branch when it fits repository conventions; never rename an existing branch solely for tracking. Do not claim an assignee or agent delegate changed when only a branch/comment was linked.

Keep one workflow-owned progress comment per issue and work item. Before creating it, read relevant comments and find the existing entry by exact repo/branch or PR URL and author. Update only the comment this workflow owns; preserve human comments. Include a stable marker such as `<!-- linear-pr-lifecycle: ISSUE-UUID owner/repo head-branch -->` plus readable scope, branch, PR links, verification, and remaining work. Reuse the same entry when the PR URL becomes available. If comment ownership cannot be established, leave it unchanged and report the gap.

After each write, fetch the issue/comment and verify the intended state/content. If a write times out, read before retrying; it may have succeeded. Retry only a confirmed missing operation after resolving its cause. If the result remains unknown, stop that write and report uncertainty. A rerun with current state/links/comment must be a no-op.

## 3. Link the PR with the right meaning

Have the caller include a canonical Linear URL in the PR body. Choose each issue's relationship from the actual scope:

| Coverage | Relationship |
|---|---|
| This PR completes the issue's acceptance criteria | `Fixes <Linear issue URL>` / `closes` |
| This PR implements only part of the issue | `Contributes to <Linear issue URL>` / `contributes` |
| Context, parent, dependency, or related work only | `Related to <Linear issue URL>` / `links` |

Use non-closing links while required follow-up PRs are still planned or missing. For multiple required PRs, record all repos/URLs and the acceptance criteria each covers. Only allow a closing relationship once the complete required set is published, linked, and together covers the issue; verify the team's multi-PR automation before relying on it. An incidental related PR is not a required deliverable. Never mark a broad parent Done from one child's PR.

Inspect an existing PR's typed associations before publication. If a partial-work PR was automatically linked as `closes` from its branch/title, change that exact issue relationship to `contributes` through the supported linking operation and remove conflicting closing words from the in-scope PR body/title. Preserve unrelated issue links. Read back the corrected type; merely adding a non-closing body link does not prove the old closing relationship changed. If repair is unavailable, report the unsafe closing association and do not present its merge-completion path as correct.

After PR creation/update, re-fetch the exact GitHub PR and the Linear issue/PR association. Verify both ends refer to the same repo, PR number, canonical issue, and intended relationship. Where available, use Linear's PR/diff linking operation to add or correct that typed relationship without replacing other links. A generic URL attachment or comment is useful traceability, but does not prove an automation-enabled PR association. PR comments containing magic words do not create that association.

If automatic linking has not appeared, use a supported explicit linking operation and check again. If access or linking remains unavailable, preserve the PR body link and report association as unverified; do not claim completion automation is armed. Update the existing progress comment with the verified PR URLs and remaining work.

## 4. Arrange completion after the session

A skill invocation is not a background watcher. Prefer the existing Linear GitHub integration for durable updates after the agent stops. Check available settings/evidence for the exact repository and team: GitHub integration enabled, intended PR relationship linked, and **On PR or commit merge -> the team's Done state**. Record what was actually inspected; connector access, a PR backlink, and documented defaults do not prove this setting.

If configuration is unavailable, report **merge automation unverified**, with the concrete next step: inspect `Settings > Team > Workflows & automations > Pull request and commit automations` and the GitHub integration's repository access. Do not promise a later update or silently install a webhook, scheduled task, GitHub Action, or long-running poller. Changing team-wide automation requires a separate setup request because it affects other issues.

If automation is verified, report it as configured, with completion pending merge. If the session later observes the merge, or the user invokes this skill to reconcile a merged PR, perform the checks below. Do not keep a PR-creation session open waiting for an eventual merge unless monitoring was requested.

## 5. Complete only from merge evidence

Fetch each required PR from its authoritative GitHub repository. For `gh`, use the installed interface for this shape:

```bash
gh pr view <number> --repo <owner/repo> --json url,state,mergedAt,mergeCommit,baseRefName,headRefName,headRefOid,body
```

For ordinary GitHub merges, require `state == MERGED` and a non-null `mergedAt` for every required PR, with recorded merge commit evidence when available. For a custom external merge system that closes PRs instead, require its authoritative merge record mapping this exact PR to an integration commit, and verify that commit is in the intended target's history and contains the PR's change. These are alternative evidence paths; absent either, completion stays pending. Approval, green CI, auto-merge enabled, merge queue membership, branch deletion, an author comment, or an `externally-merged` label alone is insufficient.

Re-fetch the issue, relations, linked PRs, and acceptance criteria before completion. Confirm all required work is covered and merged into the agreed target, with no unresolved acceptance criterion, required follow-up, or known revert invalidating the result. Unavailable evidence or ambiguous coverage leaves completion pending. Evaluate each issue independently when one PR mentions several.

If already in the intended completed state, skip the state write. Otherwise move the eligible issue to the resolved Done state and read it back. Preserve a concurrent cancellation/archive/reopen or changed scope; reconcile that conflict before overwriting it. Do not close parents, sibling issues, or merely related issues. Update the owned progress comment with merge URL(s), actual verification, and completion; avoid a duplicate completion comment. Report Done only after the issue's completed state is fetched successfully.

## Handoff and verification

Return the issue link, observed state, associated PRs, remaining scope, and whether merge automation is verified or still needs setup. Keep failed, unavailable, and uncertain writes distinct from successful read-back. Do not let PR success hide a failed tracker update.

For maintenance or dry-run evaluation, use [verification.md](verification.md). Validate behavior with synthetic issues/PRs; do not create live tickets or merge a real PR just to test this skill.

Current service behavior: [Linear GitHub linking and workflow automation](https://linear.app/docs/github). Recheck official documentation/current tool schemas when linking semantics or settings differ.
