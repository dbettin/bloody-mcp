# Installation

Blood has no package registry, so packages install from Git. Each command lists the capabilities the package may use.

## Core and stdio

Every project needs `mcp`, and `jsonrpc` for the `jsonrpc.RpcError` that handlers fail with:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp --name=mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
```

`mcp.stdio` is the one package that reads stdin and starts processes:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/stdio --name=mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

## HTTP

The first time you add `mcp.http`, `blood pkg add` stops and prints the `grants` that Blood's `http` package needs. Paste them into `package.blood` and run the same command again:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/http --name=mcp.http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The grants go inside `Package { ... }`, next to `deps`:

```rust
grants: [
    Grant { via: ["mcp.http", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    Grant { via: ["mcp.http", "http", "schedule"], caps: [.Clock] }
    Grant { via: ["mcp.http", "tls"], caps: [.Fs] }
    Grant { via: ["mcp.http", "http", "tls.io"], caps: [.Fs, .Net] }
]
```

## Extensions

Each extension is its own package, so add only the ones you use. Events works over HTTP and needs `mcp.http`; the others need only `mcp`:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/tasks --name=mcp.ext.tasks \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/skills --name=mcp.ext.skills \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/apps --name=mcp.ext.apps \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/events --name=mcp.ext.events \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The authorization extensions are part of `mcp.http`.
