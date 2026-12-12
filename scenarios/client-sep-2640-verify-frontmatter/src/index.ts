import { BunRuntime } from "@effect/platform-bun";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { verifySkillManifest } from "@repo/mcp-fixture/skills-client";

verifySkillManifest.pipe(
  Effect.scoped,
  Effect.provide(FetchHttpClient.layer),
  BunRuntime.runMain,
);
