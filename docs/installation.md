# Installation

Blood has no package registry, so packages install from Git. `@v0.1.0` picks the release, and every package you add should use the same one. Each command lists the capabilities the package may use.

## Core and stdio

Every project needs `bloody_mcp`, and `jsonrpc` for the `jsonrpc.RpcError` that handlers fail with:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp --name=bloody_mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
```

`bloody_mcp.stdio` is the one package that reads stdin and starts processes:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/stdio --name=bloody_mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

## HTTP

HTTP projects also need Blood's `http` package. Add it first: `blood pkg add http` stops and prints the `grants` its own dependencies need.

```sh
blood pkg add http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

Paste the grants inside `Package { ... }` in `package.blood`, next to `deps`, and run the command again:

```rust
grants: [
    Grant { via: ["http", "schedule"], caps: [.Clock] }
    Grant { via: ["http", "tls"], caps: [.Fs] }
    Grant { via: ["http", "tls.io"], caps: [.Fs, .Net] }
]
```

Then add `bloody_mcp.http`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/http --name=bloody_mcp.http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

## Extensions

Each extension is its own package, so add only the ones you use. Events, cards and files work over HTTP and need `bloody_mcp.http`; the others need only `bloody_mcp`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/tasks --name=bloody_mcp.ext.tasks \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/skills --name=bloody_mcp.ext.skills \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/apps --name=bloody_mcp.ext.apps \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/events --name=bloody_mcp.ext.events \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/cards --name=bloody_mcp.ext.cards \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/files --name=bloody_mcp.ext.files \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/ext/interceptors --name=bloody_mcp.ext.interceptors \
  --caps=.Clock --caps=.Random --caps=.Scheduler
```

The draft 2027-03-30 revision is `bloody_mcp.preview`, which also needs `bloody_mcp.http`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/preview --name=bloody_mcp.preview \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The authorization extensions are part of `bloody_mcp.http`.
