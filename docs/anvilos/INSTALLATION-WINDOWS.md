# Windows Quick Start

1. Extract the Anvilos repository to a stable path, for example `C:\Tools\Anvilos`.
2. Open PowerShell in that folder.
3. Check Node and Claude CLI availability:

   ```powershell
   node --version
   claude --version
   ```

4. Validate the local package:

   ```powershell
   node .\scripts\anvilos.mjs validate
   ```

5. Preview installation:

   ```powershell
   .\scripts\install.ps1 -Scope user -Plugins all
   ```

6. Apply only after reviewing the preview:

   ```powershell
   .\scripts\install.ps1 -Scope user -Plugins all -Apply
   ```

For a project-local installation, run the wrapper from the project directory and use `-Scope project` or `-Scope local`. Do not store Anvilos under a temporary extraction folder that will later be deleted.
