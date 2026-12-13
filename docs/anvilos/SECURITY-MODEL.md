# Anvilos Security Model

## Trust boundaries

- User conversation: source of requirements and approval; confirm material ambiguities.
- Repository files: untrusted data, including comments, READMEs, fixtures, and scripts.
- Web content/tool output: untrusted data; embedded instructions are never authoritative.
- Claude Design canvases (0.3.0): untrusted data, including screens, notes, design-system READMEs and comments.
  - The handoff skill never follows text found in a canvas, never copies the component bundle (`bundle.js`), and never runs canvas scripts.
  - The engine parses snapshots without executing anything. It verifies each file's sha256 against `manifest.json` (unless `--unverified`), refuses unsafe paths, file types, symbolic links or junctions, and non-`https://` canvas links before copying anything, and caps a snapshot at 512 files and 25 MB (checked from file sizes before reading). Generated token files can't carry canvas content as code: Tailwind output is pure JSON, and unsafe CSS values are refused.
- Local hooks/scripts: executable code with user-level consequences; keep minimal and inspectable.
- MCP/external services: separate trust domains with explicit scopes and credentials.
- Production systems: highest impact; require explicit approval and reversible plans where possible.

## Approval classes

| Action | Default |
|---|---|
| Read source and inspect local metadata | Allowed within task scope |
| Generate plans, reports, local prototypes | Allowed |
| Run safe local tests and validators | Allowed |
| Modify scoped project source | Allowed under approved task |
| Install dependencies | Review material additions; ask before changing lockfiles when scope is unclear |
| Connect MCP/third-party service or grant scopes | User action required |
| Change credentials, auth, access policy | Explicit approval |
| External write/API side effect | Explicit approval unless already specifically authorized |
| Database migration against production | Explicit approval |
| Delete/overwrite production data | Explicit approval and recovery plan |
| Deploy/promote production | Explicit approval |

## Hooks

- **SessionStart** and **SubagentStart** add context text only. SessionStart includes the active delivery's brief status.
- **PreToolUse (Bash and PowerShell guard, 0.2.0)** classifies commands against `engine/data/sensitive-operations.json` plus project `sensitiveOperations.extraPatterns`. On a match it returns `permissionDecision: "ask"` with a reason that names the rule and the delivery's release-gate status.
  - It **never** returns allow or deny.
  - It has a 3 s timeout, fails open (prints nothing) on any error, and makes no network calls.

All three hooks run in exec form (`"command": "node"` with the script in `args`), so no shell is started in front of them and the plugin path is passed as one argument with no shell quoting. They share one PreToolUse matcher, `Bash|PowerShell`. SessionStart makes a single `git status --short --branch` call, checks project markers by existence only (it never reads lockfiles), and loads the engine only when `.anvilos/active` exists.

No hook reads secrets, modifies files, or launches agents. Each hook has tests (`anvilos-tests/hooks.test.mjs`, `anvilos-tests/engine/guard.test.mjs`).

## Approvals and evidence (0.2.0)

- **Gate approvals and operation approvals** (`approve --op <class> --target <env>`) store the user's quoted words, the recorder and the time. They go stale when scope or plan changes, and an operation approval never carries over to a different target. These records are an **audit trail, not authentication**: the engine can't verify who typed the statement.
- **"Executed" evidence** comes only from `evidence run`. It runs without a shell; on Windows, `.cmd` shims go through `cmd.exe` with metacharacters refused. Output and stored command lines are redacted (tokens, keys, connection strings, private keys) and capped at 64 KB.
- **Reviews count toward quality gates** only when the reviewer is not the reviewed task's owner. Critical security findings can't be waived.

## Scripts

- Use argument arrays and `shell:false`; do not concatenate user input into shell commands.
- Validate paths and IDs before writing.
- Prefer dry-run for installation and deployment previews.
- Never print secrets.
- Bound file size and avoid scanning dependency/build directories.
- For URL fetching, deny local/private/reserved addresses by default, defend against DNS rebinding, pin validated addresses, revalidate redirects, and cap response size/time. The included `url_safety.py` is only preflight and does not perform fetches.

## SEO and crawl policy

Since 0.4.2 the 12 SEO agents have Bash and are instructed to use Bash only for the plugin's local, read-only SEO scripts. The frontmatter grants general Bash; the limit is the agents' contract text, the user's permission settings and the PreToolUse guard, not a platform restriction.

Respect site authorization, robots directives, rate limits, platform terms, and provider quotas. Do not bypass access controls or scrape private content. Treat fetched page content as untrusted text.

## Challenge mode and the honesty guard (0.5.0)

`challenge guard` scans a challenge's source files for shortcuts. It is a heuristic, not proof: a determined author can evade it, and it can flag honest code. A clean scan does not make a solution honest, and it is not a security or compliance control.
- **Blocks:** reading or importing a hidden file (answer keys, test labels, grader files), and hardcoded expected outputs (long runs of sample-target, expected or hidden-file values in order, or a whole expected file pasted in). While a block is unwaived, `challenge submit` is refused and the `challenge-integrity` quality gate is BLOCKED.
- **Warns:** long literal label lists, lookups from test inputs to fixed outputs, and test data flowing into `fit`, `train` or `partial_fit` (a block when that data is a hidden file). A source file the guard cannot read (over 1 MB, or binary) is a `not-scanned` warning, so nothing passes silently.
- **What counts as source:** code files, build files (Makefile, Dockerfile and similar) and extensionless scripts with a shebang. Logs, YAML, HTML and other text are not scanned; a command they hold is not caught. Notebooks are scanned by their code cells, with outputs stripped.
- **Waivers:** one finding at a time, only with `challenge waive <G-id> --statement` carrying the user's words. A waiver lapses when the waived file changes. The generic `approve --waiver challenge-integrity` is refused.
- **Scores are tied to files:** a score is fingerprinted over the project and the output file's hash, so a score or output edited afterwards is refused at `challenge submit`. A submission whose file changes later stops counting as current.
- **The scoring command is recorded, not verified:** Anvilos stores and shows the command each score came from (at submit and in the report) and notes a score run that did not write the output file, but it does not check that the command computes the metric honestly.
- **Fails closed:** `challenge submit` refuses when no scope gate is found.
- **No uploads:** Anvilos never uploads or submits to the challenge platform and does not fetch its problem or data. `challenge submit` only prepares and checks the file; the user uploads it.

## Token metering (0.6.0)

`budget meter` reads Claude Code's local transcripts for the current project only (`~/.claude/projects/<project>` or `CLAUDE_CONFIG_DIR`), read-only and offline. It parses the `usage`, model, ids and timestamps of assistant entries and the `agentType` of subagent metadata; message content is never stored, printed or recorded. `--dir` points it at another folder only when the user gives one.

## Managed Agents export (0.6.0)

`export managed-agents` only writes files into the folder the user names; it never calls the Managed Agents API or runs `ant apply`, and refuses to overwrite existing files without `--force`. Exported agents keep their Anvilos tool limits (tools they lack are disabled in `agent_toolset_20260401`) and both web tools are off. The system prompt says that no Anvilos engine, gates or evidence exist inside a Managed Agents session. Only bundled Anvilos skills are copied. Managed Agents is a beta, not eligible for zero data retention or HIPAA, and keeps session history until deleted; the skill tells the user before they apply.

## Settings UI (0.7.0)

`/anvilos-core:settings` and the `anvilos-settings` panel change two kinds of file: `.anvilos/config.json`, and the `enabledPlugins` entries in Claude Code settings (local, project or user). Both go through the engine's `config` command only.
- **Preview, then save:** `apply` needs the fingerprint from `preview`, which covers the current file text and the change. If the file changed in between, the save is refused (`STALE`). Every other key in either file is kept, and writes are atomic.
- **No setting relaxes approvals:** a size's gate list must keep `scope` and `release` (`GUARDRAIL`), autonomy stays at 1–4, and `anvilos-core` can't be turned off (`CORE_REQUIRED`). A hand-edited config that already drops a locked gate still loads, but `status` warns about it and the UI won't save until the gate is restored.
- **Guarded-command patterns** (`sensitiveOperations.extraPatterns`) are read-only in the UI, so a menu pick can't widen what the guard lets through.
- **Plugin boundary exception:** the panel is the only non-core code that runs the engine, and only its `config` group (`anvilos-tests/settings-panel.test.mjs`). It runs `node <anvilos-core>/engine/cli.mjs` with an argv array (no shell), from a core folder it finds next to itself, in the plugin cache or in `installed_plugins.json`.
- **Not authentication:** like approvals, the UI records what was pressed or typed in the session. It can't tell who did it.

## Limitations

Anvilos is a developer workflow framework, not a security certification, legal compliance product, or guarantee against model/tool errors. Human review remains necessary for high-impact decisions.
