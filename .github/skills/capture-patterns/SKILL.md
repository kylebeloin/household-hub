---
name: capture-patterns
description: "Turn patterns introduced in recent changes into documented, enforced best practices, and turn commands and scratch tests run during agent sessions into scripts, tasks and real tests. Use when asked 'what patterns were introduced', to capture or record best practices or conventions, to update the instructions after a refactor, to add a new lint rule for a convention, or to codify commands or tests from a session."
---

# Capture patterns

Harvest conventions from recent work and add them to `.github/instructions/`, enforcing with lint where possible. Also harvest the commands and scratch tests run during sessions and turn the recurring ones into root scripts, VS Code tasks and real tests.

## Steps

1. **Collect evidence.**
   - Changes: `git diff <base>...HEAD` and `git status` (uncommitted and new files included).
   - If the user supplied a session or issue, read it. Look hardest at **corrections**: "new rule", "don't like", "instead", "no, ..." - these are the strongest signal of a convention.
   - Session commands and scratch code. Commands never appear in the diff, so read them from the session history: query the session store for shell tool calls on this repository (time-bounded, e.g. the branch's lifetime), or use the current conversation. Include inline test code (`node -e`, heredocs, `curl` probes, temporary test files).
2. **List candidate patterns.** A pattern is something a future change should repeat: a naming rule, folder shape, dependency direction, error-handling approach, React idiom, accessibility rule, tooling step. Drop one-offs, bug fixes and anything already covered.
3. **List candidate commands and tests.** Sort each session command or piece of scratch code into one of:
   - **covered** - already a root `npm run` script. If the agent ran it by hand anyway, the docs may need to point at it.
   - **codify** - chained, bespoke flags, container `exec`, environment setup such as `nvm use`, or rerun after failures.
   - **promote** - scratch test code that checked real behaviour.
   - **one-off** - exploration, `git`, reads. Drop these.

   Check candidates against the root `package.json` and `.vscode/tasks.json`.
4. **Check existing guidance.** Read the relevant file in `.github/instructions/` and `AGENTS.md`. Classify each pattern as **new**, **amendment** (refines an existing rule), or **conflict** (contradicts one). Show conflicts to the user and let them decide.
5. **Decide how to enforce each one.**
   - Patterns: prefer, in order, a compiler setting, an ESLint rule in `eslint.config.mjs`, then prose. If lintable, write the rule, prove it fires on a throwaway violating file, delete that file, and run `npm run lint` on the real code. Fix violations in existing code, or record the exception with a reason.
   - **codify** commands: a root script that passes arguments through, with multi-step logic in `scripts/*.mjs` through `compose.mjs` (see the tooling instructions), plus a `Household Hub: …` task in `.vscode/tasks.json` and, if debugging helps, a launch configuration. Make steps idempotent (e.g. `seed -- --if-missing`) so the script is safe to rerun.
   - **promote** tests: a proper test in the matching suite (`{module}.test.ts`, `backend/tests`, `e2e/tests`) that fails without the behaviour it covers.
6. **Propose, then write.** Present the proposed entries, scripts, tasks and tests, grouped by file, and get approval before editing. Entries use: **Rule** - why. `Enforced:` what fails. Keep each to one to three lines and include a short example only if the rule is not obvious. Put the entry under the topic whose `applyTo` covers the files it concerns; add a new topic file only when no existing one fits.
7. **Keep the index current.** If a topic file was added or its scope changed, or a script was added, update `AGENTS.md`; the top rules list stays to the few that apply everywhere. Document new scripts in the README too. Verify each file's `applyTo` glob matches real paths and the `description` contains the words someone would use when asking.
8. **Report** what was added, what was enforced by lint versus prose, which commands became scripts or tasks, which tests were promoted, and any conflicts left open.

## Rules for writing entries

- State the rule, the reason, and how it is enforced. No history ("we changed X to Y").
- Mark rules as **Established** or **Adopt** when the code does not follow them yet.
- Do not repeat a rule in two files; link instead.
- Do not add practices that were not actually introduced or confirmed by the user.
