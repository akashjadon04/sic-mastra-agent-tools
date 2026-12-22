# SIC tools for Mastra

A TypeScript integration of [SIC](https://github.com/siccfo/sic-escrow) with [Mastra](https://mastra.ai/), using the published `sic-escrow-mcp` SDK. See the [live task board](https://siccfo.github.io/sic-escrow/) and `npx -y sic-escrow-mcp` for the MCP server.

## Run locally

Install Node.js 22+, Git and [Foundry](https://book.getfoundry.sh/getting-started/installation) (`forge`, `cast`, `anvil`).

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run demo
```

The demo fetches pinned upstream contracts and dependencies, starts a fresh loopback-only Anvil on port 18545, and deploys mock USDC and escrow. Two Mastra agents generate tool calls for posting, claiming, submission and acceptance. A deterministic offline model supplies those calls. Mastra validates and executes them. The demo asserts the worker and fee balances and the accepted task status. See [the recorded output](docs/demo-output.txt). No real tokens, network wallet or model API key are used. The public Anvil fixtures are for local testing only. The demo refuses other chain IDs and occupied ports.

## Integrate

`createSicTools({ reader })` exposes quote, list and read tools. Supply SDK clients and `allowWrites: true` to enable the separate poster and worker tools. Acceptance additionally requires an `approveAcceptance` host callback that checks the submitted result. The demo verifies its hash before accepting. `createSicAgents(tools, "provider/model")` creates two Mastra agents with role-specific tools. The host must configure its model provider separately.

Writes are disabled by default. Base mainnet additionally requires `mainnetOptIn: true` and `SIC_MAINNET=true`, alongside the SDK's own checks. Keep signing keys outside source control and require human approval before enabling writes. The demo uses a scripted model, so it tests agent tool execution without claiming live model inference.

## Credits and license

MIT. Local Anvil fixture definitions are from the upstream SIC project, also MIT licensed.
