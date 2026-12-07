#!/usr/bin/env bash
# Delete planning docs that the Curriculum v3 docs (docs/curriculum/) fully supersede.
# Written 7 Dec 2026. Reasons are listed in docs/curriculum/MASTER_PLAN.md § 8 ("Deleted on 7 Dec 2026").
#
# Usage (from the repo root):
#   bash scripts/delete_stale_docs.sh          # dry run: shows what would happen, changes nothing
#   bash scripts/delete_stale_docs.sh --yes    # git-tracked files: `git rm` (recoverable from history)
#   bash scripts/delete_stale_docs.sh --yes --include-untracked
#                                             # also `rm` files git does not track (NOT recoverable)
set -euo pipefail

cd "$(dirname "$0")/.."

FILES=(
  PLAN.md
  MASTER_PLAN.md
  BUILD_TRACKER.md
  DESIGN_AND_CURRICULUM_PLAN.md
  APEXCALIBER_FULL_TRANSFORMATION_PLAN.md
  APEXCALIBER_ALL_CITADELS_RESEARCH_PROMPT.md
  APEXCALIBER_MASTER_RESEARCH_AND_CURRICULUM_PROMPT.md
  AI_ENGINEER_MASTERY_BLUEPRINT.md
  docs/SPEC.md
  docs/CITADEL_MASTER_SPEC.md
  docs/GPT6_PLAN_REVIEW.md
  docs/RFC_MASTER_PEDAGOGICAL_SPEC_ALL_CITADELS.md
  docs/RFC_W17_HTTP_LIFECYCLE_SPEC.md
  docs/BEGINNER_SYLLABUS_REBUILD_REVIEW.md
  docs/BEGINNER_FIRST_PRODUCT_AND_CURRICULUM_PLAN.md
  docs/PHASE1_LEARNING_GRAPH_IMPLEMENTATION.md
  docs/PHASE2_BEGINNER_ROUTES_IMPLEMENTATION.md
  docs/PHASE3_COORDINATION_AND_STORAGE_IMPLEMENTATION.md
  docs/rfc/W37_PROMPT_OPTIMIZER.md
  docs/rfc/W38_RESUME_GRILL.md
)

APPLY=false
UNTRACKED=false
for arg in "$@"; do
  case "$arg" in
    --yes) APPLY=true ;;
    --include-untracked) UNTRACKED=true ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Not inside a git work tree; refusing to run." >&2
  exit 1
fi

if [ -n "$(git status --porcelain --untracked-files=no -- "${FILES[@]}" 2>/dev/null)" ]; then
  echo "Note: some of these files have uncommitted changes (see 'git status'). Commit or stash first if you want them in history." >&2
fi

tracked=(); untracked=(); missing=()
for f in "${FILES[@]}"; do
  if [ ! -e "$f" ]; then
    missing+=("$f")
  elif git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
    tracked+=("$f")
  else
    untracked+=("$f")
  fi
done

echo "Tracked (git rm):        ${#tracked[@]}";   printf '  %s\n' "${tracked[@]:-}"
echo "Untracked (needs flag):  ${#untracked[@]}"; printf '  %s\n' "${untracked[@]:-}"
echo "Already gone:            ${#missing[@]}";   printf '  %s\n' "${missing[@]:-}"

if ! $APPLY; then
  echo; echo "Dry run only. Re-run with --yes to delete."
  exit 0
fi

if [ ${#tracked[@]} -gt 0 ]; then
  git rm -q -- "${tracked[@]}"
  echo "git rm done for ${#tracked[@]} file(s). Commit when ready, e.g.:"
  echo "  git commit -m 'docs: remove planning docs superseded by docs/curriculum (v3)'"
fi

if [ ${#untracked[@]} -gt 0 ]; then
  if $UNTRACKED; then
    rm -f -- "${untracked[@]}"
    echo "Removed ${#untracked[@]} untracked file(s) (not recoverable)."
  else
    echo "Skipped ${#untracked[@]} untracked file(s); add --include-untracked to remove them."
  fi
fi
