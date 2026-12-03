# Output Contracts

Use consistent machine-readable artifacts when a workflow creates durable records.

## Finding

- `id`: stable within the report.
- `title`: concise issue statement.
- `severity`: critical/high/medium/low/info.
- `status`: open/accepted/resolved/false-positive.
- `evidence`: exact paths, lines, URLs, logs, or measurements.
- `impact`: affected users/assets/workflows.
- `recommendation`: specific action.
- `verification`: how to confirm the remediation.
- `confidence`: high/medium/low.

## Task

- `id`, `title`, `description`, `owner`, `dependencies`, `scope`, `acceptanceCriteria`, `verification`, `status`, `blockers`.

## Decision

- `id`, `date`, `status`, `context`, `decision`, `alternatives`, `consequences`, `approver`.

## Agent result

- `agent`, `task`, `status`, `summary`, `pathsInspected`, `filesChanged`, `checksRun`, `results`, `assumptions`, `blockers`, `residualRisks`, `nextStep`.

Do not store secrets, raw credentials, or unnecessary personal data in these artifacts.
