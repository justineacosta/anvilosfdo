# Security Policy

## Reporting
Do not disclose exploitable vulnerabilities in public issues. Report them privately to the repository maintainer using the configured private reporting channel. This starter repository currently does not configure a dedicated security email; add one before public release.

## Operating model
- Hooks are local, lightweight, and must not make network requests.
- Scripts must validate inputs, use safe process APIs, and avoid shell interpolation.
- Integrations must use least-privilege credentials and never log secrets.
- URL-fetching/crawling code must defend against SSRF, DNS rebinding, redirect pivots, local/private IPs, and oversized responses.
- Destructive operations require explicit approval.
- Security review results are not certifications or guarantees of safety.
