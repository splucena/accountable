# Git commands for this repo

Two remotes are set up:

| Remote   | Repo                    | Use it to                                  |
|----------|-------------------------|--------------------------------------------|
| `fork`   | `splucena/accountable`  | push and pull your own work                |
| `origin` | `ed-donner/accountable` | pull Ed's changes and his `weekNdayN-end` branches. Never push here |

Check them any time with `git remote -v`.

## Everyday: save and push your work

```
git status                      # see what changed
git add -A                      # stage everything (or: git add <file>)
git commit -m "Short message"   # commit
git push                        # push the current branch to fork
```

`main` already tracks `fork/main`, so plain `git push` and `git pull` go to your fork.

## Work on a new branch

Each change gets its own branch, merged into `main` when it's done.

```
git checkout main
git checkout -b mvp             # create the branch and move onto it
# ...work and commit...
git push -u fork mvp            # first push of a new branch; after that, just `git push`
```

Merge it into `main` when finished:

```
git checkout main
git merge mvp
git push
```

## Pull your own changes from your fork

For example, on another computer, or after merging a PR on GitHub:

```
git checkout main
git pull                        # same as: git pull fork main
```

## Pull Ed's latest changes into your main

```
git status                      # first, deal with any local changes:
git stash                       #   set them aside (bring back with: git stash pop)
#   or: git add -A && git commit -m "My changes"

git checkout main
git pull --no-rebase origin main   # merge Ed's main into yours
npm install                     # in case dependencies changed
uv sync
git push                        # send the merged result to your fork
```

If there are conflicts:

```
git status                      # lists the conflicted files
git checkout --ours <file>      # keep your version (usual for your docs/ files)
# or edit the file: keep the right lines, delete the <<<<<<< ======= >>>>>>> markers
git add <file>
git commit                      # finishes the merge
git merge --abort               # or: give up and go back to before the pull
```

If `git push` is refused because your fork's `main` has commits you don't, pull Ed's changes as above first, then push again.

## Look at Ed's finished builds

```
git fetch origin
git branch -r                   # list Ed's branches, e.g. origin/week1day3-end
git checkout week1day3-end      # make a local copy to look around
git checkout main               # back to your work
```

After switching branches, run `npm install` and `uv sync`.

## Share with the course (pull request to Ed's repo)

A sharing PR starts from Ed's latest `main` and contains only your `community_contributions/<folder>/` (Markdown only, at most 5 files, no deleted lines). Details are in `course/for_agents/AGENT_GIT_GUIDE.md`.

```
git stash                       # if you have uncommitted changes
git fetch origin
git checkout -b share-week1day3 origin/main
# add your files under community_contributions/<folder>/
git add community_contributions/<folder>
git commit -m "Share the Week 1 Day 3 documents"
git push -u fork share-week1day3
gh pr create --repo ed-donner/accountable --base main --head splucena:share-week1day3
git checkout main               # back to your work
git stash pop                   # if you stashed
```

## Handy extras

```
git log --oneline -10           # recent commits
git diff                        # unstaged changes
git commit --amend -m "Better message"   # fix the last commit's message (before pushing)
git restore <file>              # throw away changes to a file
gh repo view --web              # open your fork in the browser
```

Notes for this course: use `git checkout`, not `git switch`.
