import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer, Schema } from "effect";
import { McpSchema, McpServer, Tool, Toolkit } from "effect/ai";
import { HttpRouter, HttpServer } from "effect/http";
import { McpProtocolConfig, McpServerConfig } from "@repo/mcp-fixture";

const ElicitationTool = Tool.make("test_input_required_result_elicitation", {
  description: "Requests a name through MRTR.",
  parameters: Tool.EmptyParams,
  success: Schema.String,
  failure: McpSchema.InputRequired,
  dependencies: [McpSchema.McpRequestContext],
});

const ElicitationToolkit = Toolkit.make(ElicitationTool);
const AcceptedName = Schema.Struct({
  action: Schema.Literal("accept"),
  content: Schema.Struct({ name: Schema.String }),
});

const ElicitationHandlers = ElicitationToolkit.toLayer({
  test_input_required_result_elicitation: () =>
    Effect.gen(function* () {
      const context = yield* McpSchema.McpRequestContext;
      const response = context.inputResponses?.["user_name"];
      if (response === undefined) {
        return yield* Effect.fail(
          new McpSchema.InputRequired({
            inputRequests: {
              user_name: {
                method: "elicitation/create",
                params: {
                  message: "What is your name?",
                  requestedSchema: {
                    type: "object",
                    properties: { name: { type: "string" } },
                    required: ["name"],
                  },
                },
              },
            },
          }),
        );
      }
      return Schema.is(AcceptedName)(response)
        ? `Hello, ${response.content.name}!`
        : "Elicitation completed.";
    }),
});

const ElicitationFeatures = McpServer.toolkit(ElicitationToolkit).pipe(
  Layer.provide(ElicitationHandlers),
);

const McpHttpLive = Effect.map(
  McpProtocolConfig,
  ({ protocols, allowedOrigins }) =>
    McpServer.layerHttp({
      name: "Effect MCP fixture: input-required-result-basic-elicitation",
      version: "0.1.0",
      path: "/mcp",
      protocols,
      allowedOrigins,
    }),
).pipe(Layer.unwrap);

const ScenarioLive = ElicitationFeatures.pipe(Layer.provideMerge(McpHttpLive));

const MainLive = ScenarioLive.pipe(
  HttpRouter.serve,
  HttpServer.withLogAddress,
  Layer.provide(BunHttpServer.layerConfig(McpServerConfig)),
);

const main = Layer.launch(MainLive).pipe(Effect.satisfiesServicesType<never>());

BunRuntime.runMain(main);
