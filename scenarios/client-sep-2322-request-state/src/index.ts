import { BunRuntime } from "@effect/platform-bun";
import { Effect } from "effect";
import { McpClient } from "effect/ai";
import { FetchHttpClient } from "effect/http";
import { FixtureError, runnerConfiguration } from "@repo/mcp-fixture/client";

const main = Effect.gen(function* () {
  const { url, protocol } = yield* runnerConfiguration;
  const transport = yield* McpClient.http({ url, protocol });
  const client = yield* McpClient.make({
    name: "effect-conformance-client",
    version: "0.0.0",
    timeout: "10 seconds",
    capabilities: { elicitation: { form: {} } },
  }).pipe(Effect.provideService(McpClient.Transport, transport));

  const tools = yield* client.listTools();
  const echoState = tools.find(({ name }) => name === "test_mrtr_echo_state");
  const noState = tools.find(({ name }) => name === "test_mrtr_no_state");
  const unrelated = tools.find(({ name }) => name === "test_mrtr_unrelated");
  const noResultType = tools.find(
    ({ name }) => name === "test_mrtr_no_result_type",
  );
  if (!echoState || !noState || !unrelated || !noResultType) {
    return yield* new FixtureError({ message: "Missing SEP-2322 tools" });
  }

  for (const tool of [echoState, noState]) {
    const call = { tool, arguments: {} };
    yield* client.callTool(call).pipe(
      Effect.catch((error) => {
        const reason = error.reason;
        if (reason._tag !== "InputRequiredError") return Effect.fail(error);
        return Effect.gen(function* () {
          if (tool === echoState) {
            yield* client.callTool({ tool: unrelated, arguments: {} });
          }
          return yield* client.callTool({
            ...call,
            inputResponses: {
              confirm: { action: "accept", content: { confirmed: true } },
            },
            requestState: reason.result.requestState,
          });
        });
      }),
    );
  }
  yield* client.callTool({ tool: noResultType, arguments: {} });
});

main.pipe(
  Effect.scoped,
  Effect.provide(FetchHttpClient.layer),
  BunRuntime.runMain,
);
