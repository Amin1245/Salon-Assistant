## Ticket
<!-- Link to the Jira ticket. The PR title must contain the ticket key. -->

## What changed
<!-- Plain language. -->

## How it was tested
<!-- Commands run and their result; new tests added. -->

## Review checklist
- [ ] Branch is `<type>/<KEY>-<n>-...` and targets `development`
- [ ] Does exactly what the acceptance criteria say, no more
- [ ] New logic has tests that fail without the change
- [ ] No existing test modified, skipped or deleted (or owner approved with `tests-change-approved`)
- [ ] No secrets or real personal data; new env vars in `.env.example` with empty value
- [ ] Every query scoped by `shopId`; admin routes check the session
- [ ] Money in integer minor units; untrusted data validated at runtime
- [ ] User-facing text translated (da, en); no hard-coded shop data, locale or colours
- [ ] Old clients and the running site keep working (expand, migrate, contract)
- [ ] GDPR impact noted; personal-data changes flagged for privacy review
- [ ] Reviews: senior (always), security / privacy / DB / UX when triggered
