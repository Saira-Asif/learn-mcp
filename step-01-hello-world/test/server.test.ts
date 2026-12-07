import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

interface ToolCallResponse {
  result?: {
    content?: Array<{ type: string; text?: string }>;
    isError?: boolean;
    structuredContent?: { greeting?: string };
  };
  error?: { message: string };
}

describe("greet tool concurrency", () => {
  it("keeps 20 concurrent greetings paired with their own names", async () => {
    const names = Array.from({ length: 20 }, (_, index) => `learner-${index + 1}`);

    const responses = await Promise.all(
      names.map(async (name, index) => {
        const request = new Request("https://stockroom.test/mcp", {
          method: "POST",
          headers: {
            Accept: "application/json, text/event-stream",
            "Content-Type": "application/json",
            "MCP-Protocol-Version": "2026-07-28",
            "Mcp-Method": "tools/call",
            "Mcp-Name": "greet",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: index + 1,
            method: "tools/call",
            params: {
              name: "greet",
              arguments: { name },
              _meta: {
                "io.modelcontextprotocol/protocolVersion": "2026-07-28",
                "io.modelcontextprotocol/clientCapabilities": {},
              },
            },
          }),
        });

        const response = await exports.default.fetch(request);
        expect(response.status).toBe(200);
        return (await response.json()) as ToolCallResponse;
      }),
    );

    expect(responses).toHaveLength(20);
    responses.forEach((response, index) => {
      const expectedGreeting = `Hello, ${names[index]}!`;

      expect(response.error).toBeUndefined();
      expect(response.result?.isError).not.toBe(true);
      expect(response.result?.structuredContent?.greeting).toBe(expectedGreeting);
      expect(response.result?.content?.[0]?.text).toBe(expectedGreeting);
    });
  }, 20_000);
});
