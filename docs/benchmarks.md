# Benchmarks

<p class="bm-kicker">MCP over Streamable HTTP · 4 vCPUs · median of 3 runs · December 31, 2026</p>

<p class="bm-headline">Bloody MCP answered <b>54,604</b> tool calls a second, 1.7 times as many as the Rust SDK and 38 times as many as the TypeScript SDK, in 4.2 MB of memory.</p>

<div class="bm-cards">
<div class="bm-card bm-card-ours"><p class="bm-card-name">Bloody MCP</p><p class="bm-card-big"><b>54,604</b> req/s</p><p class="bm-card-tag">1.7× rmcp · 38× TypeScript</p>
<dl><div><dt>1 connection</dt><dd>8,659 req/s</dd></div><div><dt>p99 latency</dt><dd>1.97 ms</dd></div><div><dt>Peak memory</dt><dd>4.2 MB</dd></div><div><dt>Ready</dt><dd>12 ms</dd></div><div><dt>Size</dt><dd>1.9 MB binary</dd></div></dl></div>
<div class="bm-card"><p class="bm-card-name">Rust rmcp 3.17.1</p><p class="bm-card-big"><b>32,406</b> req/s</p><p class="bm-card-tag">Tokio, release build with LTO</p>
<dl><div><dt>1 connection</dt><dd>6,939 req/s</dd></div><div><dt>p99 latency</dt><dd>2.04 ms</dd></div><div><dt>Peak memory</dt><dd>11.1 MB</dd></div><div><dt>Ready</dt><dd>10 ms</dd></div><div><dt>Size</dt><dd>3.8 MB binary</dd></div></dl></div>
<div class="bm-card"><p class="bm-card-name">TypeScript SDK 2.6.0</p><p class="bm-card-big"><b>1,428</b> req/s</p><p class="bm-card-tag">Node 26.15.1</p>
<dl><div><dt>1 connection</dt><dd>1,113 req/s</dd></div><div><dt>p99 latency</dt><dd>47.61 ms</dd></div><div><dt>Peak memory</dt><dd>291.5 MB</dd></div><div><dt>Ready</dt><dd>234 ms</dd></div><div><dt>Size</dt><dd>26 MB node_modules</dd></div></dl></div>
</div>

Each server offers the same `add` tool, and [oha](https://github.com/hatoo/oha) sends it the same `tools/call` for 10 seconds, first over one connection and then over 32. All of them answer with plain JSON. With `workers: 0`, Bloody MCP reached 104,092 requests a second, 3.2 times rmcp.

<div class="bm-pair">

<figure class="bm-chart">
<figcaption><b>Requests per second, 32 connections</b> <span>higher is better</span></figcaption>
<div class="bm-row bm-ours"><span>Bloody MCP, workers: 0</span><i style="--w:100.0%"></i><b>104,092</b></div>
<div class="bm-row bm-ours"><span>Bloody MCP</span><i style="--w:52.5%"></i><b>54,604</b></div>
<div class="bm-row bm-ours"><span>Bloody MCP, 1 server thread</span><i style="--w:37.1%"></i><b>38,582</b></div>
<div class="bm-row"><span>Rust rmcp 3.17.1</span><i style="--w:31.1%"></i><b>32,406</b></div>
<div class="bm-row"><span>TypeScript SDK 2.6.0</span><i style="--w:1.4%"></i><b>1,428</b></div>
</figure>

<figure class="bm-chart">
<figcaption><b>Peak memory under load</b> <span>lower is better</span></figcaption>
<div class="bm-row bm-ours"><span>Bloody MCP, workers: 0</span><i style="--w:24.5%"></i><b>3.4 MB</b></div>
<div class="bm-row bm-ours"><span>Bloody MCP, 1 server thread</span><i style="--w:27.4%"></i><b>3.8 MB</b></div>
<div class="bm-row bm-ours"><span>Bloody MCP</span><i style="--w:30.3%"></i><b>4.2 MB</b></div>
<div class="bm-row"><span>Rust rmcp 3.17.1</span><i style="--w:80.0%"></i><b>11.1 MB</b></div>
<div class="bm-row bm-off"><span>TypeScript SDK 2.6.0</span><i style="--w:100.0%"></i><b>291.5 MB</b></div>
</figure>

</div>

## All results

<div class="bm-table">

| Server | req/s, 32 conn | range | p50 ms | p99 ms | req/s, 1 conn | p50 ms |
|---|---:|---:|---:|---:|---:|---:|
| Bloody MCP | 54,604 | 52.2k–67.7k | 0.49 | 1.97 | 8,659 | 0.10 |
| Bloody MCP, workers: 0 | 104,092 | 99.4k–106.0k | 0.24 | 1.35 | 12,962 | 0.07 |
| Bloody MCP, 1 server thread | 38,582 | 35.2k–40.1k | 0.78 | 2.02 | 8,336 | 0.11 |
| Rust rmcp 3.17.1 | 32,406 | 31.4k–32.6k | 0.95 | 2.04 | 6,939 | 0.12 |
| TypeScript SDK 2.6.0 | 1,428 | 1.25k–1.59k | 21.03 | 47.61 | 1,113 | 0.78 |

| Server | ready ms | idle MB | peak MB | size |
|---|---:|---:|---:|---|
| Bloody MCP | 12 | 2.7 | 4.2 | 1.9M binary |
| Bloody MCP, workers: 0 | 10 | 2.4 | 3.4 | 1.9M binary |
| Bloody MCP, 1 server thread | 11 | 2.4 | 3.8 | 1.9M binary |
| Rust rmcp 3.17.1 | 10 | 1.5 | 11.1 | 3.8M binary |
| TypeScript SDK 2.6.0 | 234 | 94.2 | 291.5 | 26M node_modules |

</div>

Each number is the median of three runs, and `range` is the lowest and highest of them. `ready ms` is the time from starting the process to its first answer. Memory is the server's resident set before the load and its peak during it.

## What the numbers say

- **Bloody MCP answered 1.7 times as many requests as rmcp** over 32 connections, and 1.25 times as many over one. It runs one server thread per vCPU and hands each request to a worker task. rmcp runs on Tokio's thread pool across the same four vCPUs.
- **With `workers: 0`, it answered 3.2 times as many as rmcp.** Handlers run on the server threads and skip the hand-off to a worker task. That suits tools that answer quickly: a slow handler holds up its thread, progress arrives only with the answer, and hanging up doesn't cancel ([HTTP](http.md#serving)).
- **With one server thread**, handlers still run on worker tasks across the vCPUs, and Bloody MCP answered 1.2 times as many requests as rmcp.
- **Bloody MCP stayed under 5 MB under load.** rmcp peaked at 11.1 MB and the TypeScript server at 291.5 MB.
- **The TypeScript server builds a new `McpServer` for every request**, as `createMcpHandler` does, and validates arguments with Zod. That accounts for most of its time, and for its 234 ms start.
- **The default Bloody MCP server varied the most between runs**, from 52,196 to 67,678 requests a second. The other servers stayed within 13% of their median.

## How they were run

<dl class="bm-spec">
<div><dt>Machine</dt><dd>Linux sandbox, Intel Xeon at 2.6 GHz, 4 vCPUs (2 cores with 2 threads each), 8 GB of memory, Debian 13</dd></div>
<div><dt>Load</dt><dd>oha 1.17.0 on the same machine, 10 seconds per load, one connection and then 32</dd></div>
<div><dt>Runs</dt><dd>Three rounds. In each, every server starts in a fresh process and takes its turn</dd></div>
<div><dt>Toolchains</dt><dd>Blood 0.0.28 with Clang 19, Rust 1.101 with LTO, Node 26.15.1</dd></div>
</dl>

Expect different absolute numbers on other machines. Compare servers within one run of the script, not across machines.

<div class="bm-table bm-setup">

| Server | Code | Settings |
|---|---|---|
| Bloody MCP | [examples/demo-server](../examples/demo-server/main.blood) | `blood build demo_server.main`; `serve` with one thread per vCPU, `DEMO_THREADS=1` for one server thread, or `DEMO_WORKERS=0` for handlers on the server threads |
| Rust | [bench/rust/src/main.rs](../bench/rust/src/main.rs) | `StreamableHttpService`, stateless, JSON responses, release build with LTO |
| TypeScript | [bench/ts/server.mjs](../bench/ts/server.mjs) | `createMcpHandler` with `@modelcontextprotocol/node` |

</div>

## Run them yourself

You need `blood`, `node`, `cargo` and `oha` on your `PATH`. The script builds all three servers, runs each one three times and prints the table above:

```sh
bench/run.sh                      # 3 runs of 10 s per load, about 6 minutes
RUNS=5 SECONDS_PER_RUN=30 bench/run.sh
```
