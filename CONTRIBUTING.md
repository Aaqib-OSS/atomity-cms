# Contributing

Thanks for helping out! By taking part you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
You never need access to Atomity systems: everything runs locally from this repository.

This document is the authoritative contribution policy for this repository. The README gives a short
summary; if the two ever differ, this document applies. Internship candidates and regular contributors
follow the same rules.

**How to read this policy:** "must" and "must not" mark mandatory requirements. Anything that is only a
recommendation is labelled **Recommended**.

## Workflow

Every contribution follows this lifecycle: proposal, approval, assignment, then implementation.

```text
find an issue ──► check existing work ──► submit a proposal ──► maintainer review ──► approval + assignment
                                                                                               │
     merge ◄── final verification ◄── review and revisions ◄── pull request ◄── implementation ┘
```

Three steps that are often confused are separate:

> **Registration of interest ≠ proposal approval ≠ issue assignment.**
>
> A comment saying you are interested reserves nothing. An approved proposal settles the scope. Only an
> explicit assignment by a maintainer authorises you to start implementing.

**You must not begin implementation until a maintainer has explicitly approved your proposed approach and
assigned the issue to you.** This applies to existing issues and to issues you open yourself, and to every
kind of work: bug fixes, features, documentation, tests and refactoring. The only exception for
contributors is a [trivial change](#trivial-change-exception) that a maintainer has authorised in advance.
Maintainers themselves work under [maintainer authority](#maintainer-authority).

## 1. Before choosing an issue

Before you propose work on an issue, you must:

1. Read the entire discussion on the issue, including every maintainer comment. Maintainer comments can
   narrow, change or close the scope.
2. Check whether the issue is assigned, and whether another contributor has already submitted a proposal or
   received approval.
3. Check the pull requests linked to the issue.

You don't need to search the whole repository. If you come across a related issue or pull request that
matters for your proposal, mention it. Maintainers check for duplicate or overlapping work before they assign
an issue.

Rules that follow from these checks:

- **An unassigned issue is not automatically available.** Proposals may be under evaluation, or the
  maintainers may be keeping the issue open for more proposals.
- **The first comment does not reserve an issue.** Issues are not assigned first come, first served.
- **Opening an issue does not reserve it either.** A proposal from the person who opened the issue is
  evaluated in the same way as any other.
- If an issue has an assignee, an approved proposal or work already underway, you must not begin
  implementation. If you believe a substantially different approach deserves consideration, or you want
  to ask for the issue to be reassigned, raise it with the maintainers in the issue and wait for their
  decision (see [Ownership of an assigned issue](#ownership-of-an-assigned-issue)).

**Recommended:** start with issues labelled `good first issue` or `help wanted`.

## 2. Registering interest and submitting a proposal

A comment expressing interest is only a registration of interest. It is not an assignment and not
permission to begin work. To be considered, you must post a structured proposal as a comment on the issue.
Keep it concise and in your own words: a straightforward bug fix usually needs only a few sentences per
section, while a larger or architectural change may need more detail.

Every proposal must contain these three sections:

```markdown
**Problem as I understand it:** <What is wrong or missing, and what needs to change.>

**Proposed approach:** <What you intend to do, and why you believe it addresses the problem.>

**Testing and verification plan:** <Briefly, how you would check that the change works.>

I will not start implementing until a maintainer approves this proposal and assigns the issue to me.
```

Add any of the following only when it is genuinely relevant:

- **Related work:** issues or pull requests that overlap with or affect your proposal.
- **Code locations:** files or components you have actually investigated. You don't need to identify exact
  files or lines before approval and assignment.
- **Technical considerations:** important design trade-offs, risks or edge cases.
- **Out of scope:** anything you will deliberately leave unchanged, where that might otherwise be unclear.
- **Assumptions, dependencies or open questions.**
- **Detailed testing:** a fuller list of test cases, for changes whose verification is not straightforward.

Maintainers judge a proposal by its substance, not by how many sections it fills or how many files it
lists. A good proposal shows that you understand the problem, explains why your approach addresses it,
names the important technical considerations you have identified, and says how you would verify the
result. State only what you have checked, and be ready to explain anything you write.

Rules for proposals:

- You may clarify your proposal, or revise your approach in response to feedback. Post the clarification or
  revision as a new comment and say what changed.
- You may submit a materially different alternative for consideration, whether the existing proposal is
  yours or another contributor's. Explain how it differs and why the difference matters.
- You must not duplicate an existing proposal, yours or anyone else's, without adding meaningful technical
  value.
- If you open a new issue (bug report or feature request) and want to implement it yourself, post your
  proposal as a comment on that issue. The same approval and assignment rules apply.
- Use the bug report or feature request form to open an issue. For a security vulnerability, never open an
  issue: follow [SECURITY.md](SECURITY.md) and report it privately.

## 3. Maintainer review, approval and assignment

Maintainers evaluate proposals on technical suitability, scope, maintainability, the testing approach and
the project's requirements, not on the order in which comments were posted. Maintainers may:

- ask you to clarify or revise your proposal;
- select one proposal over another;
- decline a proposal;
- keep the issue open for further proposals;
- reserve an issue, or withdraw it, based on project priorities.

When a proposal is accepted, a maintainer posts an **approval comment** in the issue and **assigns the
issue** to the contributor. The approval comment, together with the proposal it approves, defines the
agreed implementation scope. Both are required: an approval without an assignment, or an assignment without
an approved approach, does not authorise implementation.

### Ownership of an assigned issue

Only the assigned contributor is authorised to implement an assigned issue, unless a maintainer explicitly
permits collaboration or parallel work in the issue. Once an issue is assigned, other contributors must not:

- implement the same task independently;
- open a competing pull request;
- take over the assigned contributor's work;
- treat an issue that looks inactive as permission to start competing work. Inactivity is handled by the
  maintainers (see section 8).

Reassignment:

- You may ask a maintainer, in the issue, to reassign an issue to you; explain why. If you are assigned,
  you may give up the assignment at any time, and you must say so in the issue as soon as you know you
  cannot continue.
- Only maintainers decide whether an assignment is transferred.
- Until a maintainer explicitly assigns the issue to you, you must not begin implementing another
  contributor's assigned work.

A pull request opened without the required approval and assignment may be redirected to the proposal step
or closed without review, at the maintainers' discretion.

### Trivial-change exception

A maintainer may authorise a trivial change to be submitted directly, without a proposal or an
assignment. Only these qualify:

- corrections of typographical errors;
- fixes of broken documentation links;
- minor documentation clarifications that do not change documented behaviour, commands or this policy.

The exception never covers behaviour changes, feature work, bug fixes that change code, refactoring,
architectural changes or dependency changes, unless a maintainer explicitly authorises that in writing.

To use it, describe the change in an issue (the documentation issue form fits most cases) and ask for the
exception. Open the pull request only after a maintainer has authorised the exception in a comment, and
link that comment in the pull request. Without that authorisation, the normal process applies.

### Maintainer authority

Maintainers may initiate, assign, reassign and authorise work without going through the contributor
proposal and assignment process, and may grant the exceptions described in this document. This authority
does not lower the standard of the work: changes made by maintainers stay within the scope they set, are
verified with the checks in section 6, and go through review like any other change.

## 4. Implementation rules and approved scope

The approved proposal and the maintainer's approval comment define what you may implement. You must:

- implement only what was approved;
- not include unrelated refactoring, formatting churn (including reformatting lines you did not otherwise
  change), dependency changes or architectural changes;
- not change unrelated files because you noticed other improvements. Report those findings separately, in
  a new issue or in the issue discussion;
- get a maintainer's approval in the issue discussion before expanding or changing the scope. If your
  approach has to change during implementation, explain why in the issue and wait for confirmation.

One pull request addresses one approved issue, unless a maintainer explicitly approves otherwise in the
issue.

Follow the [conventions](#conventions) below and [docs/architecture.md](docs/architecture.md).

## 5. Pull request requirements

### Mechanics

1. Fork the repository, clone your fork, then branch from `main`: `feat/<short-name>`, `fix/<short-name>`,
   `chore/<short-name>` or `docs/<short-name>`, e.g. `git checkout -b fix/head-on-public-routes`.
2. Set up locally (see [Setup](#setup)) and run `make install` (`make hooks` is enough for backend-only
   work) so the git hooks are active.
3. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages and for the pull
   request title, e.g. `fix: allow HEAD on public GET routes`.
4. Push the branch to your fork and open the pull request against `main` of `atomityhq/atomity-cms`.

### Content

A pull request must:

- be opened by the contributor assigned to the issue, unless a maintainer explicitly approved another
  arrangement in the issue (an authorised trivial change counts as one);
- reference the issue with a closing keyword, e.g. `Closes #52`;
- link the maintainer's scope-approval comment, or, for an authorised
  [trivial change](#trivial-change-exception), the comment that authorised the exception;
- explain the problem and the implementation, and describe any behaviour that changes;
- include tests for new behaviour and for the regression risks of the change;
- state any known limitations;
- list the verification commands you ran and their actual results, for the exact commit under review (see
  section 6);
- stay within the approved scope.

Fill in every section of the [pull request template](.github/pull_request_template.md). Ticking a
checklist item is an acknowledgement, not proof: maintainers verify compliance themselves, and a ticked
item that turns out to be untrue is treated as described in section 10.

## 6. Testing and verification

What you must verify depends on the paths your pull request changes. Verification has two kinds of
requirement, and you must satisfy every one that applies:

- **Automated checks**: `make docker-test`, `make docker-check` and `make consumer-test`. Each runs in
  Docker on one directory only (see [Tests](README.md#tests) in the README).
- **Manual verification**: building and running the stack with `make up`, and the example website with
  `make demo`, for changes the automated checks cannot see.

A mandatory check or manual verification may be skipped only with a maintainer's written confirmation in
the issue or pull request.

### Automated checks

| Your pull request changes | Mandatory automated checks | What the check runs |
|---|---|---|
| Anything under `backend/` | `make docker-test` | Backend tests (Gradle, with Testcontainers) on `backend/` only |
| Anything under `frontend/` | `make docker-check` | Frontend lint, type check, tests and production build on `frontend/` only |
| Anything under `examples/mock-consumer/` | `make consumer-test` | Renderer tests of the example website, on `examples/mock-consumer/` only |
| The `Makefile` | All three checks | The checks themselves are defined there |
| `.gitattributes` | All three checks | It controls how every file is checked out |
| `.github/workflows/` or `.github/scripts/` (the CI definition) | All three checks | A change to CI must exercise the checks it runs |

**Mixed changes:** every row that matches applies, and you must run the union of their checks. A pull
request that changes `backend/` and `frontend/` must pass both `make docker-test` and `make docker-check`.

With a local toolchain, `make test` runs the backend tests and `make check` runs the backend tests plus the
frontend checks; report them in place of the matching Docker commands.

### Automated checks in GitHub Actions

The **CI** workflow (`.github/workflows/ci.yml`) runs the automated checks in the table above on every
pull request to `main`, choosing them from the paths you changed. Check the results on your pull request
and fix any failure before you ask for review.

- **`CI / required`** summarises the automated checks: it passes only if every check your change needs
  passed.
- A pull request that changes none of the paths in the table (for example documentation only) runs no
  component checks, and `CI / required` still passes. The manual verification below still applies.
- For build and Docker configuration, a separate **compose (advisory)** check builds and starts the stack.
  It does not affect `CI / required`; explain any failure in the pull request.
- CI does not replace the manual verification below, in particular for shared interfaces, nor review and
  approval. GitHub does not yet block merging on a failed check; the requirements in this section apply
  regardless.

### Build and Docker configuration

None of the automated checks builds a Docker image or reads the Compose file: each runs a stock image
against its directory. They do not validate the files below. Changes to them require **`make up`**, which
builds and starts the stack, and you must confirm that the affected services start:

- `backend/Dockerfile`, `frontend/Dockerfile` or `examples/mock-consumer/Dockerfile`;
- the `.dockerignore` file next to any of these Dockerfiles;
- `docker-compose.yml`;
- the root `.env.example`.

If the change affects the example website (the `mock-consumer` service or its Dockerfile), you must also
run **`make demo`** and confirm that the example website shows the sample content.

A Dockerfile or `.dockerignore` inside `backend/`, `frontend/` or `examples/mock-consumer/` also matches
that directory's row in the automated-checks table, so it requires **both** the matching automated check
**and** `make up` (plus `make demo` for the example website).

A `Makefile` change requires all three automated checks. In addition, changes to the `up` target or its
dependencies require `make up`. Changes to the `demo` target or its dependencies require `make demo`. If
both targets or their dependencies are affected, run both.

### Shared interfaces and cross-component changes

Each automated check sees only its own directory, so the automated checks cannot establish that the
backend, the admin UI and the example website still work together. Passing all three does not replace
this integration verification.

These changes require **manual end-to-end verification with `make up`**: exercise the affected flow in the
running admin UI, or against the running API, and describe what you did and observed:

- admin API controllers, request or response shapes, or error codes shared between the backend and the
  frontend (e.g. `backend/src/main/java/io/atomity/generalcms/*/controller/` and `dto/`, and
  `frontend/src/types/` and the feature `api.ts` files);
- public API changes involving `/content-types` or `/content` (e.g. `content/controller/ContentController.java`);
- the content-type registry (`content/ContentTypes.java`);
- document validation (`post/service/ContentAnalyzer.java`);
- editor extensions or the document format (e.g. `frontend/src/modules/content/extensions.ts`, and
  `examples/mock-consumer/render.mjs`, which renders that format).

For public API or document-format changes, you must also run **`make demo`** and check the affected
content on the example website.

This verification is in addition to the union of automated checks for the directories you changed, never
instead of it.

Contributors must identify whether their changes affect a shared interface, even when the changed files are
confined to a single component. Reviewers are responsible for verifying this classification and requesting
additional integration testing when necessary.

### Other paths

These paths are not covered by any automated check. Verify them as follows, and describe in the pull
request what you did:

| Your pull request changes | Required verification |
|---|---|
| `.githooks/` | Run the changed hook by hand (e.g. make a commit or push that exercises it) and report the outcome |
| Documentation (`*.md`, `docs/`), `.github/` (other than the CI definition), `.editorconfig`, `LICENSE` | Inspect the rendered output, open every link you changed, and check that it is consistent with the related documents |
| Any other path that matches no row above | Describe the verification you performed and why it is sufficient |

### Changes you can see

For changes you can see in the admin UI or the example website, you must also try them in the running app
(`make up`, then `make demo` for sample content of every type), and describe the steps in the pull
request.

### Reporting

- Run the checks on the final commit of your pull request, not on an earlier local version.
- In the pull request, give the commit SHA the checks ran on (`git rev-parse --short HEAD`), each command
  and its actual result, e.g. the final summary lines of its output. "Tests pass" without the commands and
  results is not acceptable.
- For manual verification (`make up`, `make demo`, end-to-end checks, hooks), describe what you did and
  what you observed. "Checked manually" without details is not acceptable.
- If a required check or manual verification was not done, say which one and why, and link the
  maintainer's written confirmation that allowed you to skip it.
- After every push in response to review feedback, re-run the relevant checks and report the new results
  with the new commit SHA.
- Never report a result you did not obtain yourself on that commit: fabricated, assumed or copied results
  are a serious procedural violation (see section 10).

The git hooks re-run checks for the parts you staged; do not bypass them with `--no-verify` or
`SKIP_HOOKS=1`. A passing hook does not replace the checks above.

## 7. Review feedback and revisions

You must respond to every review point. For each requested change, either:

- implement it and explain what changed; or
- explain why you disagree, with technical reasoning.

Silently ignoring a review comment is not acceptable.

Before you request another review, you must:

1. address or explicitly dispute every outstanding review point;
2. push the changes to the same branch;
3. re-run the relevant checks (section 6);
4. post the results, with the new commit SHA;
5. summarise what changed since the previous review.

Do not request re-review while known blocking feedback is unresolved. A maintainer merges the pull request
once the review is complete.

## 8. Communication and inactivity

You must tell the maintainers promptly, in the issue or the pull request, if you:

- cannot meet an agreed deadline or need more time;
- are blocked;
- intend to stop working on the issue;
- need to change the approved implementation.

### Meaningful progress updates

A meaningful update is a comment in the issue or pull request that communicates at least one of:

- work completed;
- the current implementation status;
- a blocker;
- an expected completion date;
- a decision to discontinue the contribution.

Pushing commits to the pull request branch also counts when a comment describes them. You do not need to
post updates on a schedule, and comments that only repeat your interest do not count: post an update when
you have one of the items above to report, and always reply to a reminder.

### Inactivity

Default periods, counted in calendar days:

| Situation | After 7 days without a meaningful update | After the reminder, 3 more days without a response |
|---|---|---|
| Assigned issue, no pull request yet (counted from the assignment or your last meaningful update) | A maintainer posts an explicit reminder | A maintainer may withdraw the assignment and reopen the issue for proposals |
| Open pull request with unanswered review feedback (counted from the latest maintainer review or your last meaningful update) | A maintainer posts an explicit reminder | A maintainer may withdraw the assignment and close the pull request |

- **You always receive an explicit reminder before an assignment is withdrawn or a pull request is closed
  for inactivity.** The reminder states the date by which you must respond. It is your final opportunity
  to respond; a reply with a meaningful update, or a request for more time, is enough.
- Withdrawal and closure are maintainer decisions, never automatic. After the final date, a maintainer
  may also extend the deadline instead.
- Time spent waiting for maintainer input does not count as inactivity: while your question, proposal
  revision or review request is waiting for a maintainer's answer, the period does not run.
- A deadline agreed in the issue or pull request takes precedence over these defaults.
- Maintainers may set a shorter timeline for an urgent task, but must state it explicitly in the issue.

## 9. Assignment withdrawal and contribution rejection

A maintainer may withdraw an assignment when:

- you ask to be unassigned, or say you cannot continue;
- the inactivity periods in section 8 have passed, including the final date given in the reminder;
- a procedural violation warrants it (section 10);
- project priorities change. In that case the maintainer explains the reason in the issue.

A maintainer may close a pull request, with a short explanation, when it:

- was opened without the required approval and assignment, or without an authorised trivial-change
  exception (it may instead be redirected to the proposal step);
- competes with work assigned to another contributor;
- goes beyond the approved scope and is not brought back within it after review;
- remains unresolved after the inactivity periods in section 8, including the final date given in the
  reminder;
- misrepresents its verification results.

When an assignment is withdrawn, the issue reopens for new proposals. A closed pull request or a withdrawn
assignment does not by itself prevent you from proposing for other issues; restrictions on future
assignments are only applied as described in section 10.

## 10. Contributor accountability and fair enforcement

This section governs workflow and project participation. Community behaviour is governed by the
[Code of Conduct](CODE_OF_CONDUCT.md), which this policy does not replace.

**Technical shortcomings** are normal parts of review, not misconduct: bugs, incorrect implementation,
incomplete tests, weak technical reasoning, missed edge cases. They are handled through review feedback and
a reasonable opportunity to revise.

**Procedural violations** include:

- starting implementation without approval and assignment;
- submitting competing work after being told another contributor owns the issue;
- ignoring explicit scope restrictions;
- repeatedly failing to respond to review feedback;
- ignoring a communicated deadline without an update;
- claiming verification that was not done;
- repeatedly disregarding the instructions in this document.

Consequences are proportionate:

1. **First occurrence, or the rule was unclear:** a maintainer clarifies the requirement and gives you the
   opportunity to correct the situation.
2. **Repeated after explicit clarification:** a formal warning that cites the rule and the earlier
   occurrence.
3. **Serious or repeated disregard:** the assignment is withdrawn, the conflicting pull request is closed
   where appropriate, and you are excluded from that task.
4. **Persistent disregard across several tasks:** maintainers may restrict your future assignments.

A serious case, such as deliberately misrepresenting test results or knowingly taking over assigned work,
may lead directly to step 3 or 4 without earlier warnings.

Maintainers enforce this policy fairly:

- No rule is enforced retroactively: a rule applies only if it was documented in this file, or communicated
  to you explicitly, at the time.
- Ordinary technical mistakes are never treated as misconduct.
- Behaviour that a maintainer previously accepted or praised is not later counted as a violation.
- A warning cites the exact rule (section of this document, or the comment that communicated it) and uses
  your exact GitHub username.
- The policy is applied consistently to every contributor.

## Setup

Follow [Quick start](README.md#quick-start-docker) in the README. For work on the apps themselves see
[Local development](README.md#local-development-without-containers-for-the-apps).

## Git hooks

`make install` (or `make hooks`) enables the hooks in `.githooks/`:

| Hook | When | What it checks |
|------|------|----------------|
| `pre-commit` | `git commit` | No `.env` files, private keys, conflict markers or files over 5 MB. Staged frontend files: ESLint, type check and production build. Staged backend files: `gradle build`, compile and tests (needs Docker running). |
| `pre-push` | `git push` | Refuses direct pushes to `main` and re-checks outgoing commits for `.env` files, private keys and conflict markers. |

## Conventions

Read [docs/architecture.md](docs/architecture.md) first. In short:

**Backend**
- Group code by feature, with `controller/ dto/ entity/ repository/ service/` inside.
- DTOs are Java records with Bean Validation annotations; every response uses `ApiResponse`.
- Schema changes go in a **new** Flyway migration (`V{n}__description.sql`); never edit a merged one.
- A new content type is a registry entry, not a migration: see [docs/adding-a-content-type.md](docs/adding-a-content-type.md).
- Never log secrets or personal data.

**Frontend**
- Colors, radii and fonts come from `src/styles/tokens.css`: no raw hex values in components.
- Server-only environment variables never get the `NEXT_PUBLIC_` prefix.
- One `api.ts` per feature, one function per backend endpoint; keep logic that can be tested out of components.

**Do not**
- Add a dependency on Atomity production services, credentials or infrastructure.
- Commit `.env` files or real secrets (the values in `.env.example` are local-only defaults).

## Reporting bugs and ideas

Open an issue and pick the form that fits: bug report, feature request, documentation issue, or
question/discussion. The issue chooser also offers a form for public, non-sensitive security hardening topics.
Opening an issue does not assign it to you: to implement it yourself, follow sections 1 to 3.

For a security vulnerability, never open an issue: follow [SECURITY.md](SECURITY.md) and report it privately.

## Ideas for a first contribution

The ideas below are not tasks. Before any of them can be worked on, it needs an issue (open a feature
request), an approved proposal and an assignment, as described in sections 1 to 3.

- A new content type (follow [docs/adding-a-content-type.md](docs/adding-a-content-type.md)).
- A new field type (a list of strings for `affectedVersions`, for example).
- Better Tiptap rendering in `examples/mock-consumer` (tables, images with captions).
- Search on the admin list by field values.
