---
name: capture-patterns
description: "Turn patterns introduced in recent changes into documented, enforced best practices. Use when asked 'what patterns were introduced', to capture or record best practices or conventions, to update the instructions after a refactor, or to add a new lint rule for a convention."
---

# Capture patterns

Harvest conventions from recent work and add them to `.github/instructions/`, enforcing with lint where possible.

## Steps

1. **Collect evidence.**
   - Changes: `git diff <base>...HEAD` and `git status` (uncommitted and new files included).
   - If the user supplied a session or issue, read it. Look hardest at **corrections**: "new rule", "don't like", "instead", "no, ..." - these are the strongest signal of a convention.
2. **List candidate patterns.** A pattern is something a future change should repeat: a naming rule, folder shape, dependency direction, error-handling approach, React idiom, accessibility rule, tooling step. Drop one-offs, bug fixes and anything already covered.
3. **Check existing guidance.** Read the relevant file in `.github/instructions/` and `AGENTS.md`. Classify each candidate as **new**, **amendment** (refines an existing rule), or **conflict** (contradicts one). Show conflicts to the user and let them decide.
4. **Decide how to enforce each one.** Prefer, in order: compiler setting, ESLint rule in `eslint.config.mjs`, then prose. If lintable, write the rule, prove it fires on a throwaway violating file, delete that file, and run `npm run lint` on the real code. Fix violations in existing code, or record the exception with a reason.
5. **Propose, then write.** Present the proposed entries grouped by topic file and get approval before editing. Entries use: **Rule** - why. `Enforced:` what fails. Keep each to one to three lines and include a short example only if the rule is not obvious. Put the entry under the topic whose `applyTo` covers the files it concerns; add a new topic file only when no existing one fits.
6. **Keep the index current.** If a topic file was added or its scope changed, update `AGENTS.md` (the top rules list stays to the few that apply everywhere). Verify each file's `applyTo` glob matches real paths and the `description` contains the words someone would use when asking.
7. **Report** what was added, what was enforced by lint versus prose, and any conflicts left open.

## Rules for writing entries

- State the rule, the reason, and how it is enforced. No history ("we changed X to Y").
- Mark rules as **Established** or **Adopt** when the code does not follow them yet.
- Do not repeat a rule in two files; link instead.
- Do not add practices that were not actually introduced or confirmed by the user.
