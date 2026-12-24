# bloody_mcp.ext.skills

The skills extension for servers and clients: folders with a `SKILL.md` that a server offers to the client's model. Unofficial: it follows a draft that may change.

```rust
let skills = bloody_mcp.ext.skills.Catalog.new([
    bloody_mcp.ext.skills.File.text("refunds/SKILL.md", "---\nname: refunds\ndescription: Process customer refunds.\n---\n# Refunds\n"),
])?
```

`Catalog` checks the names and frontmatter and answers `skills/*` requests. On the client, `Entry.verify` checks each file's size and digest before the model sees it.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Skills](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#skills).
