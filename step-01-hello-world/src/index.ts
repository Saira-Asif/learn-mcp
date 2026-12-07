import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function createServer(): McpServer {
  const server = new McpServer({
    name: "stockroom-hello-world",
    version: "1.0.0",
  });

  server.registerTool(
    "greet",
    {
      description: "Greet a person by name.",
      inputSchema: z.object({
        name: z.string().trim().min(1).max(100).describe("The person's name"),
      }),
      outputSchema: z.object({ greeting: z.string() }),
      annotations: { readOnlyHint: true },
    },
    async ({ name }) => {
      const greeting = `Hello, ${name}!`;
      return {
        content: [{ type: "text", text: greeting }],
        structuredContent: { greeting },
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Get the current time, optionally formatted for an IANA time zone such as Europe/London.",
      inputSchema: z.object({
        timezone: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .optional()
          .describe("An IANA time zone; defaults to UTC"),
      }),
      outputSchema: z.object({
        timezone: z.string(),
        isoTime: z.string(),
        localTime: z.string(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ timezone }) => {
      const resolvedTimezone = timezone ?? "UTC";
      const now = new Date();

      try {
        const localTime = new Intl.DateTimeFormat("en", {
          dateStyle: "full",
          timeStyle: "long",
          timeZone: resolvedTimezone,
        }).format(now);

        return {
          content: [
            {
              type: "text",
              text: `The current time in ${resolvedTimezone} is ${localTime}.`,
            },
          ],
          structuredContent: {
            timezone: resolvedTimezone,
            isoTime: now.toISOString(),
            localTime,
          },
        };
      } catch {
        return {
          content: [
            {
              type: "text",
              text: `Unknown IANA time zone: ${resolvedTimezone}. Try a name such as Europe/London or UTC.`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  return server;
}

// The handler is safe to reuse: its factory creates a new server for every request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
