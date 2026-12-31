#!/bin/sh
# Builds the docs site into site/dist: the README, the guides and every package's API.
# Needs hemopedia (from https://github.com/dbettin/blood-docs) on the PATH.
set -eu
cd "$(dirname "$0")/.."
"${HEMOPEDIA:-hemopedia}" . "${1:-site/dist}" --rev "${REV:-v0.2.0}" --repo https://github.com/dbettin/bloody-mcp --style site/style --logo docs/assets/logo.svg \
  --guide docs/installation.md --guide docs/servers.md --guide docs/clients.md --guide docs/http.md \
  --guide docs/extensions.md --guide docs/testing.md --guide docs/benchmarks.md --guide docs/blood-mcp.md \
  --foot docs/about.md
