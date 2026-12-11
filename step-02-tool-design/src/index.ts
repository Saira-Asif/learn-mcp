import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env as workerEnv } from "cloudflare:workers";
import { z } from "zod";

const noteSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  content: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

const noteIdInput = z
  .string("Provide the note ID as a UUID.")
  .uuid("Provide a valid note UUID. Use list_notes to find a note ID.")
  .describe("The UUID of the note to retrieve or delete.");

const notePreviewSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  preview: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

type Note = z.infer<typeof noteSchema>;

const noteKey = (id: string) => `note:${id}`;
const previewLength = 160;

function toolError(message: string) {
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}

function readNote(raw: string): Note | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = noteSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "stockroom-tool-design",
    version: "1.0.0",
  });

  server.registerTool(
    "list_notes",
    {
      description:
        "List saved notes as short previews. Use this when someone wants to browse or find a note; use get_note when they need the full content. Returns at most the requested page size and a cursor when more notes are available.",
      inputSchema: z.object({
        limit: z
          .number("Choose a whole-number page size from 1 to 50.")
          .int("Choose a whole-number page size from 1 to 50.")
          .min(1, "Choose a page size from 1 to 50.")
          .max(50, "Choose a page size from 1 to 50.")
          .default(20)
          .describe("Number of note previews to return; choose 1–50, default 20."),
        cursor: z
          .string("Provide the pagination cursor as text.")
          .trim()
          .min(
            1,
            "The cursor is empty. Use a cursor from the previous list_notes result, or omit it to start at the first page.",
          )
          .max(
            4096,
            "The cursor is too long. Use the cursor from the previous list_notes result, or omit it to start at the first page.",
          )
          .optional()
          .describe("Cursor from the previous list_notes result; omit for the first page."),
      }),
      outputSchema: z.object({
        notes: z.array(notePreviewSchema),
        nextCursor: z.string().nullable(),
        hasMore: z.boolean(),
      }),
      annotations: {
        title: "List notes",
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async ({ limit, cursor }) => {
      try {
        const page = await workerEnv.NOTES.list({
          prefix: "note:",
          limit,
          ...(cursor ? { cursor } : {}),
        });
        const stored = await Promise.all(
          page.keys.map(({ name }) => workerEnv.NOTES.get(name)),
        );
        const notes: Note[] = [];

        for (const value of stored) {
          if (value === null) continue;
          const note = readNote(value);
          if (!note) {
            return toolError("A saved note could not be read. Try again later.");
          }
          notes.push(note);
        }

        const previews = notes.map(({ id, title, content, createdAt, updatedAt }) => ({
          id,
          title,
          preview:
            content.length > previewLength
              ? `${content.slice(0, previewLength)}…`
              : content,
          createdAt,
          updatedAt,
        }));
        const result = {
          notes: previews,
          nextCursor: page.list_complete ? null : (page.cursor ?? null),
          hasMore: !page.list_complete,
        };

        return {
          content: [
            {
              type: "text" as const,
              text: previews.length
                ? `Found ${previews.length} note${previews.length === 1 ? "" : "s"} on this page:\n${previews.map(({ title, preview }) => `- ${title}: ${preview}`).join("\n")}${result.hasMore ? "\nMore notes are available on the next page." : ""}`
                : "No notes found.",
            },
          ],
          structuredContent: result,
        };
      } catch {
        return cursor
          ? toolError(
              "Could not continue this note page. The cursor may be invalid or notes may be temporarily unavailable; retry with a recent list_notes cursor or omit it to start over.",
            )
          : toolError("Notes are temporarily unavailable. Try listing them again.");
      }
    },
  );

  server.registerTool(
    "get_note",
    {
      description:
        "Get one saved note's full title and content by its ID. Use this when someone asks to read or inspect a specific note; use list_notes first if they have not identified the note. Returns a not-found error with a recovery hint when the ID does not exist.",
      inputSchema: z.object({
        id: noteIdInput,
      }),
      outputSchema: z.object({ note: noteSchema }),
      annotations: {
        title: "Get note",
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async ({ id }) => {
      try {
        const raw = await workerEnv.NOTES.get(noteKey(id));
        if (raw === null) {
          return toolError(`No note was found with ID ${id}. Use list_notes to find available notes.`);
        }
        const note = readNote(raw);
        if (!note) return toolError("This saved note could not be read. Try again later.");

        return {
          content: [{ type: "text" as const, text: `Title: ${note.title}\nContent: ${note.content}` }],
          structuredContent: { note },
        };
      } catch {
        return toolError("Notes are temporarily unavailable. Try retrieving the note again.");
      }
    },
  );

  server.registerTool(
    "create_note",
    {
      description:
        "Create a saved note with a title and content. Use this when someone asks to save or remember new information. Returns the new note, including its ID for later retrieval or deletion.",
      inputSchema: z.object({
        title: z
          .string("Provide the note title as text.")
          .trim()
          .min(1, "A note title is required. Provide 1–120 characters.")
          .max(120, "A note title must be 120 characters or fewer.")
          .describe("A short note title, 1–120 characters."),
        content: z
          .string("Provide the note content as text.")
          .trim()
          .min(1, "Note content is required. Provide 1–5,000 characters.")
          .max(5000, "Note content must be 5,000 characters or fewer.")
          .describe("The note text, 1–5,000 characters."),
      }),
      outputSchema: z.object({ note: noteSchema }),
      annotations: {
        title: "Create note",
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ title, content }) => {
      const now = new Date().toISOString();
      const note: Note = {
        id: crypto.randomUUID(),
        title,
        content,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await workerEnv.NOTES.put(noteKey(note.id), JSON.stringify(note));
        return {
          content: [{ type: "text" as const, text: `Created note “${title}” with ID ${note.id}.` }],
          structuredContent: { note },
        };
      } catch {
        return toolError("The note could not be saved. Try creating it again.");
      }
    },
  );

  server.registerTool(
    "delete_note",
    {
      description:
        "Permanently delete one saved note by its ID. Use this only when someone asks to remove a specific note; use list_notes first if they have not identified it. Returns a not-found error when the ID does not exist.",
      inputSchema: z.object({
        id: noteIdInput,
      }),
      outputSchema: z.object({ deleted: z.boolean(), id: z.string().uuid() }),
      annotations: {
        title: "Delete note",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ id }) => {
      try {
        const key = noteKey(id);
        const existing = await workerEnv.NOTES.get(key);
        if (existing === null) {
          return toolError(`No note was found with ID ${id}. Use list_notes to find available notes.`);
        }
        await workerEnv.NOTES.delete(key);
        return {
          content: [{ type: "text" as const, text: `Deleted note ${id}.` }],
          structuredContent: { deleted: true, id },
        };
      } catch {
        return toolError("The note could not be deleted. Try again later.");
      }
    },
  );

  return server;
}

// KV is shared across Worker instances; in-memory notes could disappear or be invisible to the next request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
