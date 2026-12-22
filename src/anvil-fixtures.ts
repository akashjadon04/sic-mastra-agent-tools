/**
 * Public Anvil development accounts from the Foundry book.
 * These keys are published, shared by every local Anvil, and hold no value.
 * The two-agent demo refuses to sign with them unless the RPC chain id is 31337 or 1337.
 */
export const ANVIL = {
  treasury: {
    address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  },
  arbiter: {
    address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  },
  poster: {
    address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    privateKey: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  },
  worker: {
    address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
    privateKey: "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
  },
} as const;
