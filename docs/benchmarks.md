# Benchmarks

Each server offers the demo server's `add` tool over Streamable HTTP, and [oha](https://github.com/hatoo/oha) sends it the same `tools/call` for 10 seconds, first over 32 connections and then over one. All three answer with plain JSON.

| Server | req/s (32 conn) | p50 ms | p99 ms | req/s (1 conn) | p50 ms | ready ms | RSS idle MB | peak RSS MB | size |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Blood, 4 threads (blood-mcp-sdk) | 113576 | 0.19 | 1.60 | 11216 | 0.08 | 11 | 2.6 | 2.6 | 1.4M binary |
| Blood, 1 thread (blood-mcp-sdk) | 37051 | 0.82 | 1.81 | 12769 | 0.07 | 18 | 2.7 | 2.7 | 1.4M binary |
| TypeScript SDK 2.6.0 (Node v26.15.1) | 1950 | 14.30 | 35.06 | 1507 | 0.57 | 261 | 93.9 | 305.0 | 26M node_modules |
| Rust rmcp 3.17.0 | 39023 | 0.78 | 1.77 | 7623 | 0.12 | 10 | 1.5 | 10.5 | 3.7M binary |

`ready ms` is the time from starting the process to its first answer. Memory is the server's resident set before the load and its peak during it.

## What the numbers say

- With one thread per core, the Blood server answered about 3 times as many requests as rmcp over 32 connections: 2.9 times in the run above and 3.6 times in a second run. rmcp runs on Tokio's thread pool across the same four cores.
- On a single thread, Blood matches rmcp on 32 connections and answers nearly twice as many requests on one connection.
- Blood's memory stays under 3 MB under load, with one thread or four. rmcp grows to about 10 MB, and the TypeScript server to about 300 MB.
- The TypeScript server builds a new `McpServer` for every request, as `createMcpHandler` does, and validates arguments with Zod. That accounts for most of its time.

## How they were run

The machine was a 4-vCPU Linux sandbox (Intel Xeon, 2.6 GHz) with 8 GB of memory, with oha on the same machine. Expect different absolute numbers elsewhere.

| Server | Code | Settings |
|---|---|---|
| Blood | [examples/demo_server](examples/demo_server/main.blood) | `blood build demo_server.main`, Blood 0.0.19; `serve_parallel` with one thread per CPU, or `DEMO_THREADS=1` |
| TypeScript | [bench/ts/server.mjs](bench/ts/server.mjs) | `createMcpHandler` with `@modelcontextprotocol/node` |
| Rust | [bench/rust/src/main.rs](bench/rust/src/main.rs) | `StreamableHttpService`, stateless, JSON responses, release build with LTO |

To run them yourself, with `blood`, `node`, `cargo` and `oha` on your `PATH`:

```sh
bench/run.sh                      # 10 s per run
SECONDS_PER_RUN=30 bench/run.sh
```
