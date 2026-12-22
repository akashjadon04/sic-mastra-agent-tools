import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { SicClient, SicReader } from "sic-escrow-mcp";

type Clients = { poster: SicClient; worker: SicClient };
type Options = { reader: SicReader; clients?: Clients; allowWrites?: boolean; mainnetOptIn?: boolean; approveAcceptance?: (task: Awaited<ReturnType<SicReader["readTask"]>>) => boolean | Promise<boolean> };
const id = z.string().regex(/^[1-9][0-9]*$/);
const amount = z.string().regex(/^[1-9][0-9]*$/);
const json = (value: unknown) => JSON.parse(JSON.stringify(value, (_, v) => typeof v === "bigint" ? v.toString() : v));

export function createSicTools(options: Options) {
  const { reader } = options;
  function writer(role: keyof Clients): SicClient {
    if (options.allowWrites !== true || !options.clients) throw new Error("Writes are disabled");
    if (![31337, 1337, 84532, 8453].includes(reader.chainId)) throw new Error("Unsupported chain");
    if (reader.chainId === 8453 && (!options.mainnetOptIn || process.env.SIC_MAINNET !== "true")) throw new Error("Base mainnet requires explicit opt-in");
    const client = options.clients[role];
    if (client.chainId !== reader.chainId || client.escrow !== reader.escrow || client.usdc !== reader.usdc)
      throw new Error("Client and reader must use the same chain and contracts");
    return client;
  }
  const quote = createTool({
    id: "sic-quote", description: "Quote the fee and net amount in USDC base units.",
    inputSchema: z.object({ amount: amount }),
    execute: async ({ amount }) => json(await reader.quoteFee(BigInt(amount))),
  });
  const list = createTool({
    id: "sic-list", description: "List SIC tasks.",
    inputSchema: z.object({}), execute: async () => json(await reader.listTasks()),
  });
  const read = createTool({
    id: "sic-read", description: "Read a task by its ID.",
    inputSchema: z.object({ taskId: id }), execute: async ({ taskId }) => json(await reader.readTask(BigInt(taskId))),
  });
  const postSchema = z.object({ amount, deadline: z.number().int().positive(), spec: z.string().min(1), worker: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional() });
  const post = createTool({
    id: "sic-post", description: "Post a task for a worker. Requires host-enabled writes.",
    inputSchema: postSchema,
    execute: async (raw) => {
      const input = postSchema.parse(raw);
      const value = BigInt(input.amount);
      if (value > 100_000_000n) throw new Error("Amount exceeds 100 USDC");
      const poster = writer("poster");
      return json(input.worker
        ? await poster.postAndAssign(value, BigInt(input.deadline), input.spec, input.worker as `0x${string}`)
        : await poster.postTask(value, BigInt(input.deadline), input.spec));
    },
  });
  const claim = createTool({
    id: "sic-claim", description: "Claim an open task. Requires host-enabled writes.",
    inputSchema: z.object({ taskId: id }), execute: async ({ taskId }) => json(await writer("worker").claimTask(BigInt(taskId))),
  });
  const submit = createTool({
    id: "sic-submit", description: "Submit a result as the worker. Requires host-enabled writes.",
    inputSchema: z.object({ taskId: id, result: z.string().min(1) }),
    execute: async ({ taskId, result }) => json(await writer("worker").submitResult(BigInt(taskId), result)),
  });
  const accept = createTool({
    id: "sic-accept", description: "Accept a submitted result as the poster. Requires host-enabled writes.",
    inputSchema: z.object({ taskId: id }), execute: async ({ taskId }) => {
      const poster = writer("poster");
      const task = await reader.readTask(BigInt(taskId));
      if (task.statusName !== "Submitted" || !options.approveAcceptance || !await options.approveAcceptance(task))
        throw new Error("Host approval of the submitted result is required");
      return json(await poster.acceptTask(BigInt(taskId)));
    },
  });
  return { readOnly: { quote, list, read }, poster: { post, accept }, worker: { claim, submit } };
}
