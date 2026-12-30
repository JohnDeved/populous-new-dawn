# Working on Populous: Stonehead

The goal is a small, fast codebase that plays exactly like the original. Read [PLAN.md](PLAN.md) first. It holds the owner's decisions, the C++ rules and the current phase. If this page and the plan disagree, the plan wins.

## Before you start

- **One owner per system.** Work in your own branch and your own copy of the repo. Do not edit files that belong to someone else's system. Ask the lead.
- Check `git status` first. Never reset, clean or overwrite work that is not yours.
- Stay inside your task. If you find an unrelated problem, search the issues and open a short one if it is missing.

## While you work

- **No repairs in converted C.** Whoever has to change a function in `engine/converted/` writes it as clean C++ first and deletes the C file, as [engine/STYLE.md](engine/STYLE.md) says. The clean version is proven against the original, and then changed. Only names and the comment with the address may be corrected in the C.
- **Clean C++ is always proven.** Whoever writes or changes a function in C++ runs `prove.py` on it, without being asked. If it DIFFERS, he settles it in the same pull request: it is repaired, or explained in the table of `engine/README.md`. [engine/STYLE.md](engine/STYLE.md) says how, and "Compare" on GitHub lets nothing else through. The pull request names what is proven, explained and open.
- **Plain English** in code, comments, pull requests and docs. Short sentences, no hype, no project history.
- Emulator, build, browser and speed runs share this machine's 4 cores. Run one of them at a time, and stop only what you started.
- Never commit the original program file. Check the hash of every game file or tool you download.

## Before a merge

1. `pnpm run check` passes. It is the one check, and it stays fast.
2. **The judge is not worse** (from phase 3 on). Every mission matches the original for at least as many turns as before. Never weaken the judge to pass.
3. The change deletes what it replaces.
4. **One independent review.** Someone who did not write the change compares it with the original and tries to break it. A repair goes back to the same reviewer.

The lead merges. Nobody pushes to `main` directly. **Every commit on `main` goes to prod by itself** once its build and tests pass, so try the change on its preview address first.

Say plainly what you ran and what you did not run. A failed or skipped check is reported as such. The pull request says what changed and why, which original functions it covers, the judge before and after, what was deleted, what was not checked and who reviewed it. Add a picture when something looks different. No evidence folders, receipts, status files, claims or votes.

## After a merge

- **The branch on GitHub must go.** GitHub deletes it with the merge. Look whether it is gone, also the branches below it in a stack, and delete what is left. A branch without a pull request goes as soon as its work is in `main` or given up.
- **The issues must be right.** Close what the change has settled, and correct what it has changed in others. Write `Fixes #1` in the pull request, and GitHub closes issue 1 by itself.

## Only with the owner's approval

- Starting the workflow "Prod" by hand, which moves prod back to an older version.
- Deleting a branch with work that is not in `main`, or rewriting history.
- Passwords, paid services and new GitHub workflows.
- Starting the next phase, or changing a decision in the plan.
