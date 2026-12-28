#!/usr/bin/env bash
# Installs the SDK into a new project with the `blood pkg add` commands in the README and
# docs/installation.md, pointed at this checkout, and checks the README's server and an HTTP client.
# Inside this workspace Blood doesn't check the capabilities packages grant each other; here it
# does.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
rev=$(git -C "$root" rev-parse HEAD)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export BLOOD_PKG_ALLOW_LOCAL=1

cd "$work"
blood new app >/dev/null
cd app

# The documented install commands, with the GitHub branch replaced by this checkout.
python3 - "file://$root" "$rev" "$root/README.md" "$root/docs/installation.md" > add.sh <<'EOF'
import re, shlex, sys
url, rev, *files = sys.argv[1:]
lines = [l for f in files for l in open(f).read().replace("\\\n", " ").splitlines()]
for line in dict.fromkeys(l.strip() for l in lines):
    if not line.startswith("blood pkg add"):
        continue
    line = re.sub(r"github:dbettin/bloody-mcp(@\S+| --branch=\S+)", f"{shlex.quote(url)} --rev={rev}", line)
    print(line)
EOF
echo "Install commands:"
sed 's/^/  /' add.sh

# The first add of a package with transitive capabilities prints the grants to paste.
while read -r cmd; do
  if ! out=$(eval "$cmd" 2>&1); then
    grants=$(printf '%s\n' "$out" | sed -n 's/^ *grants: *//p')
    if [ -z "$grants" ]; then
      printf '%s\n' "$out"
      exit 1
    fi
    python3 - "$grants" <<'EOF'
import sys
grants = [g for g in sys.argv[1].splitlines() if g.strip()]
s = open("package.blood").read()
if "grants: [" in s:
    i = s.index("grants: [") + len("grants: [")
    s = s[:i] + "\n" + "\n".join("        " + g for g in grants) + s[i:]
else:
    i = s.rindex("}")
    s = s[:i] + "    grants: [\n" + "\n".join("        " + g for g in grants) + "\n    ]\n" + s[i:]
open("package.blood", "w").write(s)
EOF
    eval "$cmd" >/dev/null
  fi
done < add.sh

# The README's server, with its stdio main and then the HTTP main in docs/http.md.
for transport in "bloody_mcp.stdio.serve(" "bloody_mcp.http.serve("; do
  python3 - "$transport" "$root/README.md" "$root/docs/http.md" > main.blood <<'EOF'
import re, sys
blocks = [b for f in sys.argv[2:] for b in re.findall(r"```rust\n(.*?)```", open(f).read(), re.S)]
server = next(b for b in blocks if "pub fn main" in b and "bloody_mcp.stdio.serve(" in b)
main = next(b for b in blocks if "pub fn main" in b and sys.argv[1] in b)
server = re.sub(r"^namespace \w+\n", "", server)
print("namespace app\n\n" + server[:server.index("pub fn main")] + main[main.index("pub fn main"):])
EOF
  blood check
done

# An HTTP client, which names the `http` package's own types.
sed 's/^namespace http_client/namespace app/' "$root/examples/http-client/main.blood" > main.blood
blood check
echo "install: the documented install commands, server and HTTP client check against $rev"
