import test from "node:test";
import { isValidationError } from "@mastra/core/tools";
import assert from "node:assert/strict";
import type { SicClient, SicReader } from "sic-escrow-mcp";
import { createSicTools } from "./tools.js";
const reader = {
  chainId: 31337, escrow: "0x1", usdc: "0x2",
  quoteFee: async (a: bigint) => ({ fee: a / 200n, workerNet: a - a / 200n }),
  listTasks: async () => [], readTask: async (id: bigint) => ({ id }),
} as unknown as SicReader;
const invoke = async (tool: any, input: unknown) => tool.execute(input, {});
test("read tools serialize amounts without losing precision", async () => {
  const tools = createSicTools({ reader });
  assert.deepEqual(await invoke(tools.readOnly.quote, { amount: "100000000" }), { fee: "500000", workerNet: "99500000" });
  assert.deepEqual(await invoke(tools.readOnly.read, { taskId: "9007199254740993" }), { id: "9007199254740993" });
});
test("writes are disabled by default even when clients are present", async () => {
  const client = reader as SicClient;
  const tools = createSicTools({ reader, clients: { poster: client, worker: client } });
  await assert.rejects(invoke(tools.worker.claim, { taskId: "1" }), /Writes are disabled/);
});
test("mainnet requires both host opt-in and environment opt-in", async () => {
  const main = { ...reader, chainId: 8453 } as SicClient;
  const tools = createSicTools({ reader: main, clients: { poster: main, worker: main }, allowWrites: true, mainnetOptIn: false });
  await assert.rejects(invoke(tools.worker.claim, { taskId: "1" }), /mainnet requires explicit opt-in/);
});
test("mismatched clients cannot write", async () => {
  const client = { ...reader, escrow: "0x3" } as unknown as SicClient;
  const tools = createSicTools({ reader, clients: { poster: client, worker: client }, allowWrites: true });
  await assert.rejects(invoke(tools.worker.claim, { taskId: "1" }), /same chain and contracts/);
});
test("amount ceiling applies before posting", async () => {
  const tools = createSicTools({ reader });
  await assert.rejects(invoke(tools.poster.post, { amount: "100000001", deadline: 1900000000, spec: "test" }), /exceeds 100/);
});
test("acceptance requires host approval of the submitted result", async () => {
  const client = reader as SicClient;
  const tools = createSicTools({ reader, clients: { poster: client, worker: client }, allowWrites: true });
  await assert.rejects(invoke(tools.poster.accept, { taskId: "1" }), /Host approval/);
});
test("direct posting rejects negative amounts", async () => {
  const tools = createSicTools({ reader });
  assert.ok(isValidationError(await invoke(tools.poster.post, { amount: "-1", deadline: 1900000000, spec: "test" })));
});
