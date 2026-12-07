#!/usr/bin/env sh
set -eu

REPO="https://github.com/vamsikrishna726/opencode-go-allowance-meter.git"
PLUGIN_NAME="go-allowance-meter"
ENTRY="./plugins/$PLUGIN_NAME"

CONFIG_DIR="${OPENCODE_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/opencode}"
PLUGINS_DIR="$CONFIG_DIR/plugins"
TARGET="$PLUGINS_DIR/$PLUGIN_NAME"
CONFIG="$CONFIG_DIR/opencode.json"
JSONC="$CONFIG_DIR/opencode.jsonc"

mkdir -p "$PLUGINS_DIR"

if [ -d "$TARGET/.git" ]; then
  echo "Updating $TARGET"
  git -C "$TARGET" pull --ff-only
elif [ -e "$TARGET" ]; then
  TMP="$(mktemp -d)"
  echo "Installing into existing $TARGET"
  git clone --depth 1 "$REPO" "$TMP"
  cp -R "$TMP"/. "$TARGET"/
  rm -rf "$TMP"
else
  echo "Installing to $TARGET"
  git clone --depth 1 "$REPO" "$TARGET"
fi

if [ ! -f "$CONFIG" ] && [ -f "$JSONC" ]; then
  echo
  echo "Found $JSONC."
  echo "Add \"$ENTRY\" to its plugins array manually, then run /reload in OpenCode."
  exit 0
fi

if command -v node >/dev/null 2>&1; then
  node - "$CONFIG" "$ENTRY" <<'NODE'
const fs = require("fs")
const file = process.argv[2]
const entry = process.argv[3]
let config = {}
if (fs.existsSync(file)) {
  try {
    config = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""))
  } catch (error) {
    console.error(`Could not parse ${file}: ${error.message}`)
    console.error(`Add "${entry}" to its plugins array manually.`)
    process.exit(2)
  }
}
if (!Array.isArray(config.plugins)) config.plugins = []
const already = config.plugins.some((plugin) =>
  typeof plugin === "string"
    ? plugin === entry || plugin.includes("opencode-go-allowance-meter")
    : plugin && typeof plugin === "object" && String(plugin.package ?? "").includes("opencode-go-allowance-meter"),
)
if (!already) config.plugins.push(entry)
if (!config.$schema) config.$schema = "https://opencode.ai/config.json"
fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n")
NODE
elif command -v python3 >/dev/null 2>&1; then
  python3 - "$CONFIG" "$ENTRY" <<'PY'
import json
import os
import sys

file, entry = sys.argv[1], sys.argv[2]
config = {}
if os.path.exists(file):
    try:
        with open(file, encoding="utf-8-sig") as handle:
            config = json.load(handle)
    except Exception as error:
        print(f"Could not parse {file}: {error}", file=sys.stderr)
        print(f'Add "{entry}" to its plugins array manually.', file=sys.stderr)
        sys.exit(2)

config.setdefault("plugins", [])

def installed(plugin):
    if isinstance(plugin, str):
        return plugin == entry or "opencode-go-allowance-meter" in plugin
    if isinstance(plugin, dict):
        return "opencode-go-allowance-meter" in str(plugin.get("package", ""))
    return False

if not any(installed(plugin) for plugin in config["plugins"]):
    config["plugins"].append(entry)
config.setdefault("$schema", "https://opencode.ai/config.json")

with open(file, "w") as handle:
    json.dump(config, handle, indent=2)
    handle.write("\n")
PY
else
  echo
  echo "Node.js or Python 3 is required to update $CONFIG automatically."
  echo "Add \"$ENTRY\" to its plugins array manually, then run /reload in OpenCode."
  exit 1
fi

echo
echo "Installed Go Allowance Meter."
echo "OpenCode reloads plugins automatically; run /reload if it does not appear."
