# Step 00: Readiness Check

## My Environment

- **Node.js:** v24.23.0
- **npm:** 11.7.0
- **Git:** git version 2.51.0.windows.1
- **Wrangler:** 4.171.0
- **Operating System:** Windows 10
- **Terminal:** PowerShell

## Readiness Tests

| Check| Passed? | What I read |
|---|---|---|
| 1. Git and GitHub | Yes | Forked the repository, cloned it using GitHub Desktop, reviewed the NOTES.md diff, committed the changes, created the `step-00-done` tag and pushed to my GitHub fork. |
| 2. The terminal | Yes | Practised terminal navigation, verified Node.js, npm, Git and Wrangler versions, and tested environment variables. Configured Vite+ to manage Node.js 24.23.0 and verified the setup across fresh terminal sessions. |
| 3. Reading TypeScript | Yes | Studied TypeScript function signatures, input and return types, Zod schemas, validation using `safeParse()`, asynchronous functions, `await`, `fetch()` and HTTP error handling. Completed all three prediction questions without running the code. |
| 4. HTTP, JSON and APIs | Yes | Practised reading HTTP requests and responses, identifying status codes and content-type headers, interpreting JSON response bodies, understanding API endpoints and the purpose of `Authorization: Bearer` headers. |
| 5. SQL basics | Yes | Practised reading SQL queries involving `SELECT`, `WHERE`, `JOIN` and `GROUP BY`, understanding `SUM()`, and identifying primary and foreign keys. |
| 6. Keeping secrets safe | Yes | Reviewed `.gitignore`, `.dev.vars`, environment variables and Cloudflare Worker secrets. Understood local versus production secret management and the importance of revoking and replacing exposed API keys. |
| 7. Working with Claude in a Claude project | Yes | Completed the Claude project readiness check, including project setup, workspace access, permission management, reviewing plans, using skills and following the rule against unauthorised commits or pushes. |

## Reflection

**What I learned:**

I developed a stronger understanding of the development environment and the fundamental skills required to build AI-powered applications. I learned how to work with Git and GitHub, manage Node.js and terminal environments, read TypeScript, understand APIs and SQL, and handle sensitive credentials securely.


**What I found difficult and how I addressed it:**

One area I initially found challenging was understanding how HTTP requests, JSON data and APIs work together. I found it difficult to follow how information travels from a client to a server and how the server's response is received and interpreted. To overcome this, I broke the process into smaller steps: understanding the request, checking the HTTP status code, identifying the response format, and then examining the JSON data returned by the API. I practised tracing different response scenarios, including successful requests and errors such as 404. This helped me understand how APIs communicate and how to identify problems systematically rather than treating the entire process as one complicated concept.


**What I want to learn next:**

I want to deepen my understanding of the Model Context Protocol (MCP), build remote MCP servers, integrate external APIs and databases, and develop interactive MCP applications. My next goal is to apply these foundations to building practical, secure and useful AI-powered products.
