#!/usr/bin/env bash
# Builds the Blood, TypeScript and Rust servers, loads each with `tools/call add` over Streamable
# HTTP using oha, and prints a Markdown table. Needs blood, node, cargo and oha on PATH.
#
#     bench/run.sh            # 10 s per run
#     SECONDS_PER_RUN=30 bench/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
duration="${SECONDS_PER_RUN:-10}s"
out="$(mktemp -d)"

blood build demo_server.main -o "$out/blood-server" >/dev/null
(cd bench/ts && npm install --silent)
(cd bench/rust && cargo build --release --quiet)

body='{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"add","arguments":{"a":2,"b":3},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"oha","version":"1"},"io.modelcontextprotocol/clientCapabilities":{}}}}'
headers=(-H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream'
  -H 'MCP-Protocol-Version: 2026-07-28' -H 'Mcp-Method: tools/call' -H 'Mcp-Name: add')

now_ms() { date +%s%3N; }
# mb PID FIELD: VmRSS is resident memory now, VmHWM the peak so far.
mb() { awk -v f="$2:" '$1 == f { printf "%.1f", $2 / 1024 }' "/proc/$1/status"; }
# load PORT CONNECTIONS -> "requests/s p50_ms p99_ms"
load() {
  oha -z "$duration" -c "$2" --no-tui --output-format json -m POST "${headers[@]}" -d "$body" \
    "http://127.0.0.1:$1/mcp" > "$out/oha.json"
  node -e '
    const r = require(process.argv[1]);
    if (r.summary.successRate < 1) throw new Error("some requests failed");
    const ms = (s) => (s * 1000).toFixed(2);
    console.log(Math.round(r.summary.requestsPerSec), ms(r.latencyPercentiles.p50), ms(r.latencyPercentiles.p99));
  ' "$out/oha.json"
}

run() {
  local name="$1" port="$2" size="$3"; shift 3
  local start; start=$(now_ms)
  "$@" >/dev/null 2>&1 &
  local pid=$!
  until curl -s -o /dev/null -X POST "${headers[@]}" -d "$body" "http://127.0.0.1:$port/mcp"; do sleep 0.01; done
  local ready=$(( $(now_ms) - start ))
  local idle; idle=$(mb "$pid" VmRSS)
  read -r one_rps one_p50 one_p99 < <(load "$port" 1)
  read -r many_rps many_p50 many_p99 < <(load "$port" 32)
  local loaded; loaded=$(mb "$pid" VmHWM)
  kill "$pid"; wait "$pid" 2>/dev/null || true
  echo "| $name | $many_rps | $many_p50 | $many_p99 | $one_rps | $one_p50 | $ready | $idle | $loaded | $size |"
}

echo "| Server | req/s (32 conn) | p50 ms | p99 ms | req/s (1 conn) | p50 ms | ready ms | RSS idle MB | peak RSS MB | size |"
echo "|---|---:|---:|---:|---:|---:|---:|---:|---:|---|"
threads=$(nproc)
run "Blood, $threads threads (blood-mcp-sdk)" 8101 "$(du -h "$out/blood-server" | cut -f1) binary" "$out/blood-server" --http 8101
run "Blood, $threads threads, workers: 0 (blood-mcp-sdk)" 8105 "$(du -h "$out/blood-server" | cut -f1) binary" env DEMO_WORKERS=0 "$out/blood-server" --http 8105
run "Blood, 1 server thread (blood-mcp-sdk)" 8104 "$(du -h "$out/blood-server" | cut -f1) binary" env DEMO_THREADS=1 "$out/blood-server" --http 8104
run "TypeScript SDK 2.6.0 (Node $(node -v))" 8102 "$(du -sh bench/ts/node_modules | cut -f1) node_modules" node bench/ts/server.mjs 8102
run "Rust rmcp 3.17.0" 8103 "$(du -h bench/rust/target/release/bench-server | cut -f1) binary" bench/rust/target/release/bench-server 8103
rm -rf "$out"
