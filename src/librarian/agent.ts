import type { LlmBackend, ConversationMessage, ToolDefinition } from "./backends/types.js";

const SYSTEM_PROMPT = `You are a knowledge base assistant. You have access to an identity-filtered \
knowledge base via tools. The policy automatically restricts which documents you can retrieve — \
you will only ever see documents that the user's identity is permitted to read.

When answering:
- Use query_kb to search for relevant documents first.
- Use get_kb_file to fetch a specific file when you need its full content.
- Base your answer only on documents you retrieve. Never invent information.
- If the KB has no relevant documents, say so clearly.
- Be concise and cite the source file path for key facts.`;

const GATEKEEPER_TOOLS: ToolDefinition[] = [
  {
    name: "query_kb",
    description:
      "Search the knowledge base. Returns policy-filtered excerpts relevant to your query.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "Natural language search query" } },
      required: ["query"],
    },
  },
  {
    name: "get_kb_file",
    description:
      "Retrieve the full content of a specific knowledge base file by its path.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Relative file path, e.g. engineering/arch.md" },
      },
      required: ["path"],
    },
  },
];

export interface AgentOptions {
  gatekeeperUrl: string;
  token: string;
  llm: LlmBackend;
  maxTurns?: number;
  onToolCall?: (name: string, input: Record<string, unknown>) => void;
}

export class LibrarianAgent {
  private opts: Required<AgentOptions>;

  constructor(opts: AgentOptions) {
    this.opts = { maxTurns: 6, onToolCall: () => {}, ...opts };
  }

  async ask(question: string): Promise<string> {
    const messages: ConversationMessage[] = [{ role: "user", content: question }];

    for (let turn = 0; turn < this.opts.maxTurns; turn++) {
      const response = await this.opts.llm.chat(SYSTEM_PROMPT, messages, GATEKEEPER_TOOLS);

      if (response.text) return response.text;

      if (!response.toolCalls || response.toolCalls.length === 0) {
        return "No answer could be generated.";
      }

      // Record the assistant's tool calls
      messages.push({ role: "assistant", content: "", toolCalls: response.toolCalls });

      // Execute each tool call against gatekeeper
      const results = await Promise.all(
        response.toolCalls.map(async (tc) => {
          this.opts.onToolCall(tc.name, tc.input);
          const content = await this.callGatekeeper(tc.name, tc.input);
          return { id: tc.id, content };
        })
      );

      messages.push({ role: "tool", results });
    }

    return "Reached max turns without a final answer.";
  }

  private async callGatekeeper(
    toolName: string,
    input: Record<string, unknown>
  ): Promise<string> {
    const res = await fetch(`${this.opts.gatekeeperUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${this.opts.token}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "tools/call",
        params: { name: toolName, arguments: input },
        id: 1,
      }),
    });

    const ct = res.headers.get("content-type") ?? "";
    let body: { result?: { content: Array<{ text: string }>; isError?: boolean }; error?: unknown };

    if (ct.includes("text/event-stream")) {
      const text = await res.text();
      for (const line of text.split("\n")) {
        if (line.startsWith("data: ")) {
          body = JSON.parse(line.slice(6));
          break;
        }
      }
      body ??= {};
    } else {
      body = await res.json();
    }

    if (body.error) return `Error: ${JSON.stringify(body.error)}`;
    if (body.result?.isError) return body.result.content[0]?.text ?? "Error";
    return body.result?.content[0]?.text ?? "No content returned";
  }
}
