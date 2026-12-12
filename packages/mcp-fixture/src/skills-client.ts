import { Effect } from "effect";
import { McpClient } from "effect/ai";
import { FixtureError, runnerConfiguration } from "./client";

export const discoverSkill = Effect.gen(function* () {
  const { url, protocol } = yield* runnerConfiguration;
  const transport = yield* McpClient.http({ url, protocol });
  const client = yield* McpClient.make({
    name: "effect-conformance-client",
    version: "0.0.0",
    extensions: { skills: true },
    timeout: "10 seconds",
  }).pipe(Effect.provideService(McpClient.Transport, transport));

  const [skill] = yield* client.listSkills();
  if (skill === undefined)
    return yield* new FixtureError({ message: "No skill advertised" });
  return { client, skill };
});

// The three integrity scenarios serve different invalid manifests to the same client.
export const verifySkillManifest = Effect.gen(function* () {
  const { client, skill } = yield* discoverSkill;
  const manifest = yield* Effect.result(
    client.readSkillResource({ skill, uri: skill.uri }),
  );
  if (manifest._tag === "Failure") {
    if (manifest.failure.reason._tag === "ValidationError") return;
    return yield* manifest.failure;
  }

  // The checker observes this read if the client accepts the invalid manifest.
  yield* client.readSkillResource({
    skill,
    uri: new URL("references/FORMS.md", skill.uri).href,
  });
  return yield* new FixtureError({
    message: "Client accepted the invalid manifest",
  });
});
