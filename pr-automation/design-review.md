# Design review before PR delivery

Review the complete intended diff and its requirements before producing the final diagram, screenshots, and description. This is a focused design review of the change, not a separate full-repository audit or permission ceremony. Reuse a current review from the calling workflow, checking any later delta.

## What to check

- **Behavior and scope:** Does the change solve the concrete scenario and meet its acceptance criteria? Trace one success path and the meaningful failure/boundary cases. Identify any unmet requirement or accidental expansion.
- **Structure and contracts:** Is ownership clear? Does the solution fit existing patterns? Check affected callers, persisted data, compatibility, retries, and error behavior where relevant. Explain any simpler viable approach that materially improves the result.
- **User experience for UI changes:** Run or preview the actual affected flow where available. Check layout and hierarchy, labels, loading/empty/error/success states, keyboard/focus behavior, and relevant narrow/wide viewports. Distinguish an inspected mockup from an exercised application.
- **Verification:** Tie the important claims to focused tests, manual interactions, and visual evidence at the reviewed head. Missing runtime access means that part of the review is unverified.

Record the reviewed base/head (and scoped pending diff), findings, fixes or remaining limitations, and the evidence. Keep the record in the working brief/session; add only decision-relevant findings to the PR. Do not invent a numerical design score or claim a specialist reviewed it when the agent did the review itself.

In deliver mode, fix task-introduced blockers within the authorized scope and rerun affected checks. A consequential product choice returns to the user while independent work continues. If a blocker remains, preserve a concrete local draft; publish with known blockers only when the user requests that draft. In describe/preview mode, report findings without changing code or expanding the request.

## Turn the review into evidence

After the review, follow [diagrams.md](diagrams.md) to show the actual final flow. For UI/visual work, capture relevant screenshots of the running application and include rendered previews when they help explain the design. A diagram or generated mockup does not substitute for an app screenshot.

Use synthetic data, crop to relevant app content, and inspect each actual image for readability and accidental sensitive content. Label it **Application screenshot**, **Design preview**, or **Flow diagram** as appropriate. Include before/after only when both are actually captured and the comparison helps. Do not manufacture a before state or use AI-generated imagery as validation evidence.

Keep source/images in task-local artifact storage. Attach through the authenticated, reviewer-accessible route in diagrams.md and verify the exact published URL opens with the intended audience. Do not send screenshots to mermaid.ink; that renderer accepts sanitized diagram source only. If capture or upload fails, preserve available artifacts and state the specific limitation in the PR/handoff. Never substitute a local path or localhost URL for a reviewer-accessible attachment.

Before publishing, compare the review, diagram, screenshots, and validation with the final diff. Refresh affected evidence after code or base/head changes; a filename or old successful render is not proof that it still describes the change. Keep an unchanged, still-current image on repeat runs instead of uploading duplicates.

## Delivery checks

- Design review is tied to the final change; blocking findings are resolved or explicitly disclosed for a requested draft.
- Requested diagram has editable source and a visually inspected render, or an honest limitation.
- UI changes have inspected application screenshots and useful previews, or a concrete capture/access limitation.
- Checks describe actual results at the relevant revision; pending CI remains pending.
- Published images open for reviewers and the fetched PR preserves manual notes and issue links.
- When Linear applies, the issue binding, state, PR relationship, and merge-completion path have been checked through `linear-pr-lifecycle`.
