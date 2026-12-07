https://learn-mcp-step-01.stockroom-mcp-bootcamp.workers.dev/mcp

# Step 01 notes

Run from this folder:

```bash
npm install
npm run dev
```

The local MCP endpoint is `http://127.0.0.1:8787/mcp`.

Run the checks:

```bash
npm test
npm run typecheck
```

Deploy to the Cloudflare account selected in Wrangler:

```bash
npx wrangler login
npm run deploy
```

If Wrangler asks for a `workers.dev` subdomain, register one in Cloudflare under **Workers & Pages** before retrying.

## Reflection

- **What I learned:**

  I learned how to build a basic MCP server using TypeScript and Cloudflare Workers. I understood how MCP tools work by implementing tools such as `greet` and `get_time`, and how an MCP client can discover and call these tools through the `/mcp` endpoint. I also learned about stateless MCP servers, local testing with the MCP Inspector, automated testing with Vitest, and deploying an MCP server to Cloudflare Workers. Most importantly, I started understanding how an MCP server connects AI applications with external tools and functionality.

- **What was hard and how I got past it:**

  Understanding how the different parts of an MCP server fit together was initially challenging, particularly the relationship between the server, tools, client and transport. I also encountered a timeout issue while running the concurrency tests. Instead of ignoring the failing test, I investigated the issue and adjusted the timeout to 20 seconds. I then ran the tests and type checks again to verify that everything was working. Setting up the Cloudflare deployment and registering my `workers.dev` subdomain also helped me understand the practical side of deploying a server rather than just running it locally.

- **What I will learn next on my own:**

  I want to understand the MCP protocol more deeply, particularly how JSON-RPC works, how requests and responses are structured, and how HTTP transport enables communication between clients and servers. I also want to explore MCP resources, prompts, authentication, error handling and more advanced tool implementations. My goal is to move beyond following tutorials and become confident enough to design, build, test and deploy MCP servers independently.