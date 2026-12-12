import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer, Schema } from "effect";
import { McpServer, Tool, Toolkit } from "effect/ai";
import { HttpRouter, HttpServer } from "effect/http";
import { McpProtocolConfig, McpServerConfig } from "@repo/mcp-fixture";
import { whitePixelPng } from "@repo/mcp-fixture/media";

const ImageContentTool = Tool.make("test_image_content", {
  description: "Returns a PNG image.",
  parameters: Tool.EmptyParams,
  success: Schema.Uint8ArrayFromBase64,
});

const ImageContentToolkit = Toolkit.make(ImageContentTool);
const ImageContentHandlers = ImageContentToolkit.toLayer({
  test_image_content: () => Effect.succeed(whitePixelPng),
});

const ImageContentFeatures = McpServer.toolkit(ImageContentToolkit, {
  content: {
    test_image_content: (data) => [
      { type: "image", data, mimeType: "image/png" },
    ],
  },
}).pipe(Layer.provide(ImageContentHandlers));

const McpHttpLive = Effect.map(
  McpProtocolConfig,
  ({ protocols, allowedOrigins }) =>
    McpServer.layerHttp({
      name: "Effect MCP fixture: tools-call-image",
      version: "0.1.0",
      path: "/mcp",
      protocols,
      allowedOrigins,
    }),
).pipe(Layer.unwrap);

const ScenarioLive = ImageContentFeatures.pipe(Layer.provideMerge(McpHttpLive));

const MainLive = ScenarioLive.pipe(
  HttpRouter.serve,
  HttpServer.withLogAddress,
  Layer.provide(BunHttpServer.layerConfig(McpServerConfig)),
);

const main = Layer.launch(MainLive).pipe(Effect.satisfiesServicesType<never>());

BunRuntime.runMain(main);
