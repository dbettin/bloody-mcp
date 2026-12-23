# Security

## Reporting a problem

Report security problems privately through [GitHub's private vulnerability reporting](https://github.com/dbettin/blood-mcp-sdk/security/advisories/new), not in a public issue.

## What to know before you deploy

- HTTPS, ES256 signing, JWT access-token verification and DPoP use Blood's `tls` and `http` packages. Blood marks them pre-alpha and unaudited.
- `mcp.http.serve` listens on loopback only and refuses browser origins it was not told about. Put a server reachable from other machines behind a TLS-terminating proxy and turn on authorization.
- The extensions in the `mcp.ext.*` packages follow specifications that are still drafts and may change.
