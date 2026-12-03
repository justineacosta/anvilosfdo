# Migrating from ForgeOS to Anvilos

Anvilos is the renamed continuation of the previous ForgeOS project-root package. Plugin identifiers and local workflow state paths changed, so an existing installation is not renamed automatically by Claude Code.

## 1. Check the previous installation

From the application repository, inspect:

```powershell
claude plugin marketplace list
claude plugin list
```

If the previous `forgeos` marketplace and `forge-*` plugins are installed, remove the old plugins from the scope in which they were installed. Example for project scope:

```powershell
claude plugin uninstall forge-core@forgeos --scope project
claude plugin uninstall forge-engineering@forgeos --scope project
claude plugin uninstall forge-quality@forgeos --scope project
claude plugin uninstall forge-operations@forgeos --scope project
claude plugin uninstall forge-seo@forgeos --scope project
claude plugin uninstall forge-integrations@forgeos --scope project
claude plugin uninstall forge-domain-packs@forgeos --scope project
```

Then remove the old marketplace declaration from the same scope:

```powershell
claude plugin marketplace remove forgeos --scope project
```

If the old installation used `user` or `local` scope, substitute that scope. Check the marketplace list first: removing a marketplace from its last scope can also uninstall its remaining plugins and remove plugin data.

## 2. Migrate local workflow state (optional)

The old package stored resumable state under `.forgeos/state/`; Anvilos uses `.anvilos/state/`.

Run:

```powershell
node scripts/migrate-legacy-state.mjs
```

The migration copies files that do not already exist at the destination. It does not overwrite existing Anvilos files and does not delete the original `.forgeos/state/` directory.

Review the copied state before continuing workflows.

## 3. Install Anvilos at project scope

From the application repository root:

```powershell
node scripts/anvilos.mjs validate
node scripts/anvilos.mjs install --scope project --plugins all
```

Review the dry run, then apply:

```powershell
node scripts/anvilos.mjs install --scope project --plugins all --apply
```

## 4. Reload Claude Code

Inside Claude Code:

```text
/reload-plugins
```

Verify the new `anvilos-*` plugins are enabled and remove any remaining old `forge-*` entries from the appropriate settings scope.
