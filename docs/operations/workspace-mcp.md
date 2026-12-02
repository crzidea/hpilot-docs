# Connect a workspace over MCP

> **Audience: Users**

Use `hpilot serve --mcp` to give an MCP client access to a project’s files and shell. Start it from the project directory. The file tools are confined to that directory. Shell commands run with the filesystem access of the account that starts the daemon.

## Configure the client credentials

Generate a secret, then add the client ID and secret to `~/.hpilot/config.yaml`. Harness Pilot reads these credentials only from this home file, even when a workspace has local settings.

```bash
openssl rand -hex 32
```

```yaml
mcp:
  client_id: hpilot-workspace
  client_secret: paste-the-generated-secret-here
```

Anyone with both values can authorize workspace access. The configured client is approved automatically. Give the secret only to clients you trust.

## Start the listener

For a local client, run `hpilot serve --mcp`. The default MCP address for a Unix daemon is `http://127.0.0.1:8766/mcp`. To connect a remote client, put the listener behind an HTTPS reverse proxy or secure tunnel and specify the exact public URL.

```bash
hpilot serve --mcp \
  --mcp-host 127.0.0.1 \
  --mcp-port 8766 \
  --mcp-public-url https://workspace.example.com/mcp
```

```mermaid
flowchart LR
    C[MCP client] -->|HTTPS| P[Reverse proxy] --> L[Workspace MCP listener]
    L --> F[File tools in project directory]
    L --> S[Shell with process permissions]
```

Forward `/.well-known/*`, `/authorize`, `/token`, `/mcp`, and `/healthz` to the same listener. Forward the authorization header unchanged and disable caching for OAuth and MCP responses. Preserve the external Host header or rewrite it to the bound host. Check local liveness with `curl -fsS http://127.0.0.1:8766/healthz`. A healthy listener returns `{"status":"ok"}`.

| Flag | When to use it |
| --- | --- |
| `--mcp` | Enable the HTTP listener alongside the daemon endpoint. |
| `--mcp-host`, `--mcp-port` | Override the bind address or port. In TCP daemon mode the MCP host defaults to the effective daemon host. |
| `--mcp-public-url` | Set the external HTTPS URL ending in `/mcp`. Required for hosts other than `localhost` or `127.0.0.1`. |
| `--mcp-allowed-origin` | Allow an additional browser origin. Repeat for multiple origins. |

## Enter the connection in your client

Choose manual or predefined OAuth credentials. A client that requires dynamic registration cannot register a new client with this server. For Gemini Spark, use **Advanced features** to enter the credentials.

| Client field | Value |
| --- | --- |
| Server URL | The exact `--mcp-public-url` for remote access |
| Client ID and secret | The pair from the home settings file |
| Authorization and token URLs, if requested | `/authorize` and `/token` on the same public origin |
| Scopes | `workspace` for access, plus `offline_access` for a refresh token |
| Token authentication and PKCE | `client_secret_post` and `S256` |

A connected client can list tools. Use `yieldshell_execute` for discovery such as `rg --files`, `file_read` for a known path, `file_write` to create or replace a file, and `file_edit` for an exact text replacement. For a read-only search, declare `side_effects: ["NONE"]`. The server advertises the installed yieldshell tool set.

## Diagnose a connection

- **The listener fails to start.** Check that both home-file credentials are nonempty, the port is available, and the public URL matches the external HTTPS endpoint.
- **The client cannot discover OAuth.** Open `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server` on the public host. Both should report URLs on that origin.
- **The server returns 401.** At `/token`, check the client credentials. At `/mcp`, reconnect to obtain a token for this exact URL. Relink after rotating the client ID or secret.
- **The server returns 403 or 421.** Check the browser Origin allowlist for a 403 and the proxy’s Host header for a 421. A 413 indicates the request exceeded the 4 MiB limit.
- **A file tool rejects a path.** Check where you started the daemon. File paths, including symlinks, must resolve inside that workspace.

Persistent service diagnostics are in `.hpilot/logs/services/mcp.jsonl`. Commands, paths, and edit text can appear in these records. Use the protocol reference for token lifetime, tool behavior, request correlation, and exactly which values are logged. [Workspace MCP protocol](../contributing/mcp-protocol.md)
