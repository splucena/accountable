# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. For every cache, snapshot or value kept between requests, ask what else can change the thing it copies (another request, tab or process) and whether the code would act on it once it's out of date. AGENTS.md lists the mistakes reviews have caught more than once; check for each.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches and `plan.md` say, with nothing missing and nothing extra. `plan.md` is the one in the change's folder, `docs/changes/<branch name>/`.
- **Described by the spec:** flag any code, new or changed, whose behavior `docs/spec.md` and the area files in `docs/specs/` don't describe. Either the spec needs updating on the branch or the code shouldn't be there. Also flag an area file the change affects but leaves out of date, and a change to `docs/spec.md`'s summary or index that no longer matches the area files.
- **Follows STANDARDS.md:** the change follows the coding standards in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
