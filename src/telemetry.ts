export const TOOL_VERSION = "0.1.0";

export interface TelemetryReport<T extends Record<string, unknown>> {
  schema_version: "1.0";
  tool: "context-slimmer";
  version: string;
  timestamp_utc: string;
  duration_ms: number;
  status: "ok" | "error";
  metrics: T;
}

export function buildReport<T extends Record<string, unknown>>(
  metrics: T,
  durationMs: number,
  status: "ok" | "error" = "ok",
): TelemetryReport<T> {
  return {
    schema_version: "1.0",
    tool: "context-slimmer",
    version: TOOL_VERSION,
    timestamp_utc: new Date().toISOString(),
    duration_ms: Number(durationMs.toFixed(3)),
    status,
    metrics,
  };
}
