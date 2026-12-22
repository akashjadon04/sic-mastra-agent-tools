import { readFileSync } from "node:fs";
import { createPublicClient, http, getAddress } from "viem";
import { createSicClient, hashPayload } from "sic-escrow-mcp";
import { createSicTools } from "./tools.js";
import { createSicAgents } from "./agents.js";
import { ANVIL } from "./anvil-fixtures.js";
import { scriptedModel } from "./scripted-model.js";
import { z } from "zod";

const rpcUrl = "http://127.0.0.1:18545";
const probe = createPublicClient({ transport: http(rpcUrl) });
if (await probe.getChainId() !== 31337) throw new Error("Demo requires the local Anvil chain 31337");
const file = process.env.SIC_LOCAL_BROADCAST;
if (!file) throw new Error("Run npm run demo to deploy the local fixtures");
const broadcast = JSON.parse(readFileSync(file, "utf8"));
const find = (name: string) => {
  const address = broadcast.transactions.find((t: any) => t.transactionType === "CREATE" && t.contractName === name)?.contractAddress;
  if (!address) throw new Error(`Missing ${name} deployment`);
  return getAddress(address);
};
const escrow = find("SICEscrow"), usdc = find("MockUSDC");
const poster = await createSicClient({ rpcUrl, escrow, usdc, privateKey: ANVIL.poster.privateKey });
const worker = await createSicClient({ rpcUrl, escrow, usdc, privateKey: ANVIL.worker.privateKey });
const tools = createSicTools({ reader: poster, clients: { poster, worker }, allowWrites: true, approveAcceptance: task => task.resultHash === hashPayload("42") });
const agents = createSicAgents(tools, scriptedModel);
console.log("Mastra agents:", agents.poster.id, agents.worker.id);
const call = async (agent: typeof agents.poster | typeof agents.worker, tool: string, input: unknown) => {
  const response = await agent.generate(JSON.stringify({ tool, input }), { maxSteps: 2 });
  const result = response.toolResults[0];
  if (!result || result.payload.isError) throw new Error(`Agent tool ${tool} failed: ${JSON.stringify(result ?? response.text)}`);
  return result.payload.result;
};
const config = await poster.readConfig();
const before = await worker.balanceOf(worker.account);
const treasuryBefore = await poster.balanceOf(config.feeRecipient);
const posterBefore = await poster.balanceOf(poster.account);
const quantity = 100_000_000n;
const quote = await call(agents.poster, "quote", { amount: quantity.toString() });
console.log("1. Fee quote", quote);
const posted = z.object({ taskId: z.string(), hash: z.string() }).parse(await call(agents.poster, "post", {
  amount: quantity.toString(), deadline: Math.floor(Date.now()/1000)+86400,
  spec: "Return the sum of 19 and 23.",
}));
console.log("2. Posted task", posted.taskId, posted.hash);
await call(agents.worker, "claim", { taskId: posted.taskId });
console.log("3. Worker claimed");
await call(agents.worker, "submit", { taskId: posted.taskId, result: "42" });
console.log("4. Worker submitted result");
await call(agents.poster, "accept", { taskId: posted.taskId });
console.log("5. Poster accepted");
const task = await poster.readTask(BigInt(posted.taskId));
const net = (await worker.balanceOf(worker.account)) - before;
const fee = (await poster.balanceOf(config.feeRecipient)) - treasuryBefore;
if (net !== 99_500_000n || fee !== 500_000n || await poster.balanceOf(poster.account) !== posterBefore - quantity ||
    await poster.balanceOf(escrow) !== 0n || task.statusName !== "Accepted") throw new Error("Settlement assertions failed");
console.log("6. Local mock settlement verified: worker=99.5, fee=0.5 USDC; task", task.statusName);
