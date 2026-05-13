export { ClaudeBackend } from "./claude.js";
export { OllamaBackend } from "./ollama.js";
export type { LlmBackend, ToolDefinition, ToolCall, ToolResult, ConversationMessage, LlmTurn } from "./types.js";

export interface LlmConfig {
  backend: "claude" | "ollama";
  apiKey?: string;
  model?: string;
  ollamaUrl?: string;
}

export async function createLlm(config: LlmConfig) {
  if (config.backend === "ollama") {
    const { OllamaBackend } = await import("./ollama.js");
    return new OllamaBackend(config.ollamaUrl, config.model);
  }
  const { ClaudeBackend } = await import("./claude.js");
  return new ClaudeBackend(config.apiKey, config.model);
}
