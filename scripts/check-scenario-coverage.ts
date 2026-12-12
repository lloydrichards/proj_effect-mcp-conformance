import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { matrixScenarios } from "../apps/conformance/src/matrix/scenarios";
import { unavailableScenarios } from "../apps/conformance/src/scenarios";

const oauthScenarios = [
  "auth/metadata-default",
  "auth/metadata-var1",
  "auth/metadata-var2",
  "auth/metadata-var3",
  "auth/basic-cimd",
  "auth/scope-from-www-authenticate",
  "auth/scope-from-scopes-supported",
  "auth/scope-omitted-when-undefined",
  "auth/scope-step-up",
  "auth/scope-retry-limit",
  "auth/token-endpoint-auth-basic",
  "auth/token-endpoint-auth-post",
  "auth/token-endpoint-auth-none",
  "auth/pre-registration",
  "auth/2025-03-26-oauth-metadata-backcompat",
  "auth/2025-03-26-oauth-endpoint-fallback",
  "auth/resource-mismatch",
  "auth/offline-access-scope",
  "auth/offline-access-not-supported",
  "auth/authorization-server-migration",
  "auth/iss-supported",
  "auth/iss-not-advertised",
  "auth/iss-supported-missing",
  "auth/iss-wrong-issuer",
  "auth/iss-unexpected",
  "auth/iss-normalized",
  "auth/metadata-issuer-mismatch",
  "auth/client-credentials-jwt",
  "auth/client-credentials-basic",
  "auth/enterprise-managed-authorization",
  "auth/dpop",
  "auth/dpop-nonce",
  "auth/wif-jwt-bearer",
];

const authorizationServerReason =
  "This suite tests Effect MCP clients and resource servers. This scenario requires a separate OAuth authorization server.";
const unavailable = {
  server: unavailableScenarios,
  client: {
    ...Object.fromEntries(
      oauthScenarios.map((name) => [name, "McpClient has no OAuth flow."]),
    ),
    "elicitation-sep1034-client-defaults":
      "McpClient has no handler for server-initiated elicitation requests on the stateful transport.",
    "sse-retry": "McpClient.http has no automatic SSE reconnection.",
  },
  authorization: {
    "authorization-server-metadata-endpoint": authorizationServerReason,
    "authorization-code-grant": authorizationServerReason,
  },
};

const cli = fileURLToPath(
  import.meta.resolve("@modelcontextprotocol/conformance/dist/index.js"),
);
for (const direction of ["server", "client", "authorization"] as const) {
  const listing = execFileSync(
    process.execPath,
    [cli, "list", `--${direction}`],
    {
      encoding: "utf8",
    },
  );
  const upstream = new Map<string, string[]>();
  for (const line of listing.trimEnd().split(/\r?\n/)) {
    if (
      /^(Server|Client|Authorization server) scenarios \(.*\):$/.test(line) ||
      !line.trim()
    )
      continue;
    const [, name, applicability] =
      /^\s*-\s+(\S+)\s+\[(extension|\d{4}-\d{2}-\d{2}(?:,\s*\d{4}-\d{2}-\d{2})*)\]\s*$/.exec(
        line,
      ) ?? [];
    if (!name || !applicability)
      throw new Error(`Invalid upstream ${direction} scenario entry: ${line}`);
    if (upstream.has(name))
      throw new Error(`Duplicate upstream ${direction} scenario: ${name}`);
    upstream.set(
      name,
      applicability === "extension" ? [] : applicability.split(/,\s*/),
    );
  }
  if (upstream.size === 0)
    throw new Error(`No upstream ${direction} scenarios found`);
  const implemented = new Map<string, Set<string>>();
  for (const scenario of matrixScenarios) {
    if (scenario.direction !== direction) continue;
    const versions =
      implemented.get(scenario.conformanceName) ?? new Set<string>();
    for (const version of scenario.protocolVersions) versions.add(version);
    implemented.set(scenario.conformanceName, versions);
  }
  const excluded = unavailable[direction];
  console.log(
    `${direction}: ${upstream.size} upstream, ${implemented.size} implemented, ${Object.keys(excluded).length} excluded.`,
  );
  for (const [name, reason] of Object.entries(excluded)) {
    console.log(`  ${name}: ${reason}`);
  }
  for (const [name, versions] of upstream) {
    const covered = implemented.get(name);
    if (covered) {
      for (const version of versions) {
        if (!covered.has(version)) {
          console.error(
            `Missing ${direction} protocol coverage: ${name} on ${version}`,
          );
          process.exitCode = 1;
        }
      }
    } else if (!Object.hasOwn(excluded, name)) {
      console.error(`Unaccounted ${direction} scenario: ${name}`);
      process.exitCode = 1;
    }
  }
  for (const name of new Set([
    ...implemented.keys(),
    ...Object.keys(excluded),
  ])) {
    if (!upstream.has(name)) {
      console.error(`Removed upstream ${direction} scenario: ${name}`);
      process.exitCode = 1;
    }
    if (implemented.has(name) && Object.hasOwn(excluded, name)) {
      console.error(
        `Implemented ${direction} scenario still excluded: ${name}`,
      );
      process.exitCode = 1;
    }
  }
}
