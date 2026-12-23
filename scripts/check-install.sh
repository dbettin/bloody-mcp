#!/usr/bin/env bash
# Installs the SDK into a new project with the README's `blood pkg add` commands, pointed at
# this checkout, and checks the README's quick start against it. Inside this workspace Blood
# doesn't check the capabilities packages grant each other; here it does.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
rev=$(git -C "$root" rev-parse HEAD)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export BLOOD_PKG_ALLOW_LOCAL=1

cd "$work"
blood new app >/dev/null
cd app

# The README's install commands, with the GitHub tag replaced by this checkout.
python3 - "$root/README.md" "file://$root" "$rev" > add.sh <<'EOF'
import re, shlex, sys
readme, url, rev = sys.argv[1:]
text = open(readme).read().replace("\\\n", " ")
for line in text.splitlines():
    line = line.strip()
    if not line.startswith("blood pkg add"):
        continue
    line = re.sub(r"github:dbettin/blood-mcp-sdk(@\S+| --branch=\S+)", f"{shlex.quote(url)} --rev={rev}", line)
    print(line)
EOF
echo "README install commands:"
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

# The quick start's server, plus the same handler served over HTTP.
python3 - "$root/README.md" > main.blood <<'EOF'
import re, sys
blocks = re.findall(r"```rust\n(.*?)```", open(sys.argv[1]).read(), re.S)
server = next(b for b in blocks if "pub fn main" in b and "serve_stdio" in b)
print("namespace app\n\n" + re.sub(r"^namespace \w+\n", "", server))
print('''
pub fn serve_http() -> bool needs { std.sys.Net, std.sys.Poll, std.sys.Clock, std.sys.Random, std.tasks.Tasks, mcp.http.Hooks } {
    try {
        provide { Weather } { mcp.http.serve(8000)? }
        true
    } catch {
        std.sys.IoError { .. } => false,
        _ => false,
    }
}''')
EOF

blood check
echo "install: the README's install commands and quick start check against $rev"
