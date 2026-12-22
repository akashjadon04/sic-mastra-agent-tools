import { Agent } from "@mastra/core/agent";
import type { LanguageModelV3 } from "@ai-sdk/provider";
import { createSicTools } from "./tools.js";

export function createSicAgents(tools: ReturnType<typeof createSicTools>, model: `${string}/${string}` | LanguageModelV3) {
  return {
    poster: new Agent({
      id: "sic-poster", name: "SIC poster", model,
      instructions: "Inspect tasks and fees. Post or accept only when the host has authorized the action.",
      tools: { ...tools.readOnly, ...tools.poster },
    }),
    worker: new Agent({
      id: "sic-worker", name: "SIC worker", model,
      instructions: "Inspect tasks and submit only the requested result for an assigned task.",
      tools: { ...tools.readOnly, ...tools.worker },
    }),
  };
}
