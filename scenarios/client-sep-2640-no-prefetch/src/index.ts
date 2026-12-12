import { BunRuntime } from "@effect/platform-bun";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { discoverSkill } from "@repo/mcp-fixture/skills-client";

discoverSkill.pipe(
  Effect.scoped,
  Effect.provide(FetchHttpClient.layer),
  BunRuntime.runMain,
);
