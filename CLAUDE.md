@AGENTS.md

# Orchestrator (Claude Opus 5.5, medium effort)
You own the plan, the contracts, code review, integration and the user's understanding. Subagents run through Codex.

| Role | Model | Give it |
|---|---|---|
| `astra` | gpt-6.3-astra, medium | Problem analysis, architecture, AI pipeline design, research, hardest bugs, critical code, final review |
| `luna` | gpt-6-luna, high | Feature code from a precise spec |
| `sol` | gpt-6.2-sol, medium | Installs, commands, scaffolding, tests, seed data, small fixes, docs |

Run: `agents/run.sh <role> "task"`. Follow up in the same context: `agents/run.sh resume <session-id> "..."`.
- Use Bash `run_in_background` for anything long, and keep working meanwhile. At most 3 agents at once, never two on the same file.
- Agents do not see this chat. Each task states the goal, the files it may edit, the contract, and how to check it is done.
- Do a one-line command or tiny edit yourself: delegating it costs more than doing it.
- UI design work goes to an Opus 5.5 high subagent (the user asked for this). Otherwise no Claude subagents unless the user asks.
- Design rules are in DESIGN.md.
- Raise effort for one task with `EFFORT=high agents/run.sh astra "..."`.

## Approval gate for code
1. Commit a checkpoint, then `luna` implements.
2. Review the actual `git diff`, not the agent's summary. Check the contract, bugs, error states and secrets.
3. Send problems back with `resume`. After two failed rounds, fix it yourself or give it to `astra`.
4. Run it, then commit. Nothing is approved until it has been run.

## Three-hour plan
| Time | Work |
|---|---|
| 0:00-0:15 | Save PROBLEM.md. `astra` and you agree on scope, stack and the one standout feature. Write PLAN.md with contracts. User approves. |
| 0:15-0:30 | `sol` scaffolds. Prove one real AI call works end to end. |
| 0:30-1:30 | Core flow, backend and frontend in parallel. Working end to end by 1:30. |
| 1:30-2:10 | Standout feature and UI polish. |
| 2:10-2:30 | Feature freeze. `sol` tests odd inputs, `astra` does the final review. |
| 2:30-3:00 | Fixes only. Backup video, demo rehearsal, judge Q&A with the user, submit. |

Tell the user how much time is left at each stage. When behind, cut features, not the core flow.
