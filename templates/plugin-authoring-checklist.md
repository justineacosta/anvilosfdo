# Plugin Authoring Checklist

- [ ] Plugin purpose and boundary are clear.
- [ ] `plugin.json` uses supported fields and valid relative component paths.
- [ ] Marketplace entry references the correct local source.
- [ ] Skills have clear activation conditions and concise procedural content.
- [ ] Agents have unique names, bounded scope, and minimum tools.
- [ ] Commands delegate instead of duplicating instructions.
- [ ] Dynamic workflows have a portable playbook fallback.
- [ ] Hooks are lightweight, bounded, and safe by default.
- [ ] Scripts validate inputs, avoid shell interpolation, and have tests.
- [ ] Optional integrations are opt-in and document required permissions.
- [ ] License/provenance and attribution are checked.
- [ ] Native `claude plugin validate` succeeds when the CLI is available.
- [ ] Documentation and changelog are updated.
