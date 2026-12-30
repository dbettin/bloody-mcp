#!/usr/bin/env bash
# Checks the demo server on one thread over HTTP: a slow tool call doesn't hold up other
# requests, a full queue answers 503, progress arrives while the tool runs, a client that hangs up cancels its call, a
# checked header sent twice or a body that isn't JSON is refused, a token is needed when one is set, and changes announced
# outside a request reach listeners.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=$(mktemp -d)/demo-server
blood build demo_server.main -o "$bin" >/dev/null
port=18977
DEMO_THREADS=1 "$bin" --http $port >/dev/null 2>&1 &
pid=$!
trap 'kill $pid 2>/dev/null' EXIT
until curl -s -o /dev/null http://127.0.0.1:$port/mcp; do sleep 0.1; done

meta='"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}'
# post METHOD NAME PARAMS [curl options...]
post() {
  local method=$1 name=$2 params=$3; shift 3
  curl -sN "$@" http://127.0.0.1:$port/mcp -H 'Content-Type: application/json' \
    -H 'Accept: application/json, text/event-stream' -H 'MCP-Protocol-Version: 2026-07-28' \
    -H "Mcp-Method: $method" ${name:+-H "Mcp-Name: $name"} \
    -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$method\",\"params\":$params}"
}
ms() { echo $(( $(date +%s%N) / 1000000 )); }
fail() { echo "http: $1" >&2; exit 1; }

# A 3 s tool call without a progress token, and tools/list half a second in.
post tools/call countdown "{\"name\":\"countdown\",\"arguments\":{\"n\":3,\"delay_ms\":1000},\"_meta\":{$meta}}" >/dev/null &
slow=$!
sleep 0.5
start=$(ms)
post tools/list "" "{\"_meta\":{$meta}}" | grep -q '"tools"' || fail "tools/list failed"
took=$(( $(ms) - start ))
[ $took -lt 500 ] || fail "tools/list took $took ms during a slow call"
wait $slow

# Progress 300 ms apart must arrive 300 ms apart.
times=()
while IFS= read -r line; do
  case $line in data:*progress*) times+=("$(ms)") ;; esac
done < <(post tools/call countdown "{\"name\":\"countdown\",\"arguments\":{\"n\":3,\"delay_ms\":300},\"_meta\":{\"progressToken\":1,$meta}}")
[ ${#times[@]} -eq 3 ] || fail "expected 3 progress events, got ${#times[@]}"
gap=$(( times[2] - times[0] ))
[ $gap -ge 450 ] || fail "progress arrived together ($gap ms apart), not as the tool ran"

# Fill every worker with 50 s calls, hang up after 1 s, then call again.
callers=()
for _ in $(seq 1 16); do
  post tools/call countdown "{\"name\":\"countdown\",\"arguments\":{\"n\":50,\"delay_ms\":1000},\"_meta\":{$meta}}" --max-time 1 >/dev/null &
  callers+=($!)
done
wait "${callers[@]}" || true
sleep 1.2
start=$(ms)
post tools/call add "{\"name\":\"add\",\"arguments\":{\"a\":2,\"b\":3},\"_meta\":{$meta}}" --max-time 20 | grep -q '"sum\\":5' || fail "add failed after the hang-ups"
took=$(( $(ms) - start ))
[ $took -lt 1000 ] || fail "add took $took ms: hung-up calls were not cancelled"

# With every worker busy, 64 requests wait their turn and the rest get 503.
busy=()
for _ in $(seq 1 16); do
  post tools/call countdown "{\"name\":\"countdown\",\"arguments\":{\"n\":2,\"delay_ms\":1000},\"_meta\":{$meta}}" -o /dev/null &
  busy+=($!)
done
sleep 0.3
codes=$(mktemp)
for _ in $(seq 1 80); do
  post tools/call add "{\"name\":\"add\",\"arguments\":{\"a\":2,\"b\":3},\"_meta\":{$meta}}" -o /dev/null -w '%{http_code}\n' >> "$codes" &
  busy+=($!)
done
wait "${busy[@]}"
ok=$(grep -c '^200$' "$codes" || true); refused=$(grep -c '^503$' "$codes" || true)
[ "$ok" -eq 64 ] && [ "$refused" -eq 16 ] || fail "a full queue answered $ok with 200 and $refused with 503, not 64 and 16"

# Two Mcp-Name headers: a proxy could route on one while the server checks the other.
status=$(post tools/call echo "{\"name\":\"echo\",\"arguments\":{\"text\":\"hi\"},\"_meta\":{$meta}}" -H 'Mcp-Name: add' -o /dev/null -w '%{http_code}')
[ "$status" = 400 ] || fail "a repeated Mcp-Name header got $status, not 400"

# A web page can post plain text or a form to another origin without asking, but not JSON.
for type in 'text/plain' 'application/x-www-form-urlencoded' ''; do
  status=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$port/mcp -H "Content-Type:$type" -d '{}')
  [ "$status" = 415 ] || fail "Content-Type '$type' got $status, not 415"
done

# Two Origin headers, the first one allowed.
status=$(post tools/list "" "{\"_meta\":{$meta}}" -H 'Origin: http://localhost' -H 'Origin: https://evil.example' -o /dev/null -w '%{http_code}')
[ "$status" = 403 ] || fail "a repeated Origin header got $status, not 403"

# The demo announces that demo://clock changed once a second, from Handler.watch.
updates=$(post subscriptions/listen "" "{\"notifications\":{\"resourceSubscriptions\":[\"demo://clock\"]},\"_meta\":{$meta}}" --max-time 2.5 | grep -c 'notifications/resources/updated' || true)
[ "$updates" -ge 2 ] || fail "a listen stream heard $updates clock updates in 2.5 s"

# With workers: 0 handlers run on the server thread; answers, progress and listen still work.
kill $pid; wait $pid 2>/dev/null || true
# The old port still accepts, then resets, for some milliseconds after the server is gone.
port=$((port + 1))
DEMO_THREADS=1 DEMO_WORKERS=0 "$bin" --http $port >/dev/null 2>&1 &
pid=$!
until curl -s -o /dev/null http://127.0.0.1:$port/mcp; do sleep 0.1; done
post tools/call add "{\"name\":\"add\",\"arguments\":{\"a\":2,\"b\":3},\"_meta\":{$meta}}" | grep -q '"sum\\":5' || fail "add failed with workers: 0"
events=$(post tools/call countdown "{\"name\":\"countdown\",\"arguments\":{\"n\":2,\"delay_ms\":10},\"_meta\":{\"progressToken\":1,$meta}}" | grep -c '^data:' || true)
[ "$events" -eq 3 ] || fail "workers: 0 sent $events events, not 2 progress and the result"
status=$(post tools/call echo "{\"name\":\"echo\",\"arguments\":{\"text\":\"hi\"},\"_meta\":{$meta}}" -H 'Mcp-Name: add' -o /dev/null -w '%{http_code}')
[ "$status" = 400 ] || fail "workers: 0 let a repeated Mcp-Name header through ($status)"

# With a token set: none gets 401 with the metadata URL, a good one passes, and two headers get 400.
kill $pid; wait $pid 2>/dev/null || true
port=$((port + 1))
DEMO_TOKEN=good DEMO_THREADS=1 "$bin" --http $port >/dev/null 2>&1 &
pid=$!
until curl -s -o /dev/null http://127.0.0.1:$port/mcp; do sleep 0.1; done
status=$(post tools/list "" "{\"_meta\":{$meta}}" -D - -o /dev/null | tr -d '\r')
grep -q '^HTTP/1.1 401' <<< "$status" && grep -qi "^www-authenticate: Bearer resource_metadata=\"http://127.0.0.1:$port/" <<< "$status" || fail "no token got: $status"
status=$(post tools/list "" "{\"_meta\":{$meta}}" -H 'Authorization: Bearer good' -o /dev/null -w '%{http_code}')
[ "$status" = 200 ] || fail "a good token got $status, not 200"
status=$(post tools/list "" "{\"_meta\":{$meta}}" -H 'Authorization: Bearer good' -H 'Authorization: Bearer evil' -o /dev/null -w '%{http_code}')
[ "$status" = 400 ] || fail "two Authorization headers got $status, not 400"

echo "http: slow calls don't block, progress streams, hang-ups cancel, a full queue answers 503, repeated headers and other content types are refused, watched changes arrive, workers: 0 serves too, and tokens are checked"
