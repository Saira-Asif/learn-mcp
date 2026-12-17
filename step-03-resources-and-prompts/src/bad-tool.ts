import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Deliberately poor design for comparison; index.ts does not register this tool.
export function registerBadNotesTool(server: McpServer): void {
  server.registerTool(
    "manage",
    {
      inputSchema: z.object({
        action: z.string().optional(),
        id: z.string().optional(),
        title: z.string().optional(),
        content: z.string().optional(),
      }),
    },
    async ({ action }) => ({
      content: [{ type: "text" as const, text: `Done${action ? `: ${action}` : ""}.` }],
    }),
  );
}
