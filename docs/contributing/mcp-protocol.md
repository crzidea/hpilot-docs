# Workspace MCP protocol

> **Audience: Developers** — Contributors and integrators working on the workspace MCP service.

The daemon can run an independent Streamable HTTP listener with a fixed OAuth client. For credentials, listener flags, and proxy setup, see [Connect a workspace over MCP](../operations/workspace-mcp.md).

## OAuth endpoints and lifecycle

Harness Pilot implements authorization-code OAuth with S256 PKCE, confidential-client authentication, and RFC 8707 resource indicators. It exposes these public endpoints on the same origin as `/mcp`:

| Endpoint | Purpose |
| --- | --- |
| `/.well-known/oauth-protected-resource/mcp` | RFC 9728 protected-resource metadata for the canonical `/mcp` resource. |
| `/.well-known/oauth-protected-resource` | Compatibility alias for clients that probe origin-level protected-resource metadata first. |
| `/.well-known/oauth-authorization-server` | Authorization-server metadata advertising `client_secret_post` and S256 PKCE. |
| `/authorize` | Validates the configured client ID, resource, scope, PKCE challenge, and secure callback, then immediately redirects with an authorization code. |
| `/token` | Exchanges a code or refresh token after verifying the configured client secret. |

Dynamic client registration is disabled and `/register` is not exposed. There is no consent endpoint or HTML form.

The `/mcp` endpoint returns `401 Unauthorized` with a `WWW-Authenticate` challenge containing the protected-resource metadata URL when an OAuth access token is missing or invalid. The access token is bound to the exact canonical resource URL and requires the `workspace` scope.

Access tokens expire after one hour. Clients requesting `offline_access` receive a refresh token that expires after 30 days and rotates on every use. Hashed refresh-token records persist in an owner-only file under `~/.hpilot/oauth/`, so linked clients survive a Harness Pilot restart. Client credentials remain only in `~/.hpilot/config.yaml` and are not copied into OAuth state.

Changing the client ID or secret invalidates existing access and refresh tokens. Update the client configuration in ChatGPT or Gemini Spark and reconnect after rotation.

## Endpoint and tools

Register the single Streamable HTTP URL ending in `/mcp`; the deprecated HTTP-plus-SSE compatibility endpoint is not enabled. Initialization identifies the server as `hpilot-workspace` and reports the running Harness Pilot version.

Server-wide initialization instructions identify regular ChatGPT Chat conversations as the intended audience and instruct Codex not to invoke the integration's tools. Tool descriptions remain unchanged. This is guidance for the model, not an access restriction or a change to the app description stored in ChatGPT. Clients that expose initialization instructions can use this guidance; hosted plugin connections may omit it even after refreshing or recreating the plugin. Use [request metadata diagnostics](#mcp-request-metadata-diagnostics) to investigate whether requests from different products can be distinguished.

The endpoint discovers and exposes the installed yieldshell provider's complete tool registry at startup without an additional tool allowlist from Harness Pilot. Each upstream name receives the `yieldshell_` namespace, while its description and input schema remain provider-defined. Clients should treat the MCP `tools/list` response as authoritative.

`yieldshell_execute` requires a non-empty `side_effects` list. Declare every category that may apply; use `["NONE"]` only when the command has no meaningful side effect, and never combine `NONE` with another value. The provider's default policy rejects several high-risk categories, including inline-code execution, protected-file changes, OS or user-setting changes, and killing an agent process, before the command starts.

The namespaced file tools are:

- `file_read` reads bounded UTF-8 content and can select line or byte ranges.
- `file_write` atomically creates or replaces a text file.
- `file_edit` replaces an exact text fragment only when the expected occurrence count matches.

Use yieldshell for file discovery and content search, `file_read` for an already-known path, and `file_write` or `file_edit` for structured modification. `tools/list` exposes exactly these three `file_` tools plus the `yieldshell_` registry; any other `file_` name returns an unknown-tool error — reconnect to refresh a cached tool list.

```mermaid
flowchart TD
    A[MCP client requests file access] --> B{Operation}
    B -->|Discover paths or search content| C[yieldshell_execute with side_effects NONE]
    B -->|Read known file or range| D[file_read]
    B -->|Create or replace file| E[file_write]
    B -->|Exact fragment replacement| F[file_edit]
```

For read-only discovery and search, call `yieldshell_execute` with arguments such as:

```json
[
  {"command":"rg --files","side_effects":["NONE"]},
  {"command":"rg -n -F 'symbol' .","side_effects":["NONE"]},
  {"command":"find . -name '*.py'","side_effects":["NONE"]},
  {"command":"git grep -n 'symbol'","side_effects":["NONE"]},
  {"command":"ls -la src/","side_effects":["NONE"]}
]
```

Prefer `rg` where it is available because it provides efficient traversal and ignore handling, but it is not required; `find`, `git grep`, `grep`, and `ls` remain valid alternatives.

Harness Pilot preserves annotations supplied by yieldshell. File tool annotations identify read-only, modifying, destructive, and idempotent operations. File tool names use the `file_` namespace so they cannot collide with yieldshell names. Harness Pilot admits at most four blocking file operations to dedicated worker threads at once; queued requests wait asynchronously, a cancelled request that has not been admitted does not start, and a modifying operation that already started is allowed to finish its atomic durability work. Harness Pilot never retries an MCP tool call after an ambiguous transport result.

## Workspace isolation

The current working directory of `hpilot serve` is the root for MCP file tools.

Every file path is normalized, resolved through intermediate and final symlinks, and checked against the workspace root before the operation runs. Relative traversal, outside absolute paths, and symlink escapes are rejected.

Writes use a temporary file in the target directory followed by an atomic replacement where the filesystem supports it. File errors returned to clients do not expose host filesystem paths or Python tracebacks.

Yieldshell commands default to the workspace root, and a requested command working directory must remain within that root, but the shell itself can still use absolute paths or mounted resources outside it. The file boundary therefore applies only to file tools; use a separate project directory and avoid running from your home directory.

## MCP request metadata diagnostics

Every HTTP request reaching the MCP observer at `/mcp` writes an `mcp_http_request` event to `.hpilot/logs/services/mcp.jsonl` when its response starts, including long-lived streaming responses. Each event includes a server-generated `request_id`, `http_method`, `status_code`, selected `headers`, `header_names`, and `session_id_hash`. POST events also include `rpc_method`, `rpc_meta_keys`, and `params_meta_keys` when the body is a JSON object. Requests rejected by the outer host/origin checks are not observed; requests that fail or disconnect before a response starts have a null `status_code`.

Initialization additionally writes an `mcp_client_initialize` event containing the same `request_id`, `protocol_version`, `client_info` (`name`, `version`, and optional `title`), and top-level capability names. Join the two events by `request_id`; use `session_id_hash` from the HTTP event to correlate subsequent requests. The hash is the first 16 hexadecimal characters of SHA-256 of the transport session ID. The raw session ID is never recorded. Initialization events describe a received attempt, so check the associated HTTP status before treating it as a successful connection.

Header values are limited to `user-agent`, `accept`, `content-type`, `mcp-protocol-version`, `origin`, `x-openai-client-name`, `x-openai-client-version`, `x-openai-product`, `x-openai-product-sku`, `x-openai-surface`, `x-mcp-client-name`, and `x-mcp-client-version`. These are diagnostic candidates, not a claim that any client sends them. Origin values exclude user information, paths, queries, and fragments. Other headers contribute names only, allowing new routing hints to be discovered without dumping their values. Metadata strings are limited to 256 characters with control characters replaced; key/header-name lists are limited to 64 entries, and `header_names_truncated` indicates additional HTTP headers.

These request events omit authorization and cookie values, query strings, IP addresses, JSON-RPC IDs, tool arguments, and arbitrary `_meta`, capability, or client-info values. Existing tool-call events still follow the separate argument logging rules below. Do not put secrets in client identity strings or the explicitly selected diagnostic headers.

To compare ChatGPT Chat and Codex without changing access rules:

1. Deploy the updated server through its normal deployment process. No extra logging flag is required.
2. Follow only metadata events from the server's working directory:

   ```bash
   tail -n 0 -f .hpilot/logs/services/mcp.jsonl | jq --unbuffered -c 'select(.event == "mcp_http_request" or .event == "mcp_client_initialize")'
   ```

3. Record the time, then make one harmless read from a ChatGPT Chat conversation with the plugin selected. Repeat separately from Codex. Do not rely on a fresh conversation to create a new MCP session: hosted connections can reuse sessions, so compare HTTP events too.
4. Compare `client_info`, `headers`, `header_names`, and metadata key names across both labeled samples. A hosted gateway may give both products the same identity. Header and MCP client-info strings are client-supplied hints, not authenticated proof of the originating product.
5. Add a blocking rule only after observing a consistent distinguishing signal and checking that it does not also identify ChatGPT Chat. These diagnostics do not block any client. If both products use identical gateway metadata, these fields cannot support a selective Codex block.

## MCP tool-call logging

Harness Pilot records each MCP call in `.hpilot/logs/services/mcp.jsonl` as a start event followed by either a completion or failure event. The start and outcome records share one full `correlation_id`, so you can match a request with its duration and any failure details.

Follow the structured records while the server is running:

```bash
tail -f .hpilot/logs/services/mcp.jsonl
```

Each record contains `timestamp` and `event`. Start records contain exactly one tool-name field, `tool`, plus `correlation_id` and a sanitized `arguments` object. Completion records contain `tool`, `correlation_id`, and `duration_ms`. Failure records contain those fields plus an `error` object with a short `category` and `message`. The legacy `tool_name`, `params`, and `success` fields are not emitted.

The start record keeps the original argument names and insertion order, and the same sanitized arguments feed both JSONL and the human-readable stderr message. With normal (non-quiet) stderr logging, a call looks like this:

```text
INFO | tool call: file_read
  path: notes.txt
  start_line: 1
  end_line: 100
```

Arguments stay independent: line and byte ranges are not merged into `range`, and timeout or output limits are not merged into `limits`. Flat scalar lists render as comma-separated values, and multiline values show the field name on its own line with the body indented below it. Successful calls do not produce a routine completion line on stderr; use the JSONL completion record for duration and correlation.

Logging sanitizes recorded arguments without changing the MCP request or its result:

- Whole-file `content`, shell `stdin`, and interactive `input` values become placeholders such as `<omitted, 512 bytes>` on both stderr and JSONL.
- `env` and `environment` mappings become placeholders such as `<omitted, 3 variables>`; their values are not recorded.
- Credential-named fields, including headers, authorization, access or refresh tokens, API keys, passwords, secrets, and cookies, become `<redacted>`, including when they occur in bounded nested mappings.
- Unsupported or excessively deep values become an opaque `<omitted>` placeholder instead of being serialized without a bound.
- `file_edit` `old_text` and `new_text` remain visible in full by design, so do not put credentials in edit text.
- Other scalar fields, including `command` and `path`, remain visible; logging does not inspect secret-like text embedded in those strings.

The logger catches failures in sanitization, rendering, and log writing so an observability problem cannot change, stall, or replace the MCP tool call. `--quiet` suppresses the human-readable stderr block but does not disable the structured JSONL records.
