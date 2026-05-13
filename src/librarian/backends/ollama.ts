import type { LlmBackend, LlmTurn, ToolDefinition, ConversationMessage, ToolCall } from "./types.js";

// Ollama runs locally — no cloud, no API key.
// Install: https://ollama.com  then  ollama pull llama3.2
// Set GK_OLLAMA_URL (default: http://localhost:11434) and GK_OLLAMA_MODEL (default: llama3.2)
export class OllamaBackend implements LlmBackend {
  name = "ollama";
  private baseUrl: string;
  private model: string;

  constructor(baseUrl = "http://localhost:11434", model = "llama3.2") {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.model = model;
  }

  async chat(
    systemPrompt: string,
    messages: ConversationMessage[],
    tools: ToolDefinition[]
  ): Promise<LlmTurn> {
    const ollamaMessages = toOllamaMessages(systemPrompt, messages);

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: ollamaMessages,
        tools: tools.map((t) => ({
          type: "function",
          function: { name: t.name, description: t.description, parameters: t.input_schema },
        })),
        stream: false,
      }),
    });

    if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`);

    const body = (await res.json()) as {
      message: {
        role: string;
        content: string;
        tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>;
      };
    };

    const msg = body.message;

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const toolCalls: ToolCall[] = msg.tool_calls.map((tc, i) => ({
        id: `ollama-tool-${i}`,
        name: tc.function.name,
        input: tc.function.arguments,
      }));
      return { toolCalls };
    }

    return { text: msg.content };
  }
}

function toOllamaMessages(systemPrompt: string, messages: ConversationMessage[]) {
  const result: Array<{ role: string; content: string }> = [
    { role: "system", content: systemPrompt },
  ];

  for (const msg of messages) {
    if (msg.role === "user") {
      result.push({ role: "user", content: msg.content });
    } else if (msg.role === "assistant") {
      result.push({ role: "assistant", content: msg.content ?? "" });
    } else if (msg.role === "tool") {
      for (const r of msg.results) {
        result.push({ role: "tool", content: r.content });
      }
    }
  }

  return result;
}
