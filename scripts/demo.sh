#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for cmd in git forge anvil cast node; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
WORK="$(mktemp -d)"
PID=""
cleanup() {
  if [[ -n "$PID" ]]; then kill "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true; fi
  rm -rf "$WORK"
}
trap cleanup EXIT
if [[ -n "${SIC_SOURCE_DIR:-}" ]]; then
  SOURCE="$SIC_SOURCE_DIR"
else
  SOURCE="$WORK/source"
  git init -q "$SOURCE"
  git -C "$SOURCE" remote add origin https://github.com/siccfo/sic-escrow.git
  git -C "$SOURCE" fetch -q --depth 1 origin 834b12def092c0008672f57defca35391e0a1e04
  git -C "$SOURCE" checkout -q --detach FETCH_HEAD
  mkdir -p "$SOURCE/lib"
  git clone -q --depth 1 --branch v1.11.0 https://github.com/foundry-rs/forge-std.git "$SOURCE/lib/forge-std"
  git clone -q --depth 1 --branch v5.3.0 https://github.com/OpenZeppelin/openzeppelin-contracts.git "$SOURCE/lib/openzeppelin-contracts"
fi
# Refuse to use an existing service on the demo port.
node -e 'const s=require("net").createServer(); s.once("error",()=>process.exit(1)); s.listen(18545,"127.0.0.1",()=>s.close())' || { echo "Port 18545 is occupied"; exit 1; }
anvil --host 127.0.0.1 --port 18545 --chain-id 31337 --silent > "$WORK/anvil.log" 2>&1 &
PID=$!
for _ in $(seq 1 100); do
  kill -0 "$PID" 2>/dev/null || { cat "$WORK/anvil.log"; exit 1; }
  if [[ "$(cast chain-id --rpc-url http://127.0.0.1:18545 2>/dev/null || true)" == "31337" ]]; then break; fi
  sleep 0.1
done
[[ "$(cast chain-id --rpc-url http://127.0.0.1:18545)" == "31337" ]]
# Published Anvil account #0, used only on this fresh local chain.
(
  cd "$SOURCE"
  PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
    forge script script/DeployLocal.s.sol:DeployLocal --rpc-url http://127.0.0.1:18545 --broadcast --non-interactive > "$WORK/deploy.log" 2>&1
) || { tail -30 "$WORK/deploy.log"; exit 1; }
SIC_LOCAL_BROADCAST="$SOURCE/broadcast/DeployLocal.s.sol/31337/run-latest.json" "$ROOT/node_modules/.bin/tsx" "$ROOT/src/demo.ts"
