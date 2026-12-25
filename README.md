# dsh-mcp-connector

English | [简体中文](./docs/README.zh-CN.md)

A DeepSeek Harness (DSH) plugin that connects to MCP (Model Context Protocol) servers
from a settings page: configure each server's URL and an optional bearer token
(stored as a credential reference), and the plugin mounts it through the built-in
MCP manager so its tools become available to agents as `mcp__<server>__<tool>`.

## Features

- **Settings page**: add, edit, enable, disable, and remove MCP servers under
  *Plugins → MCP Connector*.
- **Streamable HTTP transport** with an optional bearer token.
- **Token can be empty**: an entry without a token connects anonymously.
- **Secrets stay out of configuration**: tokens are stored through the DSH
  credentials seam and referenced as `${credential:REF}` template tokens in the
  manager registration, matching the MCP manager's native mechanism.
- **Compatible configuration shape** with the common `[mcp_servers.<name>]`
  style (url + bearer token env var), surfaced as a managed server list.

## How it works

```
┌────────────────────────────┐        ┌──────────────────────────┐
│  Settings page (client.js) │        │  Host half (index.js)    │
│  server list + editor form │        │  reconciles `servers`    │
└──────────────┬─────────────┘        └────────────┬─────────────┘
               │ settings form write               │ register / remove
               ▼                                   ▼
┌────────────────────────────┐        ┌──────────────────────────┐
│  volatile `servers` config │        │  @deepseek-ai/           │
│  (profile configuration)   │◄───────│  dsh-mcp-manager         │──► connects, registers
└────────────────────────────┘        │  (built-in MCP fleet)    │    mcp__<name>__<tool>
                                      └──────────────────────────┘
```

1. The Client half renders a settings section listing every configured server,
   with an editor for name / URL / token. It writes through the shared settings
   form into this plugin's volatile `servers` configuration section.
2. The Host half reconciles that section with the built-in MCP manager: each
   enabled entry becomes a registered entry of the manager, which owns
   connection, reconnect, and tool registration. Changed, disabled, or removed
   entries are unregistered and rebuilt.
3. Tokens entered in the page are stored as DSH credentials under
   `MCP_<SERVER>_TOKEN` and referenced from the manager registration as
   `Bearer ${credential:MCP_<SERVER>_TOKEN}`. The raw token never appears in the
   profile configuration.

## Configuration model

Each server entry mirrors the widely used MCP client configuration style:

```toml
[mcp_servers.halo]
url = "https://example.com/mcp"
bearer_token_env_var = "HALO_MCP_TOKEN"   # optional; may be empty
```

In this plugin the equivalent settings entry is:

| Field         | Meaning                                                        |
|---------------|----------------------------------------------------------------|
| `name`        | Server id, `[A-Za-z0-9_-]{1,32}`, also the tool namespace       |
| `url`         | Streamable HTTP endpoint URL                                    |
| `token`       | Bearer token value; **optional, may be empty**                  |

When a token is set, its value is stored as the credential
`MCP_<NAME>_TOKEN` and the manager registration references it; when empty, no
`Authorization` header is attached.

## Installation

From this repository:

1. In the DSH Web GUI open **Plugins**.
2. **Add plugin** → choose this directory (or publish it and install from the
   market).
3. Enable the **MCP Connector** plugin.

Or from a local checkout:

```
Plugins → Add plugin → select the dsh-mcp-connector folder
```

The plugin requires the built-in `@deepseek-ai/dsh-mcp-manager` (shipped with
DSH) and the credentials service. If the manager is unavailable the Host half
stays quiet; the settings page reports when the profile does not accept writes.

## Usage

1. Open **Plugins → MCP Connector** (a settings section).
2. Click **Add server**, enter a name, the MCP server URL, and optionally a
   bearer token.
3. Save. The server connects through the MCP manager; its tools appear as
   `mcp__<name>__<tool>` in agent sessions.
4. Use the row switch to disable a server without deleting it; use **Remove**
   to delete the entry and any token it stored.

## Development

```
dsh-mcp-connector/
├── package.json        # bundle manifest (dsh.bundle.patch + dsh.client)
├── cordis.patch.yml    # inserts the host row `dsh-mcp-connector`
├── index.js            # Host half: reconciles `servers` with the MCP manager
├── client.js           # Client half: settings page UI
├── locale/             # en.json / zh.json (meta + UI strings)
├── docs/               # DETAIL.md, README.zh-CN.md
└── icon.svg
```

- `index.js` exports `apply(ctx, config)` and a volatile `Config.servers`
  schema; it reads `ctx.mcpManager` at reconcile time and stays quiet when the
  manager is not mounted.
- `client.js` registers through `window.__ModuleLoader__` into the
  `settings.section` slot and writes through the shared settings form
  (`ctx.configForms`), so no cross-plugin module import is needed.
- No runtime dependencies beyond DSH itself; no build step required.

## License

[MIT](./LICENSE)
