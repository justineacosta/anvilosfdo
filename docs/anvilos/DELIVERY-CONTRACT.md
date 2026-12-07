# Delivery Intelligence Contract: how it is enforced

The full text of the ten questions, what each must cover, and the §3.1 enforcement rules live in the canonical skill reference: [plugins/anvilos-core/skills/delivery-orchestrator/references/contract.md](../../plugins/anvilos-core/skills/delivery-orchestrator/references/contract.md). This page summarizes **what the engine enforces** for each question.

| Q | Question | Report | Enforced by the engine |
|---|---|---|---|
| Q01 | What needs to be delivered? | `q01-scope.md` | Scope gate refused until answered and a requirement exists; requirements are baselined at approval |
| Q02 | Why does it need to be delivered? | `q02-context.md` | Scope gate refused until answered (required for standard and large; optional for small) |
| Q03 | What will be affected? | `q03-impact.md` | Implementation and architecture gates need it; `impact --write` adds facts |
| Q04 | Which capabilities should do the work? | `q04-capabilities.md` | Implementation gate refuses owners the registry can't find |
| Q05 | How should the work be coordinated? | `q05-coordination.md` | Implementation gate refuses cycles and missing dependencies; task start refuses unsafe overlaps |
| Q06 | What can go wrong? | `q06-risks.md` | Implementation gate needs a risk or a "no material risks" statement when Q06 is required; unmitigated high or critical risks block readiness |
| Q07 | How will we prove it works? | `q07-verification.md` | Task completion needs passing, current evidence; the tests gate is computed from executed evidence |
| Q08 | Is it safe to release? | `q08-readiness.md` | **Computed only** by `quality readiness`; manual answers refused; release gate needs APPROVED or APPROVED WITH WARNINGS |
| Q09 | Can we recover if something fails? | `q09-recovery.md` | Required for large deliveries or db/data layers; release gate refused until answered; the report states that destructive migrations are not assumed reversible |
| Q10 | How can the next delivery be better? | `q10-retrospective.md` | `delivery complete` refused until answered or explicitly deferred with a reason |

**Proportionality.** Small deliveries may answer with an inline `--summary`; standard and large deliveries need a report file. **Staleness.** When an approved change request increments the scope version, every earlier answer and gate approval becomes stale and must be refreshed.
