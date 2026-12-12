import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer, Schema } from "effect";
import { McpServer, Tool, Toolkit } from "effect/ai";
import { HttpRouter, HttpServer } from "effect/http";
import { McpProtocolConfig, McpServerConfig } from "@repo/mcp-fixture";

const SimpleTextTool = Tool.make("test_simple_text", {
  description: "Returns test text.",
  parameters: Tool.EmptyParams,
  success: Schema.String,
});

const SimpleTextToolkit = Toolkit.make(SimpleTextTool);
const SimpleTextHandlers = SimpleTextToolkit.toLayer({
  test_simple_text: () =>
    Effect.succeed("This is a simple text response for testing."),
});

const SimpleTextFeatures = McpServer.toolkit(SimpleTextToolkit).pipe(
  Layer.provide(SimpleTextHandlers),
);

const McpHttpLive = Effect.map(
  McpProtocolConfig,
  ({ protocols, allowedOrigins }) =>
    McpServer.layerHttp({
      name: "Effect MCP fixture: tools-call-simple-text",
      version: "0.1.0",
      path: "/mcp",
      protocols,
      allowedOrigins,
    }),
).pipe(Layer.unwrap);

const ScenarioLive = SimpleTextFeatures.pipe(Layer.provideMerge(McpHttpLive));

const MainLive = ScenarioLive.pipe(
  HttpRouter.serve,
  HttpServer.withLogAddress,
  Layer.provide(BunHttpServer.layerConfig(McpServerConfig)),
);

const main = Layer.launch(MainLive).pipe(Effect.satisfiesServicesType<never>());

BunRuntime.runMain(main);
