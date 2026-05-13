import Anthropic from "@anthropic-ai/sdk";
import type { LlmBackend, LlmTurn, ToolDefinition, ConversationMessage } from "./types.js";

export class ClaudeBackend implements LlmBackend {
  name = "claude";
  private client: Anthropic;
  private model: string;

  constructor(apiKey?: string, model = "claude-haiku-4-5-20251001") {
    this.client = new Anthropic({ apiKey: apiKey ?? process.env.ANTHROPIC_API_KEY });
    this.model = model;
  }

  async chat(
    systemPrompt: string,
    messages: ConversationMessage[],
    tools: ToolDefinition[]
  ): Promise<LlmTurn> {
    const anthropicMessages = toAnthropicMessages(messages);

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system: systemPrompt,
      tools: tools as Anthropic.Tool[],
      messages: anthropicMessages,
    });

    if (response.stop_reason === "tool_use") {
      const toolCalls = response.content
        .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
        .map((b) => ({ id: b.id, name: b.name, input: b.input as Record<string, unknown> }));
      return { toolCalls };
    }

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return { text };
  }
}

function toAnthropicMessages(messages: ConversationMessage[]): Anthropic.MessageParam[] {
  const result: Anthropic.MessageParam[] = [];

  for (const msg of messages) {
    if (msg.role === "user") {
      result.push({ role: "user", content: msg.content });
    } else if (msg.role === "assistant") {
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        result.push({
          role: "assistant",
          content: msg.toolCalls.map((tc) => ({
            type: "tool_use" as const,
            id: tc.id,
            name: tc.name,
            input: tc.input,
          })),
        });
      } else {
        result.push({ role: "assistant", content: msg.content ?? "" });
      }
    } else if (msg.role === "tool") {
      result.push({
        role: "user",
        content: msg.results.map((r) => ({
          type: "tool_result" as const,
          tool_use_id: r.id,
          content: r.content,
        })),
      });
    }
  }

  return result;
}
