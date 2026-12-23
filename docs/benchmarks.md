# Benchmarks

Each server offers the demo server's `add` tool over Streamable HTTP, and [oha](https://github.com/hatoo/oha) sends it the same `tools/call` for 10 seconds, first over 32 connections and then over one. All three answer with plain JSON.

| Server | req/s (32 conn) | p50 ms | p99 ms | req/s (1 conn) | p50 ms | ready ms | RSS idle MB | peak RSS MB | size |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Blood, 4 threads (blood-mcp-sdk) | 58724 | 0.46 | 1.82 | 7872 | 0.12 | 10 | 8.2 | 8.2 | 1.6M binary |
| Blood, 4 threads, workers: 0 (blood-mcp-sdk) | 94926 | 0.25 | 1.77 | 10965 | 0.08 | 9 | 3.1 | 3.6 | 1.6M binary |
| Blood, 1 server thread (blood-mcp-sdk) | 52889 | 0.55 | 1.68 | 8032 | 0.11 | 9 | 4.1 | 4.8 | 1.6M binary |
| TypeScript SDK 2.6.0 (Node v26.15.1) | 2021 | 13.78 | 33.42 | 1491 | 0.57 | 235 | 94.0 | 313.9 | 26M node_modules |
| Rust rmcp 3.17.0 | 43105 | 0.72 | 1.51 | 7930 | 0.12 | 14 | 1.4 | 10.5 | 3.7M binary |

`ready ms` is the time from starting the process to its first answer. Memory is the server's resident set before the load and its peak during it.

## What the numbers say

- With one server thread per core, the Blood server answered 1.4 times as many requests as rmcp over 32 connections. rmcp runs on Tokio's thread pool across the same four cores.
- With `workers: 0`, handlers run on the server threads and skip the hand-off to a worker task. That answered 2.2 times as many requests as rmcp and used 3.6 MB at peak. It suits tools that answer quickly: a slow handler holds up its thread, progress arrives only with the answer, and hanging up doesn't cancel ([HTTP](http.md#serving)).
- With one server thread, handlers still run on worker tasks across the cores, so Blood answered 1.2 times as many requests as rmcp.
- On one connection, Blood with `workers: 0` answered about 1.4 times as many requests as rmcp; with workers it matches rmcp.
- Blood stays under 10 MB of memory under load. rmcp grows to about 10 MB, and the TypeScript server to about 300 MB.
- The TypeScript server builds a new `McpServer` for every request, as `createMcpHandler` does, and validates arguments with Zod. That accounts for most of its time.

## How they were run

The machine was a 4-vCPU Linux sandbox (Intel Xeon, 2.6 GHz) with 8 GB of memory, with oha on the same machine. Expect different absolute numbers elsewhere.

| Server | Code | Settings |
|---|---|---|
| Blood | [examples/demo_server](../examples/demo_server/main.blood) | `blood build demo_server.main`, Blood 0.0.20; `serve_parallel` with one thread per CPU, `DEMO_THREADS=1` for one server thread, or `DEMO_WORKERS=0` for handlers on the server threads |
| TypeScript | [bench/ts/server.mjs](../bench/ts/server.mjs) | `createMcpHandler` with `@modelcontextprotocol/node` |
| Rust | [bench/rust/src/main.rs](../bench/rust/src/main.rs) | `StreamableHttpService`, stateless, JSON responses, release build with LTO |

To run them yourself, with `blood`, `node`, `cargo` and `oha` on your `PATH`:

```sh
bench/run.sh                      # 10 s per run
SECONDS_PER_RUN=30 bench/run.sh
```
