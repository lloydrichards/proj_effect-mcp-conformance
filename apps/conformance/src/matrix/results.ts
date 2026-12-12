import { resultExitCode, skippedExitCode, type Check } from "../results";

export type CellStatus = "PASS" | "FAIL" | "TIMEOUT" | "SKIP";

// The CLI reports the client process exit code only in stderr.
export const reportedClientExitCode = (log: string): number | undefined => {
  const match = /^Client exited with code (-?\d+)\r?$/m.exec(log);
  return match === null ? undefined : Number(match[1]);
};

export const classifyResult = (
  exitCode: number | null,
  timedOut: boolean,
  checks: ReadonlyArray<Check>,
  clientExitCode?: number,
): CellStatus => {
  if (timedOut) return "TIMEOUT";
  if (clientExitCode !== undefined && clientExitCode !== 0) return "FAIL";
  if (exitCode === null) return "FAIL";
  const result = resultExitCode(
    exitCode === skippedExitCode ? 0 : exitCode,
    checks,
  );
  return result === skippedExitCode ? "SKIP" : result === 0 ? "PASS" : "FAIL";
};
