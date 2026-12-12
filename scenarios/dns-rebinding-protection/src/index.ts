import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer } from "effect";
import { McpServer } from "effect/ai";
import { HttpRouter, HttpServer } from "effect/http";
import { McpProtocolConfig, McpServerConfig } from "@repo/mcp-fixture";

const DnsRebindingProtectedServer = Effect.gen(function* () {
  const { protocols } = yield* McpProtocolConfig;
  const { address } = yield* HttpServer.HttpServer;
  if (!("port" in address))
    return yield* Effect.die(
      new Error("DNS rebinding fixture requires a TCP listener"),
    );
  return McpServer.layerHttp({
    name: "Effect MCP fixture: dns-rebinding-protection",
    version: "0.1.0",
    path: "/mcp",
    protocols,
    allowedOrigins: [
      `http://localhost:${address.port}`,
      `http://127.0.0.1:${address.port}`,
      `http://[::1]:${address.port}`,
    ],
  });
}).pipe(Layer.unwrap);

const MainLive = DnsRebindingProtectedServer.pipe(
  HttpRouter.serve,
  HttpServer.withLogAddress,
  Layer.provide(BunHttpServer.layerConfig(McpServerConfig)),
);

const main = Layer.launch(MainLive).pipe(Effect.satisfiesServicesType<never>());

BunRuntime.runMain(main);
