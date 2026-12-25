# MCP Connector

Connect DeepSeek Harness to MCP servers from a settings page.

## What it does

The plugin adds an **MCP Connector** section under Plugins settings where you
manage a list of MCP servers. Each entry has:

- **Name** — the server id (`[A-Za-z0-9_-]{1,32}`); also the tool namespace, so
  its tools appear as `mcp__<name>__<tool>`.
- **URL** — the Streamable HTTP endpoint of the MCP server.
- **Token** — an optional bearer token. **It may be empty**; the server then
  connects without an `Authorization` header.

Saving a server writes it into this plugin's volatile `servers` configuration
section; the Host half reconciles that section with the built-in MCP manager
(`@deepseek-ai/dsh-mcp-manager`), which owns the connection lifecycle,
reconnection, and tool registration. The agent sees the server's tools after the
next step.

## Security model for tokens

Tokens entered in the page are never written into the profile configuration in
plain text:

1. The token value is stored through the DSH credentials service under the
   reference `MCP_<SERVER_NAME>_TOKEN`.
2. The manager registration references it as the header value
   `Bearer ${credential:MCP_<SERVER_NAME>_TOKEN}` with template expansion
   enabled, which is the MCP manager's native credential mechanism.
3. Removing a server deletes the credential it owned.

The settings page therefore shows whether a token is configured, but never its
value.

## Equivalent raw configuration

The managed entries correspond to the common MCP client configuration style:

```toml
[mcp_servers.halo]
url = "https://example.com/mcp"
bearer_token_env_var = "HALO_MCP_TOKEN"
```

…with the difference that this plugin stores the token in the DSH credential
store rather than reading it from an environment variable, and manages the
server through the MCP manager instead of a static row.

## Limitations

- Streamable HTTP transport only; stdio servers are configured through the
  built-in MCP manager / Connectors surfaces instead.
- One server per name; names must be unique among managed entries.
- Requires the built-in MCP manager and the credentials service; the Host half
  stays quiet when the manager is not mounted, and the settings page reports
  when the profile does not accept writes.

## License

MIT
