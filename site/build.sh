#!/bin/sh
# Builds the docs site into site/dist: the README, the guides, every package's API, and an MCP
# page for the server mcp.blooddocs.dev runs at /docs/mcp.
# Needs Vials Docs (https://github.com/dbettin/blood-root) with --mcp-url on the PATH, or in $VIALS_DOCS.
set -eu
cd "$(dirname "$0")/.."
"${VIALS_DOCS:-vials-docs}" . "${1:-site/dist}" --rev "${REV:-v0.3.2}" --repo https://github.com/dbettin/bloody-mcp --style site/style --logo docs/assets/logo.svg --suite mcp --card docs/assets/card.png --url https://mcp.blooddocs.dev \
  --notice "Model Context Protocol® and MCP™ and the MCP logo are trademarks of LF Projects, LLC. Bloody MCP is not affiliated with or endorsed by LF Projects." \
  --guide docs/installation.md --guide docs/servers.md --guide docs/clients.md --guide docs/http.md \
  --guide docs/extensions.md --guide docs/testing.md --guide docs/benchmarks.md --guide docs/blood-mcp.md \
  --foot docs/about.md --mcp-url https://mcp.blooddocs.dev/docs/mcp --source site/build.sh
