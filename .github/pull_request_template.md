<!--
Title: use Conventional Commits, e.g. "feat: add event content type" or "fix(backend): reject unknown career fields".
Read CONTRIBUTING.md before opening a pull request. You must be assigned to the linked issue, with an approved
proposal, before you open it. The only exception is a trivial change that a maintainer authorised in advance.
Fill in every section. Only the groups under "Project checklist" may be deleted when they don't apply.
Ticking a box is an acknowledgement, not proof: maintainers verify each item themselves.
-->

## Issue and approval

Closes #

**Maintainer approval comment:** <!-- Link to the comment that approved your approach or, for a trivial change, the comment that authorised the exception. -->

- [ ] I am assigned to the linked issue, or a maintainer authorised this as a trivial change or approved another arrangement (linked above)

## Scope

**Scope changes since approval:** <!-- "None", or describe them and link the maintainer comment that approved them. -->

- [ ] This PR implements only the approved scope
- [ ] It contains no unrelated changes: no reformatting of untouched code, refactoring, dependency changes or edits to unrelated files

## Description

<!-- The problem, what you changed and why, and any behaviour that changes for users or API consumers. -->

**Known limitations:** <!-- Or "None". -->

## Type of change

- [ ] Bug fix
- [ ] New feature
- [ ] New content type or field (also fill in "New content type or field" below)
- [ ] Refactor (no behaviour change)
- [ ] Documentation
- [ ] Build, CI or tooling
- [ ] Breaking change (API, database or config changes that need action from users)

## Tests

<!-- Tests you added or updated, and the edge cases and regression risks they cover. -->

## Verification

<!-- The rules are in CONTRIBUTING.md, section 6. Automated checks and manual verification are separate
requirements: complete every block below that applies. Re-run and update this section after every push. -->

**Commit verified:** <!-- Output of `git rev-parse --short HEAD`. It must be the latest commit of this PR. -->

**Changed areas:** <!-- e.g. backend/, frontend/, docker-compose.yml, docs only. -->

### Automated checks

<!-- For each check you ran: the command and its actual result (e.g. the final summary lines of its output).
"Tests pass" without commands and results is not accepted. -->

```text
$ make <check>

```

Tick every line that applies; mixed changes need the union of their checks:

- [ ] I changed `backend/`: `make docker-test` passes on the commit above
- [ ] I changed `frontend/`: `make docker-check` passes on the commit above
- [ ] I changed `examples/mock-consumer/`: `make consumer-test` passes on the commit above
- [ ] I changed the `Makefile` or `.gitattributes`: all three checks pass on the commit above
- [ ] None of my changed paths triggers an automated check

### Build and Docker configuration

<!-- Dockerfiles, their .dockerignore files, docker-compose.yml, the root .env.example, or the `up`/`demo`
Makefile targets. The automated checks do not build or validate these. -->

- [ ] No build or Docker configuration changed
- [ ] Build or Docker configuration changed: `make up` built and started the affected services (observations below)
- [ ] The example website is affected: `make demo` showed the sample content (observations below)

### Shared interfaces

<!-- Admin API controllers, request/response shapes or error codes; the public API (/content-types, /content);
the content-type registry; document validation (ContentAnalyzer); editor extensions or the document format.
Passing automated checks, even all three, does not satisfy this block. Reviewers may request additional
integration verification even if you mark that no shared interface changed. -->

- [ ] No shared interface changed
- [ ] A shared interface changed: I verified the affected flow end to end with `make up` (steps and results below)
- [ ] The public API or the document format changed: I also checked the affected content with `make demo`

### Manual verification and anything not run

**Manual verification performed:** <!-- What you ran (make up, make demo, a hook, rendered docs and links), what you did and what you observed. Or "None required". -->

**Required checks or verification not run:** <!-- "None", or which one, why, and a link to the maintainer's written confirmation. -->

- [ ] For a visible change: I tried it in the running app (`make up`, then `make demo`); steps below

**How a reviewer can see it working** (and, for a fix, see the bug before it):

1.
2.
3.

**Screenshots or other evidence:** <!-- UI change: before / after screenshots. API change: a sample request and response. -->

## Review readiness

<!-- Fill in when you ask for another review; write "First review" otherwise. -->

**Changes since the previous review:**

- [ ] Every previous review point is addressed or explicitly disputed with reasoning in the PR conversation
- [ ] The verification above was re-run on the latest commit

## Project checklist

**API and compatibility**
- [ ] The public API (`/api/v1/content-types`, `/api/v1/content/...`) and the admin API (`/api/v1/posts`) keep working for existing consumers: no field, route or error code was removed or renamed
- [ ] If the API changed, `docs/api.md` describes it and the change is called out under "Type of change"

**Database**
- [ ] No schema change, or it is in a **new** Flyway migration in `backend/src/main/resources/db/migration/`; no merged migration was edited
- [ ] I checked whether existing rows stay valid (a new content type or field needs no migration)

**New content type or field** (skip if not applicable)
- [ ] Registry entry in `backend/src/main/java/io/atomity/generalcms/content/ContentTypes.java`, with its destination and required fields
- [ ] Validation covers it: required fields are enforced on publish, and a new kind of field also touches `FieldType`, `FieldValidator` and the admin form
- [ ] Tests: `ContentTypesTest` and `ContentApiTest` (add the type to `VALID_FIELDS`)
- [ ] `docs/api.md` and the content types table in the README list it, following `docs/adding-a-content-type.md`
- [ ] The existing types (news, career, docs, kb) behave exactly as before

**Code**
- [ ] The git hooks ran on my commits (enable them with `make hooks`; no `--no-verify` or `SKIP_HOOKS=1`)
- [ ] No hard-coded colours in the frontend: design tokens from `frontend/src/styles/tokens.css` only
- [ ] No secrets, tokens or personal data in code, logs or fixtures

**Docs and config**
- [ ] New environment variables are added to the matching `.env.example` file(s) and the README configuration table
- [ ] README, CONTRIBUTING or `docs/` are updated if behaviour or setup changed

## Acknowledgement

- [ ] I have read [CONTRIBUTING.md](https://github.com/atomityhq/atomity-cms/blob/main/CONTRIBUTING.md) and followed it for this pull request, and every result reported above is one I obtained myself on the stated commit
