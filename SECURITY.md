# Security

## Reporting a problem

Email security problems to [daveb@flurrydev.ai](mailto:daveb@flurrydev.ai). Please don't open a public issue for them.

## What to know before you deploy

- HTTPS, ES256 signing, JWT access-token verification and DPoP use Blood's `tls` and `http` packages. Blood marks them pre-alpha and unaudited.
- `bloody_mcp.http.serve` listens on loopback only and refuses browser origins it was not told about. Put a server reachable from other machines behind a TLS-terminating proxy and turn on authorization.
- The extensions in the `bloody_mcp.ext.*` packages follow specifications that are still drafts and may change.
