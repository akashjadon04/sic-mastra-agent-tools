import type { LanguageModelV3 } from "@ai-sdk/provider";

/** Deterministic, offline model for the integration demo. Each request asks
 * for one tool call. Mastra validates and executes the tool itself. */
export const scriptedModel: LanguageModelV3 = {
  specificationVersion: "v3", provider: "local-demo", modelId: "scripted", supportedUrls: {},
  async doGenerate({ prompt }) {
    const last = prompt.at(-1);
    const usage = {
      inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 0, text: 0, reasoning: 0 },
    };
    if (last?.role === "tool") {
      return { content: [{ type: "text", text: "Tool execution finished." }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] };
    }
    if (last?.role !== "user" || !Array.isArray(last.content)) throw new Error("Expected a demo request");
    const part = last.content.find(p => p.type === "text");
    if (!part || part.type !== "text") throw new Error("Missing demo request");
    const request = JSON.parse(part.text) as { tool: string; input: unknown };
    return {
      content: [{ type: "tool-call", toolCallId: `demo-${request.tool}`, toolName: request.tool, input: JSON.stringify(request.input) }],
      finishReason: { unified: "tool-calls", raw: "tool-calls" }, usage, warnings: [],
    };
  },
  async doStream() { throw new Error("The scripted demo uses generate(), not streaming"); },
};
