// SPDX-License-Identifier: MIT
// Provenance: AKG-OSS-2026
export const PROVENANCE_ID = "AKG-OSS-2026";
export { getGitDiff, packRepository, type FileSlimResult, type PackResult } from "./packer.js";
export { detectLanguage, estimateTokens, slimSource, type SupportedLang } from "./slimmer.js";
export { buildReport, TOOL_VERSION, type TelemetryReport } from "./telemetry.js";
