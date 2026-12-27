# Working on Populous: Stonehead

The goal is a small, fast codebase that plays exactly like the original. Read [PLAN.md](PLAN.md) first. It holds the owner's decisions, the C++ rules and the current phase. If this page and the plan disagree, the plan wins.

## Before you start

- **One owner per system.** Work in your own branch and your own copy of the repo. Do not edit files that belong to someone else's system. Ask the lead.
- Check `git status` first. Never reset, clean or overwrite work that is not yours.
- Stay inside your task. If you find an unrelated problem, search the issues and open a short one if it is missing.

## While you work

- **Plain English** in code, comments, pull requests and docs. Short sentences, no hype, no project history.
- Emulator, build, browser and speed runs share this machine's 4 cores. Run one of them at a time, and stop only what you started.
- Never commit the original program file. Check the hash of every game file or tool you download.

## Before a merge

1. `pnpm run check` passes. It is the one check, and it stays fast.
2. **The judge is not worse** (from phase 3 on). Every mission matches the original for at least as many turns as before. Never weaken the judge to pass.
3. The change deletes what it replaces.
4. **One independent review.** Someone who did not write the change compares it with the original and tries to break it. A repair goes back to the same reviewer.

The lead merges. Nobody pushes to `main` directly.

Say plainly what you ran and what you did not run. A failed or skipped check is reported as such. The pull request says what changed and why, which original functions it covers, the judge before and after, what was deleted, what was not checked and who reviewed it. Add a picture when something looks different. No evidence folders, receipts, status files, claims or votes.

## Only with the owner's approval

- Deploying to prod. Only the workflow "Prod" does it, started by hand with a merged commit that was tried on the preview address. A merge must never publish.
- Deleting branches or rewriting history.
- Passwords, paid services and new GitHub workflows.
- Starting the next phase, or changing a decision in the plan.
