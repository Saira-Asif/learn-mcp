# Step 03 Notes

## MCP prompts and skills for Stockroom

### Why prompts are less common

Prompts are still part of MCP; the specification has not removed or deprecated them. A prompt is a message template that the server describes and returns when a client requests it. The user normally has to find and select it in the client, for example from a prompt menu. That explicit step can make prompts less convenient for everyday work, and clients differ in how they show prompts. The Step 03 README describes them as relatively uncommon; that is a practical observation, not a rule in the MCP specification. See the [MCP Prompts specification](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts).

### What a skill served over MCP is

A skill is packaged procedural know-how: a `SKILL.md` file, with optional supporting files such as checklists or examples. The Skills over MCP extension lets a server publish skills beside its tools. A client discovers skill metadata with `skills/list`, can retrieve an entry with `skills/get`, and reads the actual skill instructions and supporting files through the existing `resources/read` method. The skill explains how to do a workflow; the tools still perform the server operations. See the [Skills over MCP overview](https://modelcontextprotocol.io/extensions/skills/overview) and [Step 10](../step-10-skills-over-mcp/).

### Who chooses each one, and when it enters the conversation

- **Prompt:** the user chooses when to use it. The client lists available prompts, the user selects one and supplies its arguments, and the client requests the filled-in messages with `prompts/get`. The client then puts those messages into the conversation for the model to act on. For example, a Stockroom rep could select `summarize_notes` and enter `pricing`; the prompt directs the model to find notes whose titles or full text mention that phrase, read them, and summarize them. The server returns the template messages; it does not write the summary itself.
- **Skill:** the host decides how to expose skills. Depending on the client, the model may select a skill by matching its name and description to the task, or the user may select it directly. The client keeps the metadata available first, then fetches the skill instructions when the workflow needs them. Since skill text guides model behavior, the client verifies it and may ask the user to approve it before loading it into the model's context. Listing a skill or reading its files as ordinary resources does not, by itself, activate the skill. The [extension specification](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/beta/skills.mdx#user-interaction-model) describes this host-controlled flow.

### Why skills help with reusable procedures

A prompt is useful for a task a person deliberately starts. A skill is often a better fit for a reusable procedure that should be available when relevant without asking the user to remember a particular menu item each time. Short skill metadata can be discovered first, and the full instructions load only when needed, which keeps routine context smaller. When multiple clients support the Skills over MCP extension, they can get the same server-maintained playbook next to the tools it describes, instead of relying on users to copy and update separate instructions in each client. Support still varies by client, so a skill is not a universal replacement for prompts or tools; core tools remain available when a client does not load skills.

For example, a future Stockroom `account-notes-review` skill could guide the model to page through `list_notes`, read candidate notes with `get_note`, group pricing or delivery issues, and produce a consistent review with follow-up questions. The user or model could start that workflow when it fits the task, and the client would load the approved instructions then. Step 10 develops this pattern further with a shared `monthly-sales-review` skill and company-specific playbooks. The current `summarize_notes` prompt remains useful when a rep specifically wants to start a one-off summary from the prompt menu.

## Classifying this server's features

An MCP primitive is classified by what it lets the client/model do, not only by whether it reads or writes data:

- A **tool** is an operation the model can ask the server to perform. The client mediates the call, and the server returns a result.
- A **resource** is data the client can list or read by URI. The client decides when and how to attach that data to the conversation; reading a resource does not itself ask the server to perform a task.
- A **prompt** is a server-provided message template that the user explicitly chooses and may fill with arguments. The client asks the server for the resulting messages and gives them to the model.

### Notes features

| Feature | MCP primitive | Why it fits |
| --- | --- | --- |
| `list_notes` | Tool | It performs a paginated browse/search-like operation and returns short previews plus a cursor. The model can choose a page size and continue through the results. It is read-only, but it is still an operation with arguments and a computed result, so it belongs in tools. |
| `get_note` | Tool | It retrieves a note by ID and returns structured note data. The model can invoke it when a person asks to inspect a particular note or after finding its ID. |
| `create_note` | Tool | It changes saved state by writing a new note to KV. A model should call it only to carry out the user's request to save information. |
| `delete_note` | Tool | It deletes saved state. This is a consequential operation, so the tool is marked destructive and should be used only when the user asks to remove a specific note. |
| `note://{id}` and `resources/list` | Resource and resource template | Each saved note is addressable data at a stable URI. `resources/list` enumerates current notes, and the `note://{id}` template describes how to address one note. The client can discover and read these without invoking a note-management action. |
| `resources/read` for `note://{id}` | Resource read | It returns the selected note's title and full text as `text/plain`. It is an appropriate resource because the note is data the client/model can inspect, not a command to execute. |
| `summarize_notes` | Prompt | It returns user-facing instructions as a message template, with an optional `tag` phrase. It does not compute the summary or access KV itself: it tells the model how to use the notes tools and resources to do the requested summarization. |

### Supporting behavior and design suggestions

`create_note` and `delete_note` also call `handler.notify.resourcesChanged()` after changing KV. That is an MCP resource-change notification, not a fourth primitive. It tells connected clients that the resource listing or note data may have changed; clients without a relevant open connection may simply discover the updated list the next time they request it.

The note text is stored in KV, while the MCP server exposes it through tools and resource URIs. KV storage, UUID validation, pagination, previews, structured tool results, error messages, and the stateless `/mcp` handler are implementation or transport details, not separate MCP primitives.

The current division is sensible. Keep note creation and deletion as tools because they perform requested changes. Keep `list_notes` and `get_note` as tools because they support deliberate, argument-driven operations and return useful structured results; keep resources as a second, URI-based way to discover and read note content. Keep `summarize_notes` as a prompt because it is an optional, user-started recipe for a task. A future reusable, multi-step procedure (for example, reviewing pricing and delivery issues across notes with a standard set of follow-up questions) could move into a Skill over MCP in Step 10. The skill would guide the procedure, while these tools would still perform the reads and any requested writes.

`src/bad-tool.ts` contains an unregistered `manage` tool as a deliberately poor design example; it is not exposed by this server. Its optional `action`, `id`, `title`, and `content` fields combine unrelated operations behind a vague name. Do not promote it to a real feature: the separate, clearly named tools have tighter schemas and make the model's choices easier to understand.
