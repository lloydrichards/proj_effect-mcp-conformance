import { Config, Data, Effect } from "effect";
import { McpProtocol } from "effect/ai";

export class FixtureError extends Data.TaggedError("FixtureError")<{
  readonly message: string;
}> {}

export const runnerConfiguration = Effect.gen(function* () {
  const version = yield* Config.Literals(
    ["2025-06-18", "2025-11-25", "2026-07-28"],
    "MCP_CONFORMANCE_PROTOCOL_VERSION",
  );
  const url = process.argv[2];
  if (url === undefined)
    return yield* new FixtureError({ message: "Missing server URL" });
  return {
    url,
    protocol: {
      "2025-06-18": McpProtocol.v2025_06_18,
      "2025-11-25": McpProtocol.v2025_11_25,
      "2026-07-28": McpProtocol.v2026_07_28,
    }[version],
  };
});
