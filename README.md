# Effect MCP conformance fixtures

This repository is an executable compatibility map for Effect's MCP server and client.
It runs the official [MCP conformance runner](https://github.com/modelcontextprotocol/conformance)
against small, purpose-built Effect fixtures so that a pass or failure can be
attributed to one protocol behavior at a time.

It is not a sample application. Each conformance scenario has an independent
server or client app that remains the causal baseline. Suffixed variants such as
`tools-list-II` deliberately implement the same contract through a different
Effect API or runtime path. That lets the same upstream check probe more than
one implementation without changing its official scenario name.

## Published baseline

The workspace pins `effect` and `@effect/platform-bun` to `4.2.1`.
It pins `@modelcontextprotocol/conformance` to `0.2.0-alpha.12` for the
`2026-07-28` protocol and SEP-2640 Skills scenarios. The npm stable channel
is `0.1.16`.

On 12 December 2026, all 316 fixture and protocol combinations passed on
Bun 1.4.4. The checker recorded 973 successful assertions and four skips.
The skips cover headers on `initialize` and `notifications/initialized`
in two July client fixtures. Stateless clients omit both messages.

## Direction

The repository separates the runner, shared packages, and fixtures.

```txt
.
├── apps/
│   └── conformance/            # Effect CLI that starts and tests scenarios
├── packages/
│   ├── config-typescript/      # shared TypeScript defaults
│   └── mcp-fixture/            # shared runner configuration and fixture data
└── scenarios/
    ├── server-initialize/      # one independent MCP server per scenario
    ├── tools-list-II/          # alternate implementation of tools-list
    ├── tools-list-III/
    ├── logging-set-level/
    ├── client-tools-call/      # independent MCP client workload
    ├── client-tools-call-II/   # Layer variant
    ├── client-tools-call-III/  # toolkit variant
    └── ...
```

`apps/conformance` owns orchestration only. It uses Effect CLI and scoped
`ChildProcess` commands to start a selected scenario, wait until its `/mcp`
endpoint responds, run the official checker, and terminate the fixture.

Each server entrypoint declares its MCP features, builds the HTTP transport with
`McpServer.layerHttp`, and launches the HTTP server with `BunRuntime.runMain`.
The examples share environment settings for the listener, protocol adapters, and origins.
Each scenario ID has a runnable entrypoint with its own registrations and handlers.

[`apps/conformance/src/scenarios.ts`](./apps/conformance/src/scenarios.ts)
maps each suffixed row to its official conformance scenario and applicable
protocols. Every server row launches its matching `scenarios/<name>/src/index.ts`.
[`apps/conformance/src/matrix/scenarios.ts`](./apps/conformance/src/matrix/scenarios.ts)
combines those server definitions with the client definitions. Each matrix row
records its direction, upstream name, entrypoint, and applicable protocols.

## Setup

### Install workspace dependencies

Requirements:

- Bun
- A local checkout of this repository

Install the lockfile-pinned workspace dependencies:

```sh
bun install
```

To test a local build from the sibling `open_effect` checkout, run

```sh
bun run effect:local
```

Set `OPEN_EFFECT_DIR` when that checkout is elsewhere. The command builds and
packs `effect`, `@effect/platform-node-shared`, and `@effect/platform-bun`, then
installs the tarballs without retaining local paths in `package.json` or
`bun.lock`.

To restore the published packages from the lockfile, run

```sh
bun install --force
```

The Effect version under test is pinned in
[`packages/mcp-fixture/package.json`](./packages/mcp-fixture/package.json).
The conformance runner is also pinned exactly in the root `package.json`
because its `0.2.0` line is still alpha. Record both versions whenever you
report a result.

### Test the MCP client

Run the client matrix against the published Effect dependency:

```sh
bun run conformance:client
```

Use `bun run effect:local` first only when testing a sibling Effect checkout.

To run one scenario:

```sh
bun run conformance:client http-custom-headers
```

To select one implementation as well:

```sh
bun run conformance:client http-custom-headers layer
bun run conformance:client tools_call toolkit

# Select an independent entrypoint by its folder name.
bun run conformance:client client-http-standard-headers-II
bun run conformance:client client-tools-call-III
```

The command builds each selected entrypoint into its own Bun bundle and
launches it against the official runner's HTTP test servers. The 25 client
fixtures cover 13 official scenarios and 36 combinations
across `2025-06-18`, `2025-11-25`, and `2026-07-28`.

| Implementation | Public API path                                                      | Combinations |
| -------------- | -------------------------------------------------------------------- | ------------ |
| `direct`       | Scoped `McpClient.http` and `McpClient.make`, list/call methods      | 17           |
| `layer`        | `McpClient.layerHttp`, concurrent tool, prompt, and resource probes  | 12           |
| `toolkit`      | `McpClient.toolkit` with prefixed tool names and model-tool dispatch | 7            |

Each independent entrypoint lives in `scenarios/client-*/src/index.ts`, with
its own workspace package. The unsuffixed fixture uses direct constructors,
`-II` uses Layers, and `-III` uses toolkit dispatch where applicable.
[`apps/conformance/src/matrix/scenarios.ts`](./apps/conformance/src/matrix/scenarios.ts) maps each local
name to the exact upstream scenario and its supported protocols. Shared runner
configuration lives in `packages/mcp-fixture/src/client.ts`. Discovery returns complete arrays, and prompt retrieval uses
a discovered prompt definition. The standard-header scenario exercises tool
calls, resource reads, and prompt retrieval. The toolkit variant checks tool
calls, JSON Schema preservation, and custom parameter headers.

Both request-metadata variants advertise roots, sampling, and form
elicitation so the checker can validate their declarations.

The SEP-2322 scenario verifies that a tool call retry sends back the original
`requestState` after an `InputRequired` response. Run it on its own with
`bun run conformance:client sep-2322-client-request-state`.

Each run saves the bundle, build log, environment metadata, runner logs,
raw checks, and `summary.json` under `.cache/conformance/<timestamp>-client/`.
Client process errors and missing checker output fail the run even when
observed checks pass. The inventory lists the reason for each excluded scenario.

## Use

List the scenarios exposed by the installed conformance runner:

```sh
bun run conformance:list
bun run conformance:list --client
bun run conformance:list --requirements 2026-07-28
```

Run one implemented fixture:

```sh
bun run conformance:scenario server-initialize
bun run conformance:scenario logging-set-level
bun run conformance:scenario ping
bun run conformance:scenario tools-list
bun run conformance:scenario tools-call-image
```

Run the matrices through the same CLI and table renderer:

| Command                      | Rows                                   |
| ---------------------------- | -------------------------------------- |
| `bun run conformance:all`    | Every server and client implementation |
| `bun run conformance:server` | Server implementations only            |
| `bun run conformance:client` | Client implementations only            |

Server cells start an isolated Effect server with one configured adapter.
Client cells launch the selected Effect client against the official runner's
HTTP server. Each implementation has its own row, including suffixed variants.

```sh
bun run conformance:all
```

Run alternate implementations like ordinary scenarios:

```sh
bun run conformance:scenario tools-list-II
bun run conformance:scenario tools-list-III
bun run conformance:all
```

The unsuffixed scenario is implementation I. `-II`, `-III`, and later rows are
additional implementations of the same upstream contract. `conformance:all`
runs every original and alternate row automatically.

The result is a bordered terminal report with colour-coded statuses (and a
plain-text fallback for redirected output), such as:

```text
scenario | v2025-11-25 | v2025-06-18 | v2025-03-26 | v2024-11-05
ping     | PASS        | PASS        | PASS        | PASS
```

`PASS` requires a successful process and at least one successful check, with
no failed checks. `FAIL` includes process errors, failed checks, and missing or
invalid checker output. `TIMEOUT` means the cell exceeded the default 30-second
limit; use `--timeout <milliseconds>` to adjust it. `SKIP` means the runner
skipped every behavioral check. `--` marks an inapplicable protocol and does
not contribute to the summary total.

All three commands save logs, raw checks, environment metadata, and a structured
summary under `.cache/conformance/<timestamp>-<all|client|server>/`.
For a fast local check, limit the matrix to one scenario:

```sh
bun run conformance:all --scenario ping
```

Pass `--verbose` through to the conformance runner when diagnosing a failure:

```sh
bun run conformance:scenario ping --verbose
```

### Choosing a scenario variant

Start with [tools-list](scenarios/tools-list/src/index.ts). Follow the tool
declaration through its handler, toolkit registration, HTTP route, and Bun
launch. To start that example directly from the repository root, run:

```sh
MCP_HOST=127.0.0.1 MCP_PORT=9009 bun run scenarios/tools-list/src/index.ts
```

The endpoint is `http://127.0.0.1:9009/mcp`. When copying the example into
an application, you can pass a fixed adapter such as `[McpProtocol.v2025_11_25]`
and your allowed origins directly to `McpServer.layerHttp`. Supply the listener
with `BunHttpServer.layer({ hostname: "127.0.0.1", port: 9009 })`. Those
choices replace the two configuration imports from `@repo/mcp-fixture`.

In the table, I is the unsuffixed scenario.

| Family                                 | Variants                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools-list`                           | [I](scenarios/tools-list/src/index.ts) declare a typed tool with `Tool.make` and `McpServer.toolkit`. [II](scenarios/tools-list-II/src/index.ts) publish JSON Schema with `Tool.dynamic`. [III](scenarios/tools-list-III/src/index.ts) register a typed toolkit with `McpServer.registerToolkit`. [IV](scenarios/tools-list-IV/src/index.ts) supply the MCP descriptor with `registry.addTool`. [V](scenarios/tools-list-V/src/index.ts) compose tools, prompts, and resources with `Layer.mergeAll`. |
| `resources-read-text`                  | [I](scenarios/resources-read-text/src/index.ts) declare a layer with `McpServer.resource`. [II](scenarios/resources-read-text-II/src/index.ts) register during acquisition with `McpServer.registerResource`. [III](scenarios/resources-read-text-III/src/index.ts) construct the read result with `registry.addResource`. [IV](scenarios/resources-read-text-IV/src/index.ts) compose the resource with other capabilities.                                                                          |
| `json-schema-2020-12`                  | [I](scenarios/json-schema-2020-12/src/index.ts) pass the input schema to `McpSchema.Tool` and return a text block. [II](scenarios/json-schema-2020-12-II/src/index.ts) pass the same schema to `Tool.dynamic` and return a typed string.                                                                                                                                                                                                                                                              |
| `http-header-validation`               | [I](scenarios/http-header-validation/src/index.ts) use `Tool.make` with an empty parameter schema. [II](scenarios/http-header-validation-II/src/index.ts) use `registry.addTool` with an explicit text result and a second tool with a parameter header.                                                                                                                                                                                                                                              |
| `http-custom-header-server-validation` | [I](scenarios/http-custom-header-server-validation/src/index.ts) declare `x-mcp-header` in the JSON Schema passed to `Tool.dynamic`. [II](scenarios/http-custom-header-server-validation-II/src/index.ts) supply the annotated descriptor with `registry.addTool`.                                                                                                                                                                                                                                    |
| `completion-complete`                  | [I](scenarios/completion-complete/src/index.ts) declare the completion callback with `McpServer.prompt`. [II](scenarios/completion-complete-II/src/index.ts) register it with `McpServer.registerPrompt`. [III](scenarios/completion-complete-III/src/index.ts) compose the prompt with other capabilities.                                                                                                                                                                                           |
| `prompts-get-with-args`                | [I](scenarios/prompts-get-with-args/src/index.ts) declare both required arguments with `McpServer.prompt`. [II](scenarios/prompts-get-with-args-II/src/index.ts) register the prompt during layer acquisition. [III](scenarios/prompts-get-with-args-III/src/index.ts) compose the prompt with other capabilities.                                                                                                                                                                                    |
| `prompts-get-simple`                   | [I](scenarios/prompts-get-simple/src/index.ts) return a string from `McpServer.prompt`. [II](scenarios/prompts-get-simple-II/src/index.ts) use `McpServer.registerPrompt`. [III](scenarios/prompts-get-simple-III/src/index.ts) construct a `GetPromptResult` with `registry.addPrompt`. [IV](scenarios/prompts-get-simple-IV/src/index.ts) compose prompt, tool, and resource layers.                                                                                                                |
| `prompts-list`                         | [I](scenarios/prompts-list/src/index.ts) declare one prompt layer. [II](scenarios/prompts-list-II/src/index.ts) register three prompts with `McpServer.registerPrompt`. [III](scenarios/prompts-list-III/src/index.ts) supply two descriptors with `registry.addPrompt`. [IV](scenarios/prompts-list-IV/src/index.ts) compose three prompt layers with tools and resources.                                                                                                                           |
| `resources-list`                       | [I](scenarios/resources-list/src/index.ts) declare one resource layer. [II](scenarios/resources-list-II/src/index.ts) register two resources with `McpServer.registerResource`. [III](scenarios/resources-list-III/src/index.ts) supply both descriptors with `registry.addResource`. [IV](scenarios/resources-list-IV/src/index.ts) compose resource layers with tools and prompts.                                                                                                                  |
| `tools-call-simple-text`               | [I](scenarios/tools-call-simple-text/src/index.ts) return a string from a typed toolkit handler. [II](scenarios/tools-call-simple-text-II/src/index.ts) use `McpServer.toolSource` to dispatch the call by name through the HTTP layer's `registrations` option. [III](scenarios/tools-call-simple-text-III/src/index.ts) compose the text tool with other capabilities using `Layer.mergeAll`.                                                                                                       |
| `server-stateless`                     | [I](scenarios/server-stateless/src/index.ts) add a tool from inside a handler with `registry.addTool`. [II](scenarios/server-stateless-II/src/index.ts) call `McpServer.registerToolkit` from the handler.                                                                                                                                                                                                                                                                                            |

Both stateless variants register a new prompt while the checker listens for
`notifications/prompts/list_changed`. The session-lifecycle fixture enables
`allowSessionTermination` so the checker can delete a session and verify
that reusing its ID returns HTTP 404.

A string returned by a resource handler inherits the registered MIME type. In Effect 4.2, a toolkit handler with a `Schema.String` success schema returns a single text block and omits `outputSchema` and `structuredContent` on every adapter.

The [basic elicitation fixture](scenarios/input-required-result-basic-elicitation/src/index.ts) declares `McpSchema.InputRequired` as a toolkit failure. The handler requests a name on the first call and reads the reply from `McpRequestContext` on the second.

The unsuffixed notification and multi-round input examples focus on one check. Each `-II` entrypoint defines a group of related tools so you can see how to register them together.

| Alternate implementation                                                                 | Checks covered by the tool group                                                              | Effect API or behavior                                                                                      |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Interactive tools](scenarios/tools-call-with-progress-II/src/index.ts)                  | Logging and progress                                                                          | Emit server notifications while a tool call is running. Progress reads the request's progress token.        |
| [Client input tools](scenarios/input-required-result-basic-elicitation-II/src/index.ts)  | Basic elicitation, sampling, and list-roots                                                   | Use the request context and return `InputRequired` with the requested client method.                        |
| [Request state tools](scenarios/input-required-result-request-state-II/src/index.ts)     | Request state, multiple input requests, multi-round, and tampered state                       | Return continuations, inspect replies, and validate the signed continuation in the tampered-state case.     |
| [Input validation tools](scenarios/input-required-result-validate-input-II/src/index.ts) | Missing input response, result type, capability check, extra parameters, and input validation | Inspect client capabilities and use an Effect Schema guard on the returned name before completing the tool. |

### Protocol selection

Legacy server runs perform an explicit `initialize` probe before the conformance
runner starts. Modern server runs select the stateless protocol directly. It reports the protocol offered by the probe, the ordered
adapter list configured in the fixture, and the adapter Effect actually
negotiated.

Published Effect 4.2.1 supplies five server adapters, from `2024-11-05`
through `2026-07-28`. The matrix selects one adapter for each server run.

```sh
# The fixture exposes only 2025-11-25.
bun run conformance:scenario ping \
  --protocol 2025-11-25 \
  --protocol-case only

# The first adapter is selected exactly; the older adapter is present as a
# fallback without changing that result.
bun run conformance:scenario ping \
  --protocol 2025-11-25 \
  --protocol-case with-fallback \
  --fallback-protocol 2025-06-18

# The offered 2025-11-25 adapter is absent. Effect selects the first configured
# adapter, 2025-06-18.
bun run conformance:scenario ping \
  --protocol 2025-11-25 \
  --protocol-case fallback-only \
  --fallback-protocol 2025-06-18
```

`only` configures `[protocol]`; `with-fallback` configures
`[protocol, fallback-protocol]`; and `fallback-only` configures
`[fallback-protocol]`. An empty or truly missing adapter set is not a valid
`McpServer.layerHttp` configuration: Effect requires at least one adapter and
selects the first configured adapter when the offered version is unavailable.

The runner receives `--spec-version` for each revision its CLI accepts.
March compatibility checks use `--force` to exercise operations that the
upstream catalog first lists in June. For `2024-11-05`, the initialize
probe verifies the selected adapter and the checker runs without an
explicit version. In these runs the CLI validates messages against its
November 2025 schema. Extension scenarios use `--force` with the July revision.

Open a scenario in the [MCP Inspector](https://github.com/modelcontextprotocol/inspector):

```sh
bun run --cwd=apps/conformance start -- inspect ping
bun run --cwd=apps/conformance start -- inspect tools-list-II
```

The command starts the fixture, then launches the Inspector with its Streamable
HTTP URL. Close the Inspector to stop the fixture.

The fixture binds to `127.0.0.1` on an OS-assigned port. The CLI reads the
actual listening address before starting the checker or Inspector, then shuts
the fixture down when the command ends. To make the port stable for local inspection, set `MCP_PORT`:

```sh
MCP_PORT=9009 bun run conformance:scenario ping
```

The Effect CLI can also be used directly:

```sh
bun run --cwd=apps/conformance start -- --help
bun run --cwd=apps/conformance start -- run ping --verbose
```

Validate the workspace after a fixture or dependency change:

```sh
bun run format:check
bun run type-check
```

## Current coverage

Run `bun run conformance:coverage` to compare the fixture registry with the
installed CLI. It lists each excluded scenario and the reason for the exclusion.

| Upstream catalog     | Implemented scenarios | Catalog size |
| -------------------- | --------------------: | -----------: |
| Server               |                    52 |           65 |
| Client               |                    13 |           48 |
| Authorization server |                     0 |            2 |

Run `bun run conformance:all --timeout 30000` to exercise the 92 server
fixtures across 280 adapter combinations and the 25 client fixtures across
36 combinations. The command saves individual checker results, package
versions, logs, and a summary under `.cache/conformance/`.

The 13 server exclusions cover Tasks, resource subscriptions, and SSE
polling. The 35 client exclusions cover OAuth flows, stateful elicitation
defaults, and automatic SSE retries. The two authorization-server scenarios
require a standalone OAuth server.

## Skills extension coverage

Three server fixtures exercise SEP-2640 on protocol `2026-07-28`.

- `sep-2640-skills-manifest` checks the manifest resource and frontmatter.
- `sep-2640-skills-enumeration` checks listing, retrieval, file manifests, and caching attributes.
- `sep-2640-skills-directory` checks directory traversal, a nested reference, and invalid directory requests.

Each server fixture registers its files with `McpServer.skill`. Effect derives the
extension capabilities, resource metadata, SHA-256 digests, and byte sizes.
The fixtures use single-page catalogs.

Four client fixtures exercise the same extension. The no-prefetch scenario
lists skills and exits. For the other three, the server serves a file whose digest,
size, or frontmatter differs from its listing. The client calls
`readSkillResource` and stops at the validation error. If it accepts the
manifest, the checker observes the attempt to read the supporting file.
The three scenarios share the same [client workload](./packages/mcp-fixture/src/skills-client.ts).

To run a server and a client example, use

```sh
bun run conformance:all --scenario sep-2640-skills-enumeration --timeout 30000
bun run conformance:client sep-2640-client-verify-digest
```

## Add a scenario

Read the official scenario to identify its protocol revisions, required
capabilities, messages, and expected results.

1. Create `scenarios/<scenario-name>/` with its own `package.json`,
   `tsconfig.json`, and `src/index.ts`.
2. For a server, register the features under test with `McpServer.layerHttp`
   and start the Bun listener. For a client, connect to the runner's URL
   using the requested protocol adapter.
3. Register a server in [the server registry](./apps/conformance/src/scenarios.ts)
   or a client in [the client matrix](./apps/conformance/src/matrix/scenarios.ts).
   Include the upstream scenario ID and applicable protocols.
4. Run `bun run conformance:coverage`, then
   `bun run conformance:all --scenario <scenario-name>`.

The [tools-list fixture](scenarios/tools-list/src/index.ts) shows how to
register a typed toolkit. The [image fixture](scenarios/tools-call-image/src/index.ts)
maps PNG bytes to an MCP image block using the toolkit's `content` option.
The [mixed-content fixture](scenarios/tools-call-mixed-content/src/index.ts)
constructs an explicit `McpSchema.CallToolResult`. The
[tool error fixture](scenarios/tools-call-error/src/index.ts) declares a
toolkit failure and lets Effect map its message into the MCP error result.
