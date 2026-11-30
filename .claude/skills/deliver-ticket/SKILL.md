---
name: deliver-ticket
description: Run the full per-ticket delivery flow (criteria, branch, build, test, PR, blind review, merge) for one Jira ticket.
---

Follow section 4 of `docs/workflow-rules.md` in order and post a one-line note per step:

1. Move the ticket to In Progress, label `stage-po`. Run the `product-owner` agent; ask the owner only for scope/legal questions.
2. `git fetch origin development` and branch `<feature|fix|chore>/<KEY>-<n>-short-description` from it.
3. Build only what the criteria ask (`stage-dev`).
4. Run the `test-engineer` agent (`stage-test`); fix code, never test expectations.
5. Self-check with the pre-merge checklist (section 8): `npm run lint`, `npm run format:check`, `npm run typecheck`, targeted tests.
6. Push, open the PR into `development` with the template filled (`stage-ci`). Do not poll CI; end the turn.
7. Run the blind `senior-reviewer` (always) and security / privacy / DB / UX reviewers only when triggered (`stage-review`).
8. Fix blocker and major findings (one commit per finding, test first); list minor ones for the owner.
9. Merge (`stage-merge`) only if CI is green, no blocking findings remain, and the owner granted merge delegation; pin the head SHA.
10. Move the ticket to Done and remove the stage label.
