#!/usr/bin/env bash
# Checks interop with the official TypeScript SDK (2.6.0) in both directions: its client against
# demo_server and conformance_server, and stdio_client and http_client against ts-server.mjs.
# Needs blood and node 22 on PATH.
#
#     bash interop/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."

for tool in blood node npm; do
  command -v "$tool" >/dev/null || { echo "interop: $tool is not on PATH" >&2; exit 1; }
done

bin="$(mktemp -d)"
trap 'rm -rf "$bin"' EXIT

for pkg in demo_server conformance_server stdio_client http_client; do
  if ! blood build "$pkg.main" -o "$bin/$pkg" >"$bin/build.log" 2>&1; then
    cat "$bin/build.log" >&2
    echo "interop: building $pkg failed" >&2
    exit 1
  fi
done

(cd interop && npm ci --silent --no-audit --no-fund)

if ! INTEROP_BIN="$bin" node --test --test-reporter=spec interop/ts-client.test.mjs interop/blood-client.test.mjs; then
  echo "interop: some TypeScript SDK interop checks failed (see above)" >&2
  exit 1
fi
echo "interop: all TypeScript SDK interop checks passed"
