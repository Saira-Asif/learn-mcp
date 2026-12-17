import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

interface NotePreview {
  id: string;
  title: string;
  preview: string;
}

interface ToolCallResponse {
  result?: {
    content?: Array<{ type: string; text?: string }>;
    isError?: boolean;
    structuredContent?: {
      note?: Note;
      notes?: NotePreview[];
      nextCursor?: string | null;
      hasMore?: boolean;
    };
  };
  error?: { message: string };
}

interface McpResponse {
  result?: {
    contents?: Array<{ uri: string; mimeType?: string; text?: string }>;
    messages?: Array<{
      role: string;
      content: { type: string; text?: string };
    }>;
    prompts?: Array<{ name: string; arguments?: Array<{ name: string; required?: boolean }> }>;
    resources?: Array<{ uri: string; name: string; mimeType?: string }>;
    resourceTemplates?: Array<{ uriTemplate: string; name: string }>;
  };
  error?: { code: number; message: string };
}

const worker = exports as unknown as {
  default: { fetch(request: Request): Promise<Response> };
};

async function callTool(
  name: string,
  id: number,
  args: Record<string, unknown>,
): Promise<ToolCallResponse> {
  const request = new Request("https://stockroom.test/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name,
        arguments: args,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });

  const response = await worker.default.fetch(request);
  expect(response.status).toBe(200);
  return (await response.json()) as ToolCallResponse;
}

async function callMcp(
  method: string,
  id: number,
  params: Record<string, unknown> = {},
): Promise<McpResponse> {
  const request = new Request("https://stockroom.test/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": method,
      ...(typeof params.name === "string"
        ? { "Mcp-Name": params.name }
        : typeof params.uri === "string"
          ? { "Mcp-Name": params.uri }
          : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });

  const response = await worker.default.fetch(request);
  if (response.status !== 200) {
    throw new Error(`MCP ${method} returned ${response.status}: ${await response.text()}`);
  }
  return (await response.json()) as McpResponse;
}

function errorText(response: ToolCallResponse): string {
  return (
    response.result?.content
      ?.map((item) => item.text ?? "")
      .filter(Boolean)
      .join("\n") ?? ""
  );
}

describe("notes tools", () => {
  it("returns a clear text response when no notes are available", async () => {
    const listed = await callTool("list_notes", 8, { limit: 50 });

    expect(listed.result?.structuredContent?.notes).toEqual([]);
    expect(errorText(listed)).toBe("No notes found.");
  });

  it("keeps a created note available to a later request", async () => {
    const created = await callTool("create_note", 1, {
      title: "Call with distributor",
      content: "Ask about the revised delivery schedule.",
    });
    const note = created.result?.structuredContent?.note;

    expect(created.error).toBeUndefined();
    expect(created.result?.isError).not.toBe(true);
    expect(note).toMatchObject({
      title: "Call with distributor",
      content: "Ask about the revised delivery schedule.",
    });
    expect(note?.id).toMatch(/^[0-9a-f-]{36}$/i);

    const retrieved = await callTool("get_note", 2, { id: note?.id });
    expect(retrieved.result?.structuredContent?.note).toMatchObject(note ?? {});
    expect(errorText(retrieved)).toContain("Title: Call with distributor");
    expect(errorText(retrieved)).toContain("Content: Ask about the revised delivery schedule.");
  });

  it("lists note IDs, titles, and previews in structured and text results", async () => {
    const created = await callTool("create_note", 6, {
      title: "Supplier delivery preview test",
      content: "Confirm the pallet count before Friday's delivery.",
    });
    const note = created.result?.structuredContent?.note;
    expect(note).toBeDefined();

    const listed = await callTool("list_notes", 7, { limit: 50 });
    const listedNote = listed.result?.structuredContent?.notes?.find(
      (item) => item.id === note?.id,
    );

    expect(listedNote).toEqual({
      id: note?.id,
      title: "Supplier delivery preview test",
      preview: "Confirm the pallet count before Friday's delivery.",
      createdAt: note?.createdAt,
      updatedAt: note?.updatedAt,
    });
    expect(errorText(listed)).toContain("Supplier delivery preview test");
    expect(errorText(listed)).toContain("Confirm the pallet count before Friday's delivery.");
  });

  it("deletes a created note and confirms it can no longer be retrieved", async () => {
    const created = await callTool("create_note", 9, {
      title: "Delete behavior test",
      content: "This note should be removed.",
    });
    const id = created.result?.structuredContent?.note?.id;
    expect(id).toBeDefined();

    const deleted = await callTool("delete_note", 10, { id });
    expect(deleted.result?.isError).not.toBe(true);
    expect(deleted.result?.structuredContent).toEqual({ deleted: true, id });

    const retrieved = await callTool("get_note", 11, { id });
    expect(retrieved.result?.isError).toBe(true);
    expect(errorText(retrieved)).toContain("No note was found");
  });

  it("returns a recoverable tool error when a note is missing", async () => {
    const response = await callTool("get_note", 3, { id: crypto.randomUUID() });

    expect(response.error).toBeUndefined();
    expect(response.result?.isError).toBe(true);
    expect(errorText(response)).toContain("No note was found");
    expect(errorText(response)).toContain("list_notes");
  });

  it("returns an actionable validation error for invalid note input", async () => {
    const response = await callTool("create_note", 4, {
      title: "   ",
      content: "A note with a missing title.",
    });

    expect(response.error).toBeUndefined();
    expect(response.result?.isError).toBe(true);
    expect(errorText(response)).toContain("A note title is required");
    expect(errorText(response)).toContain("1–120 characters");
  });

  it("returns a useful validation error for an invalid page size", async () => {
    const response = await callTool("list_notes", 5, { limit: 51 });

    expect(response.error).toBeUndefined();
    expect(response.result?.isError).toBe(true);
    expect(errorText(response)).toContain("Choose a page size from 1 to 50");
  });
});

describe("notes resources and prompt", () => {
  it("lists saved notes as resources and reads the full note by URI", async () => {
    const created = await callTool("create_note", 21, {
      title: "Resource read test",
      content: "The full note text is available as a resource.",
    });
    const note = created.result?.structuredContent?.note;
    expect(note?.id).toBeDefined();

    const listed = await callMcp("resources/list", 22);
    const resource = listed.result?.resources?.find(
      (item) => item.uri === `note://${note?.id}`,
    );
    expect(resource).toMatchObject({
      uri: `note://${note?.id}`,
      name: "Resource read test",
      mimeType: "text/plain",
    });

    const templates = await callMcp("resources/templates/list", 23);
    expect(templates.result?.resourceTemplates).toContainEqual(
      expect.objectContaining({ uriTemplate: "note://{id}" }),
    );

    const read = await callMcp("resources/read", 24, {
      uri: `note://${note?.id}`,
    });
    expect(read.result?.contents).toEqual([
      {
        uri: `note://${note?.id}`,
        mimeType: "text/plain",
        text: "Title: Resource read test\n\nThe full note text is available as a resource.",
      },
    ]);

    await callTool("delete_note", 25, { id: note?.id });
  });

  it("returns a resource-not-found error for invalid or missing note URIs", async () => {
    const malformed = await callMcp("resources/read", 26, {
      uri: "note://not-a-uuid",
    });
    expect(malformed.error?.code).toBe(-32602);

    const missing = await callMcp("resources/read", 27, {
      uri: `note://${crypto.randomUUID()}`,
    });
    expect(missing.error?.code).toBe(-32602);
  });

  it("lists and returns the summary prompt with an optional tag filter", async () => {
    const listed = await callMcp("prompts/list", 28);
    expect(listed.result?.prompts).toContainEqual(
      expect.objectContaining({
        name: "summarize_notes",
        arguments: [expect.objectContaining({ name: "tag", required: false })],
      }),
    );

    const withTag = await callMcp("prompts/get", 29, {
      name: "summarize_notes",
      arguments: { tag: "pricing" },
    });
    const taggedText = withTag.result?.messages?.[0]?.content.text ?? "";
    expect(taggedText).toContain('"pricing"');
    expect(taggedText).toContain("case-insensitive");
    expect(taggedText).toContain("list_notes");
    expect(taggedText).toContain("get_note");

    const withoutTag = await callMcp("prompts/get", 30, {
      name: "summarize_notes",
      arguments: {},
    });
    expect(withoutTag.result?.messages?.[0]?.content.text).toContain(
      "Include all saved notes.",
    );
  });

});
