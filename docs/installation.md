# Installation

Blood has no package registry, so packages install from Git. `@v0.3.1` picks the release, and every package you add should use the same one. Each command lists the capabilities the package may use.

## Core and stdio

Every project needs `bloody`, and `jsonrpc` for the `jsonrpc.RpcError` that handlers fail with:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody --name=bloody \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
```

`bloody.stdio` is the one package that reads stdin and starts processes:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/stdio --name=bloody.stdio \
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

Then add `bloody.http`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/http --name=bloody.http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

## Extensions

Each extension is its own package, so add only the ones you use. Events, cards and files work over HTTP and need `bloody.http`. The others need only `bloody`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/tasks --name=bloody.ext.tasks \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/skills --name=bloody.ext.skills \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/apps --name=bloody.ext.apps \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/events --name=bloody.ext.events \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/cards --name=bloody.ext.cards \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/files --name=bloody.ext.files \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/ext/interceptors --name=bloody.ext.interceptors \
  --caps=.Clock --caps=.Random --caps=.Scheduler
```

The draft 2027-03-30 revision is `bloody.preview`, which also needs `bloody.http`:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.3.1 --path=pkg/bloody/preview --name=bloody.preview \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The authorization extensions are part of `bloody.http`.
