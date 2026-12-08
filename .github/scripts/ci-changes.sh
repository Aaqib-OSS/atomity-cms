#!/usr/bin/env bash
# Decides which CI jobs a change needs (CONTRIBUTING.md, section 6). Used by the "changes" job of
# .github/workflows/ci.yml.
#
# Usage:
#   bash .github/scripts/ci-changes.sh           In CI: list the changed files for the event, then classify.
#   bash .github/scripts/ci-changes.sh --stdin   Classify NUL-separated paths read from stdin (local testing).
#
# CI inputs (environment): EVENT_NAME, PR_BASE_SHA, PR_HEAD_SHA, PUSH_BEFORE_SHA, PUSH_AFTER_SHA.
#
# Outputs, written to $GITHUB_OUTPUT (or stdout when it is unset): backend, frontend, consumer,
# compose, demo, shared, docs_only. Only these booleans are written there: file names come from the
# pull request and must never reach $GITHUB_OUTPUT. They appear only in the escaped job summary.
set -euo pipefail

backend=false
frontend=false
consumer=false
compose=false
demo=false
shared=false
run_all_reason=""
changed_count=0
shared_paths=()
manual_paths=()

component_checks() { backend=true; frontend=true; consumer=true; }

# Shared interfaces (CONTRIBUTING.md, "Shared interfaces and cross-component changes"). Matching files
# run the union of the component checks that consume the interface; manual end-to-end verification
# is still required and is flagged by the "required" job.
J=backend/src/main/java/io/atomity/generalcms

classify() {
  local path=$1

  case $path in
    # The CI definition itself: exercise every check, including the advisory Compose job.
    .github/workflows/* | .github/scripts/* | Makefile)
      component_checks; compose=true; demo=true; return ;;
    .gitattributes)
      component_checks; return ;;
    # Read by `make up` / `make demo` (README Quick start copies .env.example to .env).
    docker-compose.yml | .env.example)
      compose=true; demo=true; return ;;
  esac

  case $path in
    backend/*) backend=true ;;
    frontend/*) frontend=true ;;
    examples/mock-consumer/*) consumer=true ;;
    *) manual_paths+=("$path") ;;
  esac

  case $path in
    backend/Dockerfile | backend/.dockerignore | frontend/Dockerfile | frontend/.dockerignore)
      compose=true ;;
    # server.mjs, seed.mjs and package.json are not exercised by `make consumer-test` (it only tests
    # render.mjs); only the demo stage runs them.
    examples/mock-consumer/Dockerfile | examples/mock-consumer/.dockerignore | \
    examples/mock-consumer/server.mjs | examples/mock-consumer/seed.mjs | examples/mock-consumer/package.json)
      compose=true; demo=true ;;
  esac

  case $path in
    # Public API (/content-types, /content), the content-type registry, document validation, the
    # shared response and error envelope, route security, and the document format: backend, admin UI
    # and example website all depend on these.
    $J/content/controller/* | $J/content/dto/* | $J/auth/config/SecurityConfig.java | \
    $J/content/ContentTypes.java | $J/content/ContentTypeDefinition.java | \
    $J/content/FieldDefinition.java | $J/content/FieldType.java | \
    $J/post/service/ContentAnalyzer.java | \
    $J/shared/ApiError.java | $J/shared/ApiException.java | $J/shared/ApiResponse.java | \
    $J/shared/GlobalExceptionHandler.java | $J/shared/PageMeta.java | \
    frontend/src/modules/content/extensions.ts | examples/mock-consumer/render.mjs)
      shared=true; shared_paths+=("$path"); component_checks ;;
    # Admin API between the backend and the admin UI: controllers, request/response shapes, the
    # frontend's API types, clients, error mapping and the proxy routes to the backend.
    $J/*/controller/* | $J/*/dto/* | \
    frontend/src/types/* | frontend/src/lib/api-client.ts | frontend/src/modules/*/api.ts | \
    frontend/src/modules/content/errors.ts | frontend/src/app/api/*)
      shared=true; shared_paths+=("$path"); backend=true; frontend=true ;;
  esac
}

is_sha() { [[ $1 =~ ^[0-9a-f]{40}$ ]]; }
is_commit() { is_sha "$1" && git cat-file -e "$1^{commit}" 2>/dev/null; }

range=""
if [[ ${1:-} == "--stdin" ]]; then
  range="(paths from stdin)"
  while IFS= read -r -d '' path; do
    changed_count=$((changed_count + 1)); classify "$path"
  done
else
  case ${EVENT_NAME:-} in
    pull_request)
      if is_commit "${PR_BASE_SHA:-}" && is_commit "${PR_HEAD_SHA:-}"; then
        range="$PR_BASE_SHA...$PR_HEAD_SHA"   # three dots: changes since the merge base
      else
        run_all_reason="pull request base or head commit not available"
      fi ;;
    push)
      if [[ ${PUSH_BEFORE_SHA:-} =~ ^0+$ || -z ${PUSH_BEFORE_SHA:-} ]]; then
        run_all_reason="first push (no previous commit)"
      elif is_commit "$PUSH_BEFORE_SHA" && is_commit "${PUSH_AFTER_SHA:-}"; then
        range="$PUSH_BEFORE_SHA..$PUSH_AFTER_SHA"
      else
        run_all_reason="previous commit not available (e.g. force push)"
      fi ;;
    workflow_dispatch)
      run_all_reason="manual run" ;;
    *)
      run_all_reason="unexpected event '${EVENT_NAME:-}'" ;;
  esac

  if [[ -n $range ]]; then
    # --no-renames lists a renamed file under both its old and new path. -z keeps unusual names intact.
    names=$(mktemp)
    if git diff --name-only --no-renames -z "$range" >"$names"; then
      while IFS= read -r -d '' path; do
        changed_count=$((changed_count + 1)); classify "$path"
      done <"$names"
    else
      run_all_reason="git diff failed"
    fi
    rm -f "$names"
  fi
fi

if [[ -n $run_all_reason ]]; then
  component_checks; compose=true; demo=true
fi
[[ $demo == true ]] && compose=true

docs_only=false
if [[ -z $run_all_reason && $backend == false && $frontend == false && $consumer == false && $compose == false ]]; then
  docs_only=true
fi

outputs="backend=$backend
frontend=$frontend
consumer=$consumer
compose=$compose
demo=$demo
shared=$shared
docs_only=$docs_only"
if [[ -n ${GITHUB_OUTPUT:-} ]]; then
  printf '%s\n' "$outputs" >>"$GITHUB_OUTPUT"
else
  printf '%s\n' "$outputs"
fi

# Job summary. Paths are escaped so a crafted file name cannot break out of the code span.
escape() { local s=${1//$'\n'/?}; s=${s//$'\r'/?}; s=${s//\`/\'}; printf '%s' "$s"; }
summary() {
  echo "### Change detection"
  echo
  if [[ -n $run_all_reason ]]; then
    echo "All checks run: $(escape "$run_all_reason")."
  else
    echo "Compared \`$(escape "$range")\`: $changed_count changed file(s)."
  fi
  echo
  echo "| Check | Runs |"
  echo "|---|---|"
  echo "| \`make docker-test\` | $backend |"
  echo "| \`make docker-check\` | $frontend |"
  echo "| \`make consumer-test\` | $consumer |"
  echo "| Compose startup, \`make up\` (advisory) | $compose |"
  echo "| \`make demo\` (advisory) | $demo |"
  if [[ $shared == true ]]; then
    echo
    echo "**Shared interface changed.** Manual end-to-end verification with \`make up\` (and \`make demo\` for the public API or the document format) is still required; see CONTRIBUTING.md, section 6. Files:"
    local i
    for i in "${!shared_paths[@]}"; do
      [[ $i -ge 50 ]] && { echo "- …"; break; }
      echo "- \`$(escape "${shared_paths[$i]}")\`"
    done
  fi
  if [[ ${#manual_paths[@]} -gt 0 ]]; then
    echo
    echo "No automated check covers these files; verify them as CONTRIBUTING.md, section 6 (\"Other paths\") describes:"
    local i
    for i in "${!manual_paths[@]}"; do
      [[ $i -ge 50 ]] && { echo "- …"; break; }
      echo "- \`$(escape "${manual_paths[$i]}")\`"
    done
  fi
}
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  summary >>"$GITHUB_STEP_SUMMARY"
elif [[ -n ${CI_CHANGES_SUMMARY:-} ]]; then
  summary
fi
