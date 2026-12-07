# Privacy and Security Gate

## Purpose
Review a feature or release that handles sensitive information, identity, authorization, external integrations, or privileged operations.

## Procedure
1. Identify data subjects, sensitive data, purposes, data flows, recipients, retention, and deletion requirements.
2. Map actors, assets, trust boundaries, entry points, and abuse cases.
3. Review authentication, authorization, tenant isolation, object ownership, session security, and privileged operations.
4. Review input validation, output encoding, injection controls, CSRF/CORS, rate limiting, secrets, logging, and file handling as relevant.
5. Review provider scopes, external transfers, webhook authenticity, idempotency, and failure behavior.
6. Inspect tests/evidence for allowed and denied access, boundary cases, retention/deletion, and abuse scenarios.
7. Record findings, data/privacy risks, mitigations, residual risk, and required owner decisions.
8. Recommend pass, conditional pass, or blocked based on severity and evidence.

## Safety
This is a defensive review, not permission to exploit production systems or extract personal data. High-risk remediation, external writes, credential changes, and production actions require explicit approval.
