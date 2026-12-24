# Installation

Blood has no package registry, so packages install from Git. Each command lists the capabilities the package may use.

## Core and stdio

Every project needs `bloody_mcp`, and `jsonrpc` for the `jsonrpc.RpcError` that handlers fail with:

```sh
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp --name=bloody_mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
```

`bloody_mcp.stdio` is the one package that reads stdin and starts processes:

```sh
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/stdio --name=bloody_mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

## HTTP

The first time you add `bloody_mcp.http`, `blood pkg add` stops and prints the `grants` that Blood's `http` package needs. Paste them into `package.blood` and run the same command again:

```sh
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/http --name=bloody_mcp.http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The grants go inside `Package { ... }`, next to `deps`:

```rust
grants: [
    Grant { via: ["bloody_mcp.http", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    Grant { via: ["bloody_mcp.http", "http", "schedule"], caps: [.Clock] }
    Grant { via: ["bloody_mcp.http", "tls"], caps: [.Fs] }
    Grant { via: ["bloody_mcp.http", "http", "tls.io"], caps: [.Fs, .Net] }
]
```

## Extensions

Each extension is its own package, so add only the ones you use. Events works over HTTP and needs `bloody_mcp.http`; the others need only `bloody_mcp`:

```sh
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/ext/tasks --name=bloody_mcp.ext.tasks \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/ext/skills --name=bloody_mcp.ext.skills \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/ext/apps --name=bloody_mcp.ext.apps \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/ext/events --name=bloody_mcp.ext.events \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The authorization extensions are part of `bloody_mcp.http`.
