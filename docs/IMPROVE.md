# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Record the review's findings and fixes under "Review fixes" in `docs/STATUS.md`, so the next round can compare against them.
2. Find the mistakes that have now happened twice. Compare this change's against AGENTS.md's "Mistakes reviews have caught more than once", the bugs listed in `docs/STATUS.md`, and earlier changes' `Deploy: review fixes` commits (`git log --grep "review fixes"`). Count mistakes of the same kind, not only the same bug.
3. For each one, add the correction to that list in AGENTS.md and, if the reviewer should look for it, to docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
4. Remove anything out of date, including text the review fixes made wrong: docstrings, `docs/specs/`, `docs/STATUS.md` and the change's `plan.md`.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
