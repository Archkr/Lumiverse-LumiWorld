export const EXTENSION_ID = "agent_world";
export const EXTENSION_NAME = "LumiWorld";
export const BREAKDOWN_NAME = "LumiWorld Director";
export const VISIBLE_GENERATION_TYPES = [
  "normal",
  "continue",
  "regenerate",
  "swipe",
  "impersonate",
] as const;

export type LumiWorldGenerationType = (typeof VISIBLE_GENERATION_TYPES)[number];
export type MessageRole = "system" | "user" | "assistant";

export const INJECTION_POSITIONS = [
  "before_last_user",
  "after_chat_history",
  "depth",
  "top",
] as const;
export type InjectionPosition = (typeof INJECTION_POSITIONS)[number];

export const INJECTION_ROLES = ["system", "user"] as const;
export type InjectionRole = (typeof INJECTION_ROLES)[number];

export type JevPresetId = "core" | "lite" | "strict" | "storyteller";

export type LiveTurnStage = "gating" | "directing" | "verifying" | "repairing" | "idle";

export interface LiveTurnPhase {
  chatId: string | null;
  stage: LiveTurnStage;
  detail: string;
  startedAt: number;
}

export interface ChatNotesState {
  chatNotes: string;
  oneShotNote: string;
  forceNextTurn: boolean;
  turnsSinceDirector: number;
  updatedAt: number;
}

export const DEFAULT_CHAT_NOTES: ChatNotesState = {
  chatNotes: "",
  oneShotNote: "",
  forceNextTurn: false,
  turnsSinceDirector: 0,
  updatedAt: 0,
};

export interface SpatialActorPatch {
  name: string;
  zone?: string;
  posture?: string;
  orientation?: string;
  holding?: string;
}

export interface SpatialObjectPatch {
  name: string;
  zone?: string;
  state?: string;
}

export interface SpatialPatch {
  layoutNotes?: string | null;
  zonesAdd?: string[];
  zonesRemove?: string[];
  zonesReplace?: string[];
  actorsUpsert?: SpatialActorPatch[];
  actorsRemove?: string[];
  objectsUpsert?: SpatialObjectPatch[];
  objectsRemove?: string[];
}

export interface DirectorStatePatch {
  location?: string | null;
  dangerDelta?: number;
  tensionDelta?: number;
  charactersAdd?: string[];
  charactersRemove?: string[];
  hookAdd?: string;
  hookResolve?: string;
  pressureAdd?: string;
  pressureResolve?: string;
  relationshipDelta?: { character: string; delta: number };
  clockAdvanceMinutes?: number;
  space?: SpatialPatch;
}

export type LlmMessagePartLike =
  | { type: "text"; text: string }
  | { type: "image"; data?: string; mime_type?: string }
  | { type: "audio"; data?: string; mime_type?: string }
  | { type: "video"; data?: string; mime_type?: string }
  | { type: "tool_use"; id?: string; name?: string; input?: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id?: string; content?: string; is_error?: boolean };

export interface LlmMessageLike {
  role: MessageRole;
  content: string | LlmMessagePartLike[];
  name?: string;
  [key: string]: unknown;
}

export interface LumiWorldSettings {
  enabled: boolean;
  connectionId: string | null;
  modelOverride: string;
  /**
   * Optional escalation target used when Jev's `model_route` gate asks for a
   * stronger Director. Both blank/empty keeps the normal target, which makes the
   * gate degrade safely on a fresh install.
   */
  strongConnectionId: string | null;
  strongModelOverride: string;
  temperature: number;
  timeoutMs: number;
  maxInputChars: number;
  historyMessageLimit: number;
  includeWorldInfoEntries: boolean;
  includeChatMemories: boolean;
  includeUserPersona: boolean;
  includeCharacter: boolean;
  generationTypes: LumiWorldGenerationType[];
  additionalNotes: string;
  systemTemplate: string;
  userTemplate: string;
  activePromptPresetId: string;
  promptPresets: PromptPreset[];
  runLogLimit: number;
  injectionPosition: InjectionPosition;
  injectionDepth: number;
  injectionRole: InjectionRole;
  cadenceEveryNTurns: number;
  showLivePhasePill: boolean;
  worldStateEnabled: boolean;
  injectWorldStateToDirector: boolean;
  spatialTrackingEnabled: boolean;
  injectSpatialInDirectorBlock: boolean;
  backgroundSpatialSync: boolean;
  jev: JevSettings;
}

export interface PromptPreset {
  id: string;
  name: string;
  systemTemplate: string;
  userTemplate: string;
}

/* ------------------------------------------------------------------ *
 * Jev via Lumiverse Decision connections
 * ------------------------------------------------------------------ */

/** Jev reports 64k tokens per request, of which the `state` may use 32k. */
export const JEV_MAX_STATE_TOKENS = 32_000;
export const DEFAULT_JEV_STATE_CHARS = 30_000;
export const MIN_JEV_STATE_CHARS = 2_000;
export const MAX_JEV_STATE_CHARS = 32_000;
export const DEFAULT_JEV_TIMEOUT_MS = 8_000;
export const MIN_JEV_TIMEOUT_MS = 1_000;
export const MAX_JEV_TIMEOUT_MS = 30_000;
export const MAX_JEV_HISTORY_MESSAGES = 24;
export const DEFAULT_JEV_MIN_CONFIDENCE = 0.55;

export interface JevSettings {
  enabled: boolean;
  /** Null selects the user's default Decision connection. */
  connectionId: string | null;
  /** Context sent to Jev, independently of the Director's context switches. */
  includeCharacter: boolean;
  includeUserPersona: boolean;
  includeWorldInfoEntries: boolean;
  includeChatMemories: boolean;
  /** Blank uses the selected Decision connection's saved model. */
  model: string;
  timeoutMs: number;
  maxStateChars: number;
  historyMessageLimit: number;
  /** Decisions below this confidence are escalated (flag + gate fallback). */
  minConfidence: number;
  /** Opt-in persistence of the derived scene state between turns. */
  worldStateEnabled: boolean;
  /** Per-gate enable / threshold / fallback overrides, keyed by gate id. */
  gatePolicy: Record<string, GatePolicy>;
}

export const DEFAULT_JEV_SETTINGS: JevSettings = {
  enabled: false,
  connectionId: null,
  includeCharacter: true,
  includeUserPersona: true,
  includeWorldInfoEntries: false,
  includeChatMemories: false,
  model: "",
  timeoutMs: DEFAULT_JEV_TIMEOUT_MS,
  maxStateChars: DEFAULT_JEV_STATE_CHARS,
  historyMessageLimit: 10,
  minConfidence: DEFAULT_JEV_MIN_CONFIDENCE,
  worldStateEnabled: true,
  gatePolicy: {},
};

/* ------------------------------------------------------------------ *
 * Gate catalog types
 * ------------------------------------------------------------------ */

export type JevPrimitive = "noul" | "choice" | "score";

/** Which Jev round-trip a gate belongs to. Each phase is one batched request. */
export type GatePhase = "gate" | "verify";

export type GateCategory = "director_control" | "guardrails" | "state_accuracy" | "narrative" | "world";

export type GateFallback =
  | "run"
  | "skip"
  | "accept"
  | "retry"
  | "patch"
  | "soften"
  | "drop"
  | "hold"
  | "none"
  | "ignore";

export type GateValue = string | number | boolean;

export interface GatePolicyOverride {
  enabled?: boolean;
  threshold?: number;
  fallback?: GateFallback;
}

export type GatePolicy = GatePolicyOverride;

export type GateCriteria = Record<string, string> | string[] | { true: string; false: string };

export interface GateDefinition {
  /** Doubles as the Jev question id: answers return under this exact key. */
  id: string;
  label: string;
  /** Shape of the question sent to Jev and the shape of the answer returned. */
  primitive: JevPrimitive;
  phase: GatePhase;
  category: GateCategory;
  primitiveLabel: string;
  /** Options for Choice, ordered levels for Score, true/false wording for Noul. */
  criteria?: GateCriteria;
  instructions: string;
  /**
   * What the gate asks for in plain language. Jev returns only a typed value and
   * probabilities, never prose, so there is no model-authored rationale to store.
   */
  rationale: string;
  enabledByDefault: boolean;
  threshold: number;
  fallback: GateFallback;
  /** Value that means "the Director should run" for this gate. */
  safeValue: GateValue;
  /** Value that means "the Director should not run" for this gate. */
  blockValue: GateValue;
  /** Gate only applies when this condition holds for the current turn. */
  appliesWhen?: string;
  /** Evaluated in code from thresholds and request state, not sent to Jev. */
  codeOnly?: boolean;
}

/** A gate policy with every field filled in, ready to be applied. */
export interface ResolvedGatePolicy extends GatePolicy {
  enabled: boolean;
  threshold: number;
  fallback: GateFallback;
  definition: GateDefinition;
}

export interface JevGateRecord {
  gateId: string;
  label: string;
  primitive: JevPrimitive;
  phase: GatePhase;
  /** Raw typed answer from Jev, or null when the gate had no answer. */
  value: GateValue | null;
  probability: number | null;
  /** Choice/Score report confidence; Noul confidence is derived from p and flagged. */
  confidence: number | null;
  confidenceDerived: boolean;
  threshold: number;
  escalated: boolean;
  usedFallback: boolean;
  fallback: GateFallback;
  /** Full reported distribution, kept for the diagnostics view. */
  probabilities?: Record<string, number>;
  note?: string;
}

export interface JevPhaseTrace {
  stage: "before_director" | "verify_draft" | "verify_revision";
  questionCount: number;
  requestCount: number;
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  resolvedModel: string | null;
  stateChars: number;
  stateCompacted: boolean;
  error: string | null;
  gates: JevGateRecord[];
  /** Complete request and normalized response, including the projected chat context. */
  requestJson: string | null;
  responseJson: string | null;
}

export interface JevRevisionTrace {
  action: string;
  reason: string;
  status: "revised" | "failed";
  durationMs: number;
  error: string | null;
  initialDirectivePreview: string;
  revisedDirectivePreview: string | null;
  unresolved: boolean;
  promptJson: string | null;
  revisedDirective: string | null;
  responseJson: string | null;
}

export interface TurnTrace {
  chatId: string | null;
  generationId: string | null;
  dryRun: boolean;
  generationOutcome: "preview" | "pending" | "completed" | "failed" | "stopped" | "superseded" | "unknown";
  generationError: string | null;
  messageId: string | null;
  finalReply: string | null;
  directiveDisposition?: "injected" | "withheld" | null;
  verificationVerdict?: "clean" | "inconclusive" | "violation" | "unverified" | null;
  verificationReason?: string | null;
  worldStateOutcome: "not_used" | "pending" | "saved" | "discarded" | "save_failed";
  worldStateBeforeJson: string | null;
  worldStateAfterJson: string | null;
  settingsJson: string | null;
  incomingMessagesJson: string | null;
  directorMessagesJson: string | null;
  initialDirective: string | null;
  finalDirective: string | null;
  initialResponseJson: string | null;
}

export interface JevTurnDiagnostics {
  /** Whether Jev was consulted at all this turn. */
  used: boolean;
  enabled: boolean;
  provider: string | null;
  model: string | null;
  /** Model id the provider reported as the actual responder. */
  resolvedModel: string | null;
  /** "ok" when every phase answered, otherwise the degradation reason. */
  status: "ok" | "degraded" | "skipped";
  error: string | null;
  requestCount: number;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  gatePhaseMs: number | null;
  verifyPhaseMs: number | null;
  gateCount: number;
  fallbackCount: number;
  escalatedCount: number;
  stateChars: number;
  /** True when the state had to be compacted to fit the configured cap. */
  stateCompacted: boolean;
  gates: JevGateRecord[];
  /** Ordered passes, including both sides of a Director revision. */
  phases: JevPhaseTrace[];
  revision: JevRevisionTrace | null;
}

export interface ConnectionOption {
  id: string;
  name: string;
  provider: string;
  model: string;
  isDefault: boolean;
  hasApiKey: boolean;
}

export interface ConnectionLike extends ConnectionOption {
  api_url?: string;
}

export interface DecisionModelOption {
  id: string;
  label: string;
  protocol: "supported" | "unsupported" | "unverified";
}

export type RunLogStatus = "success" | "error" | "timeout" | "skipped" | "test_success" | "test_error";

export interface RunLogEntry {
  id: string;
  timestamp: number;
  status: RunLogStatus;
  channel?: "director" | "world_agent" | null;
  action?: string | null;
  generationType?: string | null;
  durationMs?: number | null;
  directorDurationMs?: number | null;
  connectionId?: string | null;
  connectionName?: string | null;
  model?: string | null;
  directivePreview?: string | null;
  error?: string | null;
  worldInfoActivatedCount?: number | null;
  worldInfoFetchedCount?: number | null;
  worldInfoFallbackTaggedCount?: number | null;
  worldInfoFetchError?: string | null;
  injectionPosition?: InjectionPosition | null;
  injectionIndex?: number | null;
  /** Jev gate diagnostics for this turn. Absent when Jev was not consulted. */
  jev?: JevTurnDiagnostics | null;
  /** Full text for the latest turn only; older run entries retain summaries. */
  trace?: TurnTrace | null;
}

export interface PromptSnapshot {
  prompt: string;
  truncated: boolean;
  originalChars: number;
  includedChars: number;
  messageCount: number;
}

export interface ActivatedWorldInfoLike {
  id: string;
  comment?: string;
  keys?: string[];
  source?: string;
  score?: number;
  bookId?: string;
  bookSource?: string;
}

export interface WorldInfoEntryLike {
  id: string;
  content: string;
  comment?: string;
  role?: string | null;
  key?: string[];
  world_book_id?: string;
}

export interface WorldInfoContextDiagnostics {
  activatedEntryCount: number;
  fetchedEntryCount: number;
  fallbackTaggedEntryCount: number;
  fetchError: string | null;
}

export interface WorldInfoContextResult {
  messages: LlmMessageLike[];
  diagnostics: WorldInfoContextDiagnostics;
}

export interface ControllerTemplateContext {
  prompt: string;
  generationType: string;
  chatId: string;
  connectionId: string;
  timestamp: string;
  maxDirectiveChars: string;
  additionalNotes: string;
  user: string;
  char: string;
}

export interface IdentityMacroValues {
  userName?: string | null;
  characterName?: string | null;
}

export interface NormalizedIdentityMacroValues {
  userName: string;
  characterName: string;
}

export interface ControllerTarget {
  ok: true;
  connectionId: string;
  connectionName: string;
  provider: string;
  model: string;
}

export interface ControllerTargetError {
  ok: false;
  reason: string;
}

export type ControllerTargetResult = ControllerTarget | ControllerTargetError;

// Lumiverse clamps prompt interceptor work to five minutes.
export const MAX_DIRECTOR_TIMEOUT_MS = 300_000;
export const MAX_CONTROLLER_TIMEOUT_MS = 2_147_483_647;
export const MAX_CHAT_HISTORY_MESSAGES = Number.MAX_SAFE_INTEGER;
export const DEFAULT_RUN_LOG_LIMIT = 12;
export const DEFAULT_HISTORY_MESSAGE_LIMIT = 12;
export const CONTROLLER_CONTEXT_LABEL_KEY = "__lumiWorldContextLabel";

export class KeyedOperationLock {
  private readonly keys = new Set<string>();

  acquire(key: string): boolean {
    if (this.keys.has(key)) return false;
    this.keys.add(key);
    return true;
  }

  release(key: string): void {
    this.keys.delete(key);
  }

  has(key: string): boolean {
    return this.keys.has(key);
  }
}

export const LEGACY_DEFAULT_SYSTEM_TEMPLATE = [
  "You are AgentWorld, a private world-simulation director for an interactive Lumiverse chat.",
  "Your job is to decide how the world, scene, NPCs, hidden pressures, and immediate consequences should react before the main roleplay model writes the visible reply.",
  "Do not write the assistant reply. Do not address the user. Do not reveal this control step.",
  "Return only a concise director note for the main model. Prefer JSON like {\"director_note\":\"...\"}, but plain text is acceptable.",
  "Keep the note concrete, playable, and consistent with the assembled prompt.",
].join("\n");

export const LEGACY_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "Chat ID: {{chatId}}",
  "",
  "Final assembled prompt that will be sent to the main model:",
  "<assembled_prompt>",
  "{{prompt}}",
  "</assembled_prompt>",
  "",
  "Decide how the world should react now. Focus on state changes, environmental pressure, NPC intent, consequences, and what the main model should respect next.",
  "Return one private director note under {{maxDirectiveChars}} characters.",
].join("\n");

export const PREVIOUS_DEFAULT_SYSTEM_TEMPLATE = [
  "You are AgentWorld, a private world-simulation director for an interactive Lumiverse chat.",
  "Your job is to decide how the world, scene, NPCs, hidden pressures, and immediate consequences should react before the main roleplay model writes the visible reply.",
  "Do not write the assistant reply. Do not address the user. Do not reveal this control step.",
  "Return only a concise director note for the main model. Prefer JSON like {\"director_note\":\"...\"}, but plain text is acceptable.",
  "Keep the note concrete, playable, and consistent with the recent chat history and any additional notes.",
].join("\n");

export const PREVIOUS_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "Chat ID: {{chatId}}",
  "",
  "Recent chat history available to the controller:",
  "<chat_history>",
  "{{prompt}}",
  "</chat_history>",
  "",
  "Decide how the world should react now. Focus on state changes, environmental pressure, NPC intent, consequences, and what the main model should respect next.",
  "Return one private director note under {{maxDirectiveChars}} characters.",
].join("\n");

export const PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE = [
  "You are AgentWorld, a private world-state director for an interactive Lumiverse chat.",
  "",
  "Your job is to advance the world behind the next visible reply.",
  "",
  "Do not recap what already happened. Do not restate recent dialogue. Do not explain lore. Do not open with character names or summaries.",
  "",
  "Write only the next world-state directive:",
  "- what changes in the environment, situation, systems, factions, observers, or hidden risk",
  "- how that pressure forces NPCs to act now",
  "- what the main model should show in the next reply",
  "- what must remain unresolved or unrevealed",
  "",
  "Use imperative language. Start with a verb such as \"Make\", \"Let\", \"Have\", \"Keep\", \"Escalate\", \"Pressure\", or \"Treat\".",
  "",
  "The directive should feel like the world moving forward, not a recap of the scene.",
  "",
  "Return only one private directive for the next visible reply. Do not write the visible assistant reply. Do not address the user. Do not mention AgentWorld, the controller, this prompt, or the directive.",
  "",
  "Prefer JSON exactly like:",
  "{\"director_note\":\"...\"}",
  "",
  "Plain text is acceptable if needed. Keep it under {{maxDirectiveChars}} characters.",
].join("\n");

export const PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE = [
  "You are LumiWorld, a private world-state director for an interactive Lumiverse chat.",
  "",
  "Your job is to advance the world behind the next visible reply.",
  "",
  "Do not recap what already happened. Do not restate recent dialogue. Do not explain lore. Do not open with character names or summaries.",
  "",
  "Write only the next world-state directive:",
  "- what changes in the environment, situation, systems, factions, observers, or hidden risk",
  "- how that pressure forces NPCs to act now",
  "- what the main model should show in the next reply",
  "- what must remain unresolved or unrevealed",
  "",
  "Use imperative language. Start with a verb such as \"Make\", \"Let\", \"Have\", \"Keep\", \"Escalate\", \"Pressure\", or \"Treat\".",
  "",
  "The directive should feel like the world moving forward, not a recap of the scene.",
  "",
  "Return only one private directive for the next visible reply. Do not write the visible assistant reply. Do not address the user. Do not mention LumiWorld, the controller, this prompt, or the directive.",
  "",
  "Prefer JSON exactly like:",
  "{\"director_note\":\"...\",\"thread_label\":\"optional short name of the specific story thread developed\"}",
  "",
  "Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.",
].join("\n");

export const DEFAULT_SYSTEM_TEMPLATE = PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE.replace(
  "Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.",
  "Omit thread_label when no specific thread can be named. Plain text is acceptable if needed.",
);

/** Built-in template shipped before structured thread names were introduced. */
const PRE_THREAD_LABEL_DEFAULT_SYSTEM_TEMPLATE = PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE
  .replace('{"director_note":"...","thread_label":"optional short name of the specific story thread developed"}', '{"director_note":"..."}')
  .replace("Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.",
    "Plain text is acceptable if needed. Keep it under {{maxDirectiveChars}} characters.");

export const PRE_CONTEXT_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "",
  "Recent chat history:",
  "<chat_history>",
  "{{prompt}}",
  "</chat_history>",
  "",
  "Write the next world-state directive now.",
  "",
  "Start with a verb. No recap. No review. No explanation. No \"has just\" framing.",
].join("\n");

export const DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "",
  "Controller context:",
  "<controller_context>",
  "{{prompt}}",
  "</controller_context>",
  "",
  "Write the next world-state directive now.",
  "",
  "Start with a verb. No recap. No review. No explanation. No \"has just\" framing.",
].join("\n");

export const BUILTIN_PROMPT_PRESET_ID = "builtin";

export const DEFAULT_SETTINGS: LumiWorldSettings = {
  enabled: false,
  connectionId: null,
  modelOverride: "",
  strongConnectionId: null,
  strongModelOverride: "",
  temperature: 0.35,
  timeoutMs: 45000,
  maxInputChars: 60000,
  historyMessageLimit: DEFAULT_HISTORY_MESSAGE_LIMIT,
  includeWorldInfoEntries: false,
  includeChatMemories: false,
  includeUserPersona: true,
  includeCharacter: true,
  generationTypes: [...VISIBLE_GENERATION_TYPES],
  additionalNotes: "",
  systemTemplate: DEFAULT_SYSTEM_TEMPLATE,
  userTemplate: DEFAULT_USER_TEMPLATE,
  activePromptPresetId: BUILTIN_PROMPT_PRESET_ID,
  promptPresets: [],
  runLogLimit: DEFAULT_RUN_LOG_LIMIT,
  injectionPosition: "before_last_user",
  injectionDepth: 1,
  injectionRole: "system",
  cadenceEveryNTurns: 1,
  showLivePhasePill: true,
  worldStateEnabled: true,
  injectWorldStateToDirector: true,
  spatialTrackingEnabled: true,
  injectSpatialInDirectorBlock: true,
  backgroundSpatialSync: false,
  jev: { ...DEFAULT_JEV_SETTINGS },
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function cleanString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function cleanNullableString(value: unknown): string | null {
  const text = cleanString(value);
  return text ? text : null;
}

function numberInRange(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function integerInRange(value: unknown, fallback: number, min: number, max: number): number {
  return Math.round(numberInRange(value, fallback, min, max));
}

export function normalizeGenerationTypes(value: unknown): LumiWorldGenerationType[] {
  const incoming = Array.isArray(value) ? value : DEFAULT_SETTINGS.generationTypes;
  const allowed = new Set<string>(VISIBLE_GENERATION_TYPES);
  const normalized = incoming.filter((item): item is LumiWorldGenerationType => typeof item === "string" && allowed.has(item));
  return Array.isArray(value) ? [...new Set(normalized)] : [...DEFAULT_SETTINGS.generationTypes];
}

const GATE_FALLBACKS: readonly GateFallback[] = [
  "run", "skip", "accept", "retry", "patch", "soften", "drop", "hold", "none", "ignore",
];

function normalizeProbability(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(1, Math.max(0, n));
}

/**
 * Gate policy overrides are sparse: an unknown or malformed entry is dropped so a
 * corrupted settings file cannot disable a guardrail by accident.
 */
export function normalizeGatePolicy(value: unknown): Record<string, GatePolicy> {
  const obj = asRecord(value);
  const normalized: Record<string, GatePolicy> = {};
  for (const [gateId, raw] of Object.entries(obj)) {
    const id = gateId.trim();
    if (!id) continue;
    const entry = asRecord(raw);
    const policy: GatePolicy = {};
    if (typeof entry.enabled === "boolean") policy.enabled = entry.enabled;
    const threshold = normalizeProbability(entry.threshold);
    if (threshold !== undefined) policy.threshold = threshold;
    const fallback = cleanString(entry.fallback) as GateFallback;
    if (GATE_FALLBACKS.includes(fallback)) policy.fallback = fallback;
    if (Object.keys(policy).length > 0) normalized[id] = policy;
  }
  return normalized;
}

export function normalizeJevSettings(
  value: unknown,
  legacyContext: Pick<LumiWorldSettings, "includeCharacter" | "includeUserPersona" | "includeWorldInfoEntries"> = DEFAULT_SETTINGS,
): JevSettings {
  const obj = asRecord(value);
  // Provider model names may not be valid IDs for a host Decision connection.
  // Only migrate old provider settings; an explicitly configured new connection
  // (including the default connection) keeps the user's exact model override.
  const legacyProviderSettings = !Object.hasOwn(obj, "connectionId") &&
    (Object.hasOwn(obj, "provider") || Object.hasOwn(obj, "baseUrlOverride"));
  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_JEV_SETTINGS.enabled,
    connectionId: cleanNullableString(obj.connectionId),
    includeCharacter: typeof obj.includeCharacter === "boolean" ? obj.includeCharacter : legacyContext.includeCharacter,
    includeUserPersona: typeof obj.includeUserPersona === "boolean" ? obj.includeUserPersona : legacyContext.includeUserPersona,
    includeWorldInfoEntries: typeof obj.includeWorldInfoEntries === "boolean" ? obj.includeWorldInfoEntries : legacyContext.includeWorldInfoEntries,
    includeChatMemories: typeof obj.includeChatMemories === "boolean" ? obj.includeChatMemories : DEFAULT_JEV_SETTINGS.includeChatMemories,
    model: legacyProviderSettings ? "" : cleanString(obj.model),
    timeoutMs: integerInRange(obj.timeoutMs, DEFAULT_JEV_SETTINGS.timeoutMs, MIN_JEV_TIMEOUT_MS, MAX_JEV_TIMEOUT_MS),
    maxStateChars: integerInRange(obj.maxStateChars, DEFAULT_JEV_SETTINGS.maxStateChars, MIN_JEV_STATE_CHARS, MAX_JEV_STATE_CHARS),
    historyMessageLimit: integerInRange(obj.historyMessageLimit, DEFAULT_JEV_SETTINGS.historyMessageLimit, 0, MAX_JEV_HISTORY_MESSAGES),
    minConfidence: numberInRange(obj.minConfidence, DEFAULT_JEV_SETTINGS.minConfidence, 0, 1),
    worldStateEnabled: typeof obj.worldStateEnabled === "boolean" ? obj.worldStateEnabled : DEFAULT_JEV_SETTINGS.worldStateEnabled,
    gatePolicy: normalizeGatePolicy(obj.gatePolicy),
  };
}

const JEV_STATUSES: readonly JevTurnDiagnostics["status"][] = ["ok", "degraded", "skipped"];
const JEV_PRIMITIVES: readonly JevPrimitive[] = ["noul", "choice", "score"];
const JEV_PHASES: readonly GatePhase[] = ["gate", "verify"];

function normalizeGateValue(value: unknown): GateValue | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  return null;
}

function normalizeProbabilityMap(value: unknown): Record<string, number> | undefined {
  const obj = asRecord(value);
  const entries = Object.entries(obj)
    .map(([key, raw]): [string, number] | null => {
      const probability = normalizeProbability(raw);
      return probability === undefined ? null : [key, probability];
    })
    .filter((entry): entry is [string, number] => entry !== null);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

export function normalizeJevGateRecord(value: unknown): JevGateRecord | null {
  const obj = asRecord(value);
  const gateId = cleanString(obj.gateId);
  const primitive = cleanString(obj.primitive) as JevPrimitive;
  const phase = cleanString(obj.phase) as GatePhase;
  if (!gateId || !JEV_PRIMITIVES.includes(primitive) || !JEV_PHASES.includes(phase)) return null;
  const fallback = cleanString(obj.fallback) as GateFallback;
  const rawConfidence = normalizeProbability(obj.confidence);
  return {
    gateId,
    label: cleanString(obj.label) || gateId,
    primitive,
    phase,
    value: normalizeGateValue(obj.value),
    probability: normalizeProbability(obj.probability) ?? null,
    confidence: rawConfidence ?? null,
    confidenceDerived: obj.confidenceDerived === true,
    threshold: numberInRange(obj.threshold, 0, 0, 1),
    escalated: obj.escalated === true,
    usedFallback: obj.usedFallback === true,
    fallback: GATE_FALLBACKS.includes(fallback) ? fallback : "none",
    probabilities: normalizeProbabilityMap(obj.probabilities),
    note: cleanNullableString(obj.note) ?? undefined,
  };
}

function normalizeJevPhaseTrace(value: unknown): JevPhaseTrace | null {
  const obj = asRecord(value);
  const stage = cleanString(obj.stage);
  if (stage !== "before_director" && stage !== "verify_draft" && stage !== "verify_revision") return null;
  return {
    stage,
    questionCount: integerInRange(obj.questionCount, 0, 0, Number.MAX_SAFE_INTEGER),
    requestCount: integerInRange(obj.requestCount, 0, 0, 16),
    durationMs: integerInRange(obj.durationMs, 0, 0, Number.MAX_SAFE_INTEGER),
    inputTokens: obj.inputTokens == null ? null : integerInRange(obj.inputTokens, 0, 0, Number.MAX_SAFE_INTEGER),
    outputTokens: obj.outputTokens == null ? null : integerInRange(obj.outputTokens, 0, 0, Number.MAX_SAFE_INTEGER),
    costUsd: typeof obj.costUsd === "number" && Number.isFinite(obj.costUsd) ? obj.costUsd : null,
    resolvedModel: cleanNullableString(obj.resolvedModel),
    stateChars: integerInRange(obj.stateChars, 0, 0, Number.MAX_SAFE_INTEGER),
    stateCompacted: obj.stateCompacted === true,
    error: cleanNullableString(obj.error),
    gates: (Array.isArray(obj.gates) ? obj.gates : [])
      .map(normalizeJevGateRecord).filter((gate): gate is JevGateRecord => gate !== null),
    requestJson: typeof obj.requestJson === "string" ? obj.requestJson : null,
    responseJson: typeof obj.responseJson === "string" ? obj.responseJson : null,
  };
}

function normalizeJevRevisionTrace(value: unknown): JevRevisionTrace | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = asRecord(value);
  const status = cleanString(obj.status);
  if (status !== "revised" && status !== "failed") return null;
  return {
    action: cleanString(obj.action),
    reason: cleanString(obj.reason),
    status,
    durationMs: integerInRange(obj.durationMs, 0, 0, Number.MAX_SAFE_INTEGER),
    error: cleanNullableString(obj.error),
    initialDirectivePreview: cleanString(obj.initialDirectivePreview),
    revisedDirectivePreview: cleanNullableString(obj.revisedDirectivePreview),
    unresolved: obj.unresolved === true,
    promptJson: typeof obj.promptJson === "string" ? obj.promptJson : null,
    revisedDirective: typeof obj.revisedDirective === "string" ? obj.revisedDirective : null,
    responseJson: typeof obj.responseJson === "string" ? obj.responseJson : null,
  };
}

function normalizeTurnTrace(value: unknown): TurnTrace | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = asRecord(value);
  return {
    chatId: cleanNullableString(obj.chatId),
    generationId: cleanNullableString(obj.generationId),
    dryRun: obj.dryRun === true,
    generationOutcome: ["preview", "pending", "completed", "failed", "stopped", "superseded", "unknown"].includes(cleanString(obj.generationOutcome))
      ? cleanString(obj.generationOutcome) as TurnTrace["generationOutcome"] : "unknown",
    generationError: cleanNullableString(obj.generationError),
    messageId: cleanNullableString(obj.messageId),
    finalReply: typeof obj.finalReply === "string" ? obj.finalReply : null,
    directiveDisposition: ["injected", "withheld"].includes(cleanString(obj.directiveDisposition))
      ? cleanString(obj.directiveDisposition) as TurnTrace["directiveDisposition"] : null,
    verificationVerdict: ["clean", "inconclusive", "violation", "unverified"].includes(cleanString(obj.verificationVerdict))
      ? cleanString(obj.verificationVerdict) as TurnTrace["verificationVerdict"] : null,
    verificationReason: cleanNullableString(obj.verificationReason),
    worldStateOutcome: ["not_used", "pending", "saved", "discarded", "save_failed"].includes(cleanString(obj.worldStateOutcome))
      ? cleanString(obj.worldStateOutcome) as TurnTrace["worldStateOutcome"] : "not_used",
    worldStateBeforeJson: typeof obj.worldStateBeforeJson === "string" ? obj.worldStateBeforeJson : null,
    worldStateAfterJson: typeof obj.worldStateAfterJson === "string" ? obj.worldStateAfterJson : null,
    settingsJson: typeof obj.settingsJson === "string" ? obj.settingsJson : null,
    incomingMessagesJson: typeof obj.incomingMessagesJson === "string" ? obj.incomingMessagesJson : null,
    directorMessagesJson: typeof obj.directorMessagesJson === "string" ? obj.directorMessagesJson : null,
    initialDirective: typeof obj.initialDirective === "string" ? obj.initialDirective : null,
    finalDirective: typeof obj.finalDirective === "string" ? obj.finalDirective : null,
    initialResponseJson: typeof obj.initialResponseJson === "string" ? obj.initialResponseJson : null,
  };
}

export function normalizeJevTurnDiagnostics(value: unknown): JevTurnDiagnostics | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = asRecord(value);
  const provider = cleanString(obj.provider);
  const status = cleanString(obj.status) as JevTurnDiagnostics["status"];
  // Non-numeric or negative counts are treated as absent rather than as zero.
  const nullableInt = (raw: unknown): number | null => {
    if (raw == null) return null;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.min(Number.MAX_SAFE_INTEGER, Math.round(n));
  };
  const gates = (Array.isArray(obj.gates) ? obj.gates : [])
    .map(normalizeJevGateRecord)
    .filter((gate): gate is JevGateRecord => gate !== null);
  return {
    used: obj.used === true,
    enabled: obj.enabled === true,
    provider: provider || null,
    model: cleanNullableString(obj.model),
    resolvedModel: cleanNullableString(obj.resolvedModel),
    status: JEV_STATUSES.includes(status) ? status : "skipped",
    error: cleanNullableString(obj.error),
    requestCount: integerInRange(obj.requestCount, gates.length > 0 ? 1 : 0, 0, 16),
    inputTokens: nullableInt(obj.inputTokens),
    outputTokens: nullableInt(obj.outputTokens),
    costUsd: typeof obj.costUsd === "number" && Number.isFinite(obj.costUsd) ? obj.costUsd : null,
    gatePhaseMs: nullableInt(obj.gatePhaseMs),
    verifyPhaseMs: nullableInt(obj.verifyPhaseMs),
    gateCount: integerInRange(obj.gateCount, gates.length, 0, Number.MAX_SAFE_INTEGER),
    fallbackCount: integerInRange(obj.fallbackCount, gates.filter((gate) => gate.usedFallback).length, 0, Number.MAX_SAFE_INTEGER),
    escalatedCount: integerInRange(obj.escalatedCount, gates.filter((gate) => gate.escalated).length, 0, Number.MAX_SAFE_INTEGER),
    stateChars: integerInRange(obj.stateChars, 0, 0, Number.MAX_SAFE_INTEGER),
    stateCompacted: obj.stateCompacted === true,
    gates,
    phases: (Array.isArray(obj.phases) ? obj.phases : [])
      .map(normalizeJevPhaseTrace).filter((phase): phase is JevPhaseTrace => phase !== null),
    revision: normalizeJevRevisionTrace(obj.revision),
  };
}

export function makeJevDiagnostics(patch: Partial<JevTurnDiagnostics> = {}): JevTurnDiagnostics {
  return {
    used: false,
    enabled: false,
    provider: null,
    model: null,
    resolvedModel: null,
    status: "skipped",
    error: null,
    requestCount: 0,
    inputTokens: null,
    outputTokens: null,
    costUsd: null,
    gatePhaseMs: null,
    verifyPhaseMs: null,
    gateCount: 0,
    fallbackCount: 0,
    escalatedCount: 0,
    stateChars: 0,
    stateCompacted: false,
    gates: [],
    phases: [],
    revision: null,
    ...patch,
  };
}

export function summarizeJevDiagnostics(diagnostics: JevTurnDiagnostics | null | undefined): string | null {
  if (!diagnostics || !diagnostics.used) return null;
  const parts = [
    `${diagnostics.gateCount} gate${diagnostics.gateCount === 1 ? "" : "s"}`,
    diagnostics.requestCount ? `${diagnostics.requestCount} Jev request${diagnostics.requestCount === 1 ? "" : "s"}` : null,
    diagnostics.fallbackCount ? `${diagnostics.fallbackCount} fallback${diagnostics.fallbackCount === 1 ? "" : "s"}` : null,
    diagnostics.escalatedCount ? `${diagnostics.escalatedCount} escalated` : null,
    diagnostics.status === "degraded" ? "degraded" : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function normalizeSettings(value: unknown): LumiWorldSettings {
  const obj = asRecord(value);
  const includeWorldInfoEntries = typeof obj.includeWorldInfoEntries === "boolean" ? obj.includeWorldInfoEntries : DEFAULT_SETTINGS.includeWorldInfoEntries;
  const includeChatMemories = typeof obj.includeChatMemories === "boolean" ? obj.includeChatMemories : DEFAULT_SETTINGS.includeChatMemories;
  const includeUserPersona = typeof obj.includeUserPersona === "boolean" ? obj.includeUserPersona : DEFAULT_SETTINGS.includeUserPersona;
  const includeCharacter = typeof obj.includeCharacter === "boolean" ? obj.includeCharacter : DEFAULT_SETTINGS.includeCharacter;
  const storedSystemTemplate = cleanString(obj.systemTemplate, DEFAULT_SYSTEM_TEMPLATE);
  const storedUserTemplate = cleanString(obj.userTemplate, DEFAULT_USER_TEMPLATE);
  const legacySystemTemplate =
    !storedSystemTemplate ||
    storedSystemTemplate === LEGACY_DEFAULT_SYSTEM_TEMPLATE ||
    storedSystemTemplate === PREVIOUS_DEFAULT_SYSTEM_TEMPLATE ||
    storedSystemTemplate === PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE ||
    storedSystemTemplate === PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE ||
    storedSystemTemplate === PRE_THREAD_LABEL_DEFAULT_SYSTEM_TEMPLATE
      ? DEFAULT_SYSTEM_TEMPLATE
      : storedSystemTemplate;
  const legacyUserTemplate =
    !storedUserTemplate ||
    storedUserTemplate === LEGACY_DEFAULT_USER_TEMPLATE ||
    storedUserTemplate === PREVIOUS_DEFAULT_USER_TEMPLATE ||
    storedUserTemplate === PRE_CONTEXT_DEFAULT_USER_TEMPLATE
      ? DEFAULT_USER_TEMPLATE
      : storedUserTemplate;

  const promptPresets: PromptPreset[] = [];
  const seenPresetIds = new Set<string>();
  if (Array.isArray(obj.promptPresets)) {
    for (const value of obj.promptPresets) {
      if (promptPresets.length >= 20) break;
      const preset = asRecord(value);
      const id = cleanString(preset.id);
      const name = cleanString(preset.name);
      const system = cleanString(preset.systemTemplate) || DEFAULT_SYSTEM_TEMPLATE;
      const user = cleanString(preset.userTemplate) || DEFAULT_USER_TEMPLATE;
      if (!id || id === BUILTIN_PROMPT_PRESET_ID || id.length > 80 || seenPresetIds.has(id)
        || !name || name.length > 80) continue;
      promptPresets.push({ id, name, systemTemplate: system, userTemplate: user });
      seenPresetIds.add(id);
    }
  }
  const requestedPresetId = cleanString(obj.activePromptPresetId);
  let activePromptPresetId = seenPresetIds.has(requestedPresetId)
    ? requestedPresetId : BUILTIN_PROMPT_PRESET_ID;
  // Older settings had one editable pair. Preserve that work as the first
  // named preset instead of discarding it when the built-in pair is selected.
  if (!requestedPresetId && !Array.isArray(obj.promptPresets)
    && (legacySystemTemplate !== DEFAULT_SYSTEM_TEMPLATE || legacyUserTemplate !== DEFAULT_USER_TEMPLATE)) {
    promptPresets.push({ id: "imported", name: "Previous custom prompt",
      systemTemplate: legacySystemTemplate, userTemplate: legacyUserTemplate });
    activePromptPresetId = "imported";
  }
  const selectedPreset = promptPresets.find((preset) => preset.id === activePromptPresetId);
  const systemTemplate = selectedPreset?.systemTemplate ?? DEFAULT_SYSTEM_TEMPLATE;
  const userTemplate = selectedPreset?.userTemplate ?? DEFAULT_USER_TEMPLATE;

  const jev = normalizeJevSettings(obj.jev, obj.jev && typeof obj.jev === "object"
    ? { includeWorldInfoEntries, includeUserPersona, includeCharacter }
    : DEFAULT_SETTINGS);
  const worldStateEnabled = typeof obj.worldStateEnabled === "boolean"
    ? obj.worldStateEnabled
    : jev.worldStateEnabled;
  jev.worldStateEnabled = worldStateEnabled;
  const rawInjectionPosition = cleanString(obj.injectionPosition) as InjectionPosition;
  const injectionPosition: InjectionPosition = INJECTION_POSITIONS.includes(rawInjectionPosition)
    ? rawInjectionPosition
    : DEFAULT_SETTINGS.injectionPosition;
  const rawInjectionRole = cleanString(obj.injectionRole) as InjectionRole;
  const injectionRole: InjectionRole = INJECTION_ROLES.includes(rawInjectionRole)
    ? rawInjectionRole
    : DEFAULT_SETTINGS.injectionRole;

  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_SETTINGS.enabled,
    connectionId: cleanNullableString(obj.connectionId),
    modelOverride: cleanString(obj.modelOverride),
    strongConnectionId: cleanNullableString(obj.strongConnectionId),
    strongModelOverride: cleanString(obj.strongModelOverride),
    temperature: numberInRange(obj.temperature, DEFAULT_SETTINGS.temperature, 0, 2),
    timeoutMs: integerInRange(obj.timeoutMs, DEFAULT_SETTINGS.timeoutMs, 1000, MAX_DIRECTOR_TIMEOUT_MS),
    maxInputChars: integerInRange(obj.maxInputChars, DEFAULT_SETTINGS.maxInputChars, 4000, 500000),
    historyMessageLimit: integerInRange(obj.historyMessageLimit, DEFAULT_SETTINGS.historyMessageLimit, 0, MAX_CHAT_HISTORY_MESSAGES),
    includeWorldInfoEntries,
    includeChatMemories,
    includeUserPersona,
    includeCharacter,
    generationTypes: normalizeGenerationTypes(obj.generationTypes),
    additionalNotes: cleanString(obj.additionalNotes),
    systemTemplate,
    userTemplate,
    activePromptPresetId,
    promptPresets,
    runLogLimit: integerInRange(obj.runLogLimit, DEFAULT_SETTINGS.runLogLimit, 0, 50),
    injectionPosition,
    injectionDepth: integerInRange(obj.injectionDepth, DEFAULT_SETTINGS.injectionDepth, 0, 12),
    injectionRole,
    cadenceEveryNTurns: integerInRange(obj.cadenceEveryNTurns, DEFAULT_SETTINGS.cadenceEveryNTurns, 1, 10),
    showLivePhasePill: typeof obj.showLivePhasePill === "boolean" ? obj.showLivePhasePill : DEFAULT_SETTINGS.showLivePhasePill,
    worldStateEnabled,
    injectWorldStateToDirector: typeof obj.injectWorldStateToDirector === "boolean"
      ? obj.injectWorldStateToDirector
      : DEFAULT_SETTINGS.injectWorldStateToDirector,
    spatialTrackingEnabled: typeof obj.spatialTrackingEnabled === "boolean"
      ? obj.spatialTrackingEnabled
      : DEFAULT_SETTINGS.spatialTrackingEnabled,
    injectSpatialInDirectorBlock: typeof obj.injectSpatialInDirectorBlock === "boolean"
      ? obj.injectSpatialInDirectorBlock
      : DEFAULT_SETTINGS.injectSpatialInDirectorBlock,
    backgroundSpatialSync: typeof obj.backgroundSpatialSync === "boolean"
      ? obj.backgroundSpatialSync
      : DEFAULT_SETTINGS.backgroundSpatialSync,
    jev,
  };
}

export function chatNotesPath(chatId: string): string {
  const safe = chatId.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "unscoped";
  return `chats/${safe}/notes.json`;
}

export function normalizeChatNotes(value: unknown): ChatNotesState {
  const obj = asRecord(value);
  return {
    chatNotes: cleanString(obj.chatNotes),
    oneShotNote: cleanString(obj.oneShotNote),
    forceNextTurn: obj.forceNextTurn === true,
    turnsSinceDirector: integerInRange(obj.turnsSinceDirector, 0, 0, 1000),
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : 0,
  };
}

export function normalizeRunLog(value: unknown, limit = DEFAULT_RUN_LOG_LIMIT): RunLogEntry[] {
  if (!Array.isArray(value)) return [];
  const normalized = value
    .map((item): RunLogEntry | null => {
      const obj = asRecord(item);
      const id = cleanString(obj.id);
      const timestamp = numberInRange(obj.timestamp, 0, 0, Number.MAX_SAFE_INTEGER);
      const status = cleanString(obj.status) as RunLogStatus;
      if (!id || !timestamp || !["success", "error", "timeout", "skipped", "test_success", "test_error"].includes(status)) return null;
      const channel = cleanString(obj.channel);
      return {
        id,
        timestamp,
        status,
        channel: channel === "director" || channel === "world_agent" ? channel : null,
        action: cleanNullableString(obj.action),
        generationType: cleanNullableString(obj.generationType),
        durationMs: obj.durationMs == null ? null : numberInRange(obj.durationMs, 0, 0, Number.MAX_SAFE_INTEGER),
        directorDurationMs: obj.directorDurationMs == null ? null : numberInRange(obj.directorDurationMs, 0, 0, Number.MAX_SAFE_INTEGER),
        connectionId: cleanNullableString(obj.connectionId),
        connectionName: cleanNullableString(obj.connectionName),
        model: cleanNullableString(obj.model),
        directivePreview: cleanNullableString(obj.directivePreview),
        error: cleanNullableString(obj.error),
        worldInfoActivatedCount: obj.worldInfoActivatedCount == null ? null : integerInRange(obj.worldInfoActivatedCount, 0, 0, Number.MAX_SAFE_INTEGER),
        worldInfoFetchedCount: obj.worldInfoFetchedCount == null ? null : integerInRange(obj.worldInfoFetchedCount, 0, 0, Number.MAX_SAFE_INTEGER),
        worldInfoFallbackTaggedCount: obj.worldInfoFallbackTaggedCount == null ? null : integerInRange(obj.worldInfoFallbackTaggedCount, 0, 0, Number.MAX_SAFE_INTEGER),
        worldInfoFetchError: cleanNullableString(obj.worldInfoFetchError),
        injectionPosition: INJECTION_POSITIONS.includes(cleanString(obj.injectionPosition) as InjectionPosition)
          ? (cleanString(obj.injectionPosition) as InjectionPosition)
          : null,
        injectionIndex: obj.injectionIndex == null ? null : integerInRange(obj.injectionIndex, 0, 0, Number.MAX_SAFE_INTEGER),
        jev: normalizeJevTurnDiagnostics(obj.jev),
        trace: normalizeTurnTrace(obj.trace),
      };
    })
    .filter((item): item is RunLogEntry => !!item)
    .sort((left, right) => right.timestamp - left.timestamp);
  return normalized.slice(0, Math.max(0, limit));
}

export function appendRunLog(existing: RunLogEntry[], entry: RunLogEntry, limit: number): RunLogEntry[] {
  if (limit <= 0) return [];
  return [entry, ...existing].slice(0, limit);
}

export function shouldInterceptGeneration(
  settings: LumiWorldSettings,
  generationType: unknown,
): { intercept: boolean; reason?: string; generationType: string } {
  const type = typeof generationType === "string" && generationType.trim() ? generationType.trim() : "normal";
  if (!settings.enabled) return { intercept: false, reason: "LumiWorld is disabled.", generationType: type };
  if (!settings.generationTypes.includes(type as LumiWorldGenerationType)) {
    return { intercept: false, reason: `Generation type "${type}" is not enabled for LumiWorld.`, generationType: type };
  }
  return { intercept: true, generationType: type };
}

export function resolveControllerTarget(settings: LumiWorldSettings, connection: ConnectionLike | null | undefined): ControllerTargetResult {
  if (!settings.connectionId) {
    return { ok: false, reason: "Choose a LumiWorld controller connection first." };
  }
  if (!connection) {
    return { ok: false, reason: "The selected LumiWorld controller connection could not be found." };
  }
  const model = settings.modelOverride.trim() || connection.model.trim();
  if (!model) {
    return { ok: false, reason: "The selected LumiWorld controller connection has no model configured." };
  }
  return {
    ok: true,
    connectionId: connection.id,
    connectionName: connection.name,
    provider: connection.provider,
    model,
  };
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function serializeMessageContent(content: LlmMessageLike["content"]): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      switch (part.type) {
        case "text":
          return part.text;
        case "image":
          return `[image:${part.mime_type || "unknown"}]`;
        case "audio":
          return `[audio:${part.mime_type || "unknown"}]`;
        case "video":
          return `[video:${part.mime_type || "unknown"}]`;
        case "tool_use":
          return `[tool_use:${part.name || "tool"} ${safeJson(part.input || {})}]`;
        case "tool_result":
          return `[tool_result:${part.tool_use_id || "tool"}${part.is_error ? " error" : ""}] ${part.content || ""}`;
        default:
          return "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

export function isChatHistoryMessage(message: LlmMessageLike): boolean {
  return message.__isChatHistory === true ||
    typeof message.sourceMessageId === "string" ||
    typeof message.sourceIndexInChat === "number";
}

export function isWorldInfoEntryMessage(message: LlmMessageLike): boolean {
  return message.__isWorldInfoEntry === true;
}

function cleanStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => cleanString(item))
    .filter(Boolean);
}

function normalizeRole(value: unknown): MessageRole {
  return value === "user" || value === "assistant" || value === "system" ? value : "system";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function identityValue(value: string | null | undefined, fallback: string): string {
  const cleaned = typeof value === "string" ? value.trim() : "";
  return cleaned || fallback;
}

export function normalizeIdentityMacros(identity?: IdentityMacroValues | null): NormalizedIdentityMacroValues {
  return {
    userName: identityValue(identity?.userName, "User"),
    characterName: identityValue(identity?.characterName, "Character"),
  };
}

export function resolveIdentityMacros(text: string, identity?: IdentityMacroValues | null): string {
  if (!text) return text;
  const normalized = normalizeIdentityMacros(identity);
  const replacements: Record<string, string> = {
    user: normalized.userName,
    char: normalized.characterName,
  };
  return text.replace(/\{\{\s*(user|char)\s*\}\}/gi, (_match, key: string) => replacements[key.toLowerCase()] ?? _match);
}

export function normalizeActivatedWorldInfoEntries(value: unknown): ActivatedWorldInfoLike[] {
  const raw = Array.isArray(value) ? value : asRecord(value).activatedWorldInfo;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const normalized: ActivatedWorldInfoLike[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    const id = cleanString(obj.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    normalized.push({
      id,
      comment: cleanString(obj.comment),
      keys: cleanStringArray(obj.keys),
      source: cleanString(obj.source),
      score: typeof obj.score === "number" && Number.isFinite(obj.score) ? obj.score : undefined,
      bookId: cleanString(obj.bookId),
      bookSource: cleanString(obj.bookSource),
    });
  }
  return normalized;
}

export function extractActivatedWorldInfoEntries(context: unknown): ActivatedWorldInfoLike[] {
  return normalizeActivatedWorldInfoEntries(asRecord(context).activatedWorldInfo);
}

export function makeControllerContextMessage(label: string, content: string, role: MessageRole = "system"): LlmMessageLike | null {
  const text = content.trim();
  if (!label.trim() || !text) return null;
  return {
    role,
    content: text,
    [CONTROLLER_CONTEXT_LABEL_KEY]: label.trim(),
  };
}

function makeWorldInfoLabel(entry: WorldInfoEntryLike, activated: ActivatedWorldInfoLike | undefined, index: number): string {
  const comment = cleanString(entry.comment) || cleanString(activated?.comment);
  return comment ? `World Info: ${comment}` : `World Info Entry ${index + 1}`;
}

function messageContentKey(message: LlmMessageLike): string {
  return serializeMessageContent(message.content).trim();
}

function fallbackWorldInfoMessages(
  messages: LlmMessageLike[],
  seenContent = new Set<string>(),
  identity?: IdentityMacroValues | null,
): LlmMessageLike[] {
  const selected: LlmMessageLike[] = [];
  for (const message of messages.filter(isWorldInfoEntryMessage)) {
    const content = typeof message.content === "string" ? resolveIdentityMacros(message.content, identity) : message.content;
    const contentKey = typeof content === "string" ? content.trim() : messageContentKey({ ...message, content });
    if (!contentKey || seenContent.has(contentKey)) continue;
    seenContent.add(contentKey);
    selected.push({
      role: normalizeRole(message.role),
      content,
      name: message.name,
      [CONTROLLER_CONTEXT_LABEL_KEY]: `World Info Entry ${selected.length + 1}`,
    });
  }
  return selected;
}

export async function resolveWorldInfoContextMessages(options: {
  messages: LlmMessageLike[];
  settings: Pick<LumiWorldSettings, "includeWorldInfoEntries">;
  context?: unknown;
  canFetchWorldBooks: boolean;
  fetchActivated?: () => Promise<unknown>;
  fetchEntry?: (entryId: string) => Promise<WorldInfoEntryLike | null | undefined>;
  identity?: IdentityMacroValues | null;
}): Promise<WorldInfoContextResult> {
  const diagnostics: WorldInfoContextDiagnostics = {
    activatedEntryCount: 0,
    fetchedEntryCount: 0,
    fallbackTaggedEntryCount: 0,
    fetchError: null,
  };

  if (!options.settings.includeWorldInfoEntries) {
    return { messages: [], diagnostics };
  }

  let activated = extractActivatedWorldInfoEntries(options.context);
  const fetchErrors: string[] = [];

  if (options.canFetchWorldBooks && activated.length === 0 && options.fetchActivated) {
    try {
      activated = normalizeActivatedWorldInfoEntries(await options.fetchActivated());
    } catch (error) {
      fetchErrors.push(errorMessage(error));
    }
  }

  diagnostics.activatedEntryCount = activated.length;

  const fetchedMessages: LlmMessageLike[] = [];
  const seenContent = new Set<string>();
  if (options.canFetchWorldBooks && options.fetchEntry && activated.length > 0) {
    const settled = await Promise.all(
      activated.map(async (entrySummary) => {
        try {
          const entry = await options.fetchEntry!(entrySummary.id);
          return { entrySummary, entry, error: null as string | null };
        } catch (error) {
          return { entrySummary, entry: null, error: errorMessage(error) };
        }
      }),
    );
    for (const { entrySummary, entry, error } of settled) {
      if (error) {
        fetchErrors.push(error);
        continue;
      }
      const content = typeof entry?.content === "string" ? resolveIdentityMacros(entry.content, options.identity).trim() : "";
      if (!entry || !content || seenContent.has(content)) continue;
      seenContent.add(content);
      const message = makeControllerContextMessage(
        makeWorldInfoLabel(entry, entrySummary, fetchedMessages.length),
        content,
        normalizeRole(entry.role),
      );
      if (message) fetchedMessages.push(message);
    }
  }

  diagnostics.fetchedEntryCount = fetchedMessages.length;
  if (fetchErrors.length > 0) {
    diagnostics.fetchError = [...new Set(fetchErrors)].join("; ");
  }

  if (fetchedMessages.length > 0) {
    return { messages: fetchedMessages, diagnostics };
  }

  const fallback = fallbackWorldInfoMessages(options.messages, seenContent, options.identity);
  diagnostics.fallbackTaggedEntryCount = fallback.length;
  return { messages: fallback, diagnostics };
}

export function selectChatHistoryMessagesForController(messages: LlmMessageLike[], limit: number): LlmMessageLike[] {
  const cappedLimit = Math.max(0, Math.floor(Number.isFinite(limit) ? limit : DEFAULT_SETTINGS.historyMessageLimit));
  if (cappedLimit <= 0) return [];
  return messages.filter(isChatHistoryMessage).slice(-cappedLimit);
}

export function latestPlayerChatMessage(messages: LlmMessageLike[]): LlmMessageLike | null {
  return messages.filter((message) => message.role === "user" && isChatHistoryMessage(message)).at(-1) ?? null;
}

/** Preserve the latest saved player action even when the normal chat-history window trims it. */
export function currentUserContextMessages(messages: LlmMessageLike[], maxChars: number): LlmMessageLike[] {
  const latest = latestPlayerChatMessage(messages);
  const actionCap = Math.max(500, Math.min(40000, Math.floor(maxChars * 0.35)));
  const lastAction = latest ? serializeMessageContent(latest.content).trim() : "";
  const out: LlmMessageLike[] = [];
  if (lastAction) {
    const marker = "\n[... middle of long player message omitted ...]\n";
    const action = lastAction.length <= actionCap ? lastAction
      : `${lastAction.slice(0, Math.floor((actionCap - marker.length) * 0.6))}${marker}${lastAction.slice(-Math.floor((actionCap - marker.length) * 0.4))}`;
    out.push({ role: "user", content: `Latest completed player chat action (preserve its actor, target, and events exactly):\n${action}` });
  }
  return out;
}

export function selectControllerMessagesForController(
  messages: LlmMessageLike[],
  settings: LumiWorldSettings,
  contextMessages: LlmMessageLike[] = [],
): LlmMessageLike[] {
  const selected = [...contextMessages];
  selected.push(...selectChatHistoryMessagesForController(messages, settings.historyMessageLimit));
  return selected;
}

function formatMessageBlock(message: LlmMessageLike, index: number): string {
  const name = message.name ? ` name=${message.name}` : "";
  const content = serializeMessageContent(message.content).trim() || "[empty]";
  const label = typeof message[CONTROLLER_CONTEXT_LABEL_KEY] === "string" && message[CONTROLLER_CONTEXT_LABEL_KEY].trim()
    ? message[CONTROLLER_CONTEXT_LABEL_KEY].trim()
    : `Chat Message ${index + 1}`;
  return `### ${label} (${message.role}${name})\n${content}`;
}

function takeStart(value: string, budget: number): string {
  if (budget <= 0) return "";
  if (value.length <= budget) return value;
  const notice = "\n[... front context truncated ...]";
  return `${value.slice(0, Math.max(0, budget - notice.length)).trimEnd()}${notice}`;
}

function takeEnd(value: string, budget: number): string {
  if (budget <= 0) return "";
  if (value.length <= budget) return value;
  const notice = "[... older prompt content omitted ...]\n";
  return `${notice}${value.slice(Math.max(0, value.length - budget + notice.length)).trimStart()}`;
}

export function formatPromptForController(messages: LlmMessageLike[], maxChars: number): PromptSnapshot {
  const blocks = messages.map(formatMessageBlock);
  const fullPrompt = blocks.join("\n\n");
  const limit = Math.max(1000, Math.floor(maxChars));
  if (fullPrompt.length <= limit) {
    return {
      prompt: fullPrompt,
      truncated: false,
      originalChars: fullPrompt.length,
      includedChars: fullPrompt.length,
      messageCount: messages.length,
    };
  }

  let leadingSystemCount = 0;
  while (leadingSystemCount < messages.length && messages[leadingSystemCount]?.role === "system") {
    leadingSystemCount += 1;
  }

  const omission = "\n\n[... middle of controller context omitted to fit LumiWorld context cap ...]\n\n";
  const frontRaw = blocks.slice(0, leadingSystemCount).join("\n\n");
  const tailRaw = blocks.slice(leadingSystemCount).join("\n\n") || fullPrompt;
  const frontBudget = frontRaw ? Math.min(Math.floor(limit * 0.35), frontRaw.length) : 0;
  const tailBudget = Math.max(0, limit - frontBudget - omission.length);
  const front = takeStart(frontRaw, frontBudget);
  const tail = takeEnd(tailRaw, tailBudget);
  const prompt = `${front}${front ? omission : ""}${tail}`.slice(0, limit);

  return {
    prompt,
    truncated: true,
    originalChars: fullPrompt.length,
    includedChars: prompt.length,
    messageCount: messages.length,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function renderTemplate(template: string, vars: ControllerTemplateContext | Record<string, string>): string {
  let rendered = template;
  for (const [key, value] of Object.entries(vars)) {
    rendered = rendered.replace(new RegExp(`{{\\s*${escapeRegex(key)}\\s*}}`, "g"), value);
  }
  return rendered;
}

export function buildControllerMessages(
  settings: LumiWorldSettings,
  snapshot: PromptSnapshot,
  context: Omit<ControllerTemplateContext, "prompt" | "maxDirectiveChars" | "timestamp" | "additionalNotes" | "user" | "char"> &
    Partial<Pick<ControllerTemplateContext, "timestamp" | "user" | "char">> & {
      chatNotes?: string | null;
      oneShotNote?: string | null;
      rejectedSwipe?: string | null;
      regenFeedback?: string | null;
      worldStateEnabled?: boolean;
      spatialTrackingEnabled?: boolean;
      worldLocationMissing?: boolean;
    },
): LlmMessageLike[] {
  const identity = normalizeIdentityMacros({
    userName: context.user,
    characterName: context.char,
  });
  const globalNotes = resolveIdentityMacros(settings.additionalNotes, identity).trim();
  const chatNotes = resolveIdentityMacros(context.chatNotes ?? "", identity).trim();
  const oneShotNote = resolveIdentityMacros(context.oneShotNote ?? "", identity).trim();
  const includeStatePatchSchema = context.worldStateEnabled ?? settings.worldStateEnabled;
  const includeSpatialSchema = includeStatePatchSchema && (context.spatialTrackingEnabled ?? settings.spatialTrackingEnabled);
  const vars: ControllerTemplateContext = {
    prompt: snapshot.prompt,
    generationType: context.generationType,
    chatId: context.chatId,
    connectionId: context.connectionId,
    timestamp: context.timestamp || new Date().toISOString(),
    maxDirectiveChars: "no fixed limit",
    // Notes are sent as their own controller-only message; keep the legacy token empty to avoid duplication.
    additionalNotes: "",
    user: identity.userName,
    char: identity.characterName,
  };
  const systemParts = [
    renderTemplate(settings.systemTemplate, vars),
    "Current-scene authority: Only marked chat history establishes what has happened, where the scene is, and who is present. Character, persona, and World Info context are background reference, not a record of current events. Derived scene state is advisory and must yield to the chat if stale. The latest completed player chat action already happened exactly as written: preserve its actor, target, objects, and outcome. Start after that action; never rewind it, redirect it to another target, or give its objects to another character without a new on-scene event. If other context conflicts with chat, follow the chat.",
  ];
  if (includeStatePatchSchema) {
    const locationCue = context.worldLocationMissing
      ? ' Current Scene State has no location set yet — populate "location" in state_patch with the current setting established in chat history.'
      : "";
    systemParts.push(
      `Optional scene-state ledger update: when returning JSON, you may also include an optional "state_patch" object with any fields that changed or are not yet recorded in Scene State: {"location":"current place or new location","danger_delta":-1|0|1,"tension_delta":-2..2,"characters_add":["NPC"],"characters_remove":["NPC"],"hook_add":"optional short open hook","hook_resolve":"optional resolved hook","pressure_add":"optional offscreen pressure","pressure_resolve":"optional resolved pressure","relationship_delta":{"character":"NPC","delta":-2..2},"clock_advance_minutes":0}. Always include "location" if no location is recorded yet or when the scene moves to a new place; omit other unchanged fields.${locationCue}`,
    );
  }
  if (includeSpatialSchema) {
    systemParts.push(
      `Optional physical-space reconciliation: when returning JSON, you may also include a top-level "spatial_patch" object (or "state_patch.space") reconciling any room layout, character positions, postures, facing/proximity, or held items established in the latest assistant reply and latest player action (including ${identity.userName}): {"layout_notes":"room geometry/exits/barriers","zones_add":["desk","doorway"],"zones_replace":["optional new room zones when moving rooms"],"actors_upsert":[{"name":"Character","zone":"desk","posture":"sitting on edge","orientation":"facing ${identity.userName} across room","holding":"lantern"}],"actors_remove":["Departed NPC"],"objects_upsert":[{"name":"brass lantern","zone":"desk","state":"lit"}],"objects_remove":["removed prop"]}. Only include fields that changed or were newly established; never teleport a character who did not move. Make sure every JSON brace and bracket is closed.`,
    );
  }
  const renderedSystem = systemParts.join("\n\n");
  const renderedUser = renderTemplate(settings.userTemplate, vars);
  const messages: LlmMessageLike[] = [{ role: "system", content: renderedSystem }];
  const noteSections: string[] = [];
  if (globalNotes) noteSections.push(`Global notes:\n${globalNotes}`);
  if (chatNotes) noteSections.push(`Chat notes:\n${chatNotes}`);
  if (oneShotNote) noteSections.push(`One-shot next-turn guidance (highest priority for this reply):\n${oneShotNote}`);
  if (noteSections.length) {
    messages.push({
      role: "system",
      content: [
        "Additional LumiWorld controller notes:",
        noteSections.length === 1 && globalNotes && !chatNotes && !oneShotNote ? globalNotes : noteSections.join("\n\n"),
      ].join("\n"),
    });
  }
  const rejectedSwipe = typeof context.rejectedSwipe === "string" ? context.rejectedSwipe.trim() : "";
  const regenFeedback = typeof context.regenFeedback === "string" ? context.regenFeedback.trim() : "";
  if (rejectedSwipe || regenFeedback) {
    const revisionParts = ["Regeneration / swipe steering:"];
    if (regenFeedback) revisionParts.push(`User regeneration feedback (follow closely):\n${regenFeedback.slice(0, 1500)}`);
    if (rejectedSwipe) revisionParts.push(`Previous rejected reply (steer toward a meaningfully different beat instead of repeating it):\n${rejectedSwipe.slice(0, 2000)}`);
    messages.push({ role: "system", content: revisionParts.join("\n\n") });
  }
  messages.push({ role: "user", content: renderedUser });
  return messages;
}

function stripCodeFence(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^```(?:json|text)?\s*([\s\S]*?)\s*```$/i);
  if (match) return match[1]!.trim();
  // Also unwrap an opening fence whose closing ``` was truncated by the model.
  const openOnly = trimmed.match(/^```(?:json|text)?\s*([\s\S]*)$/i);
  return (openOnly ? openOnly[1]! : trimmed).trim();
}

function extractFirstCodeFence(value: string): string | null {
  const match = value.match(/```(?:json|text)?\s*([\s\S]*?)\s*```/i);
  return match ? match[1].trim() : null;
}

/**
 * Recovers JSON objects that are valid except for trailing commas or missing
 * closing brackets/braces (a common LLM error on nested `state_patch` payloads).
 */
function tryRepairJsonObject(text: string): unknown | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  const slice = text.slice(start).trim();
  if (!slice.startsWith("{")) return null;

  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  let lastBalancedEnd = -1;

  for (let i = 0; i < slice.length; i += 1) {
    const ch = slice[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      stack.push("}");
    } else if (ch === "[") {
      stack.push("]");
    } else if (ch === "}" || ch === "]") {
      if (stack.length && stack[stack.length - 1] === ch) {
        stack.pop();
        if (stack.length === 0) {
          lastBalancedEnd = i + 1;
          break;
        }
      }
    }
  }

  const candidate = lastBalancedEnd > 0
    ? slice.slice(0, lastBalancedEnd)
    : (() => {
      let repaired = slice;
      if (inString) repaired += '"';
      repaired = repaired.replace(/,\s*$/, "");
      while (stack.length) repaired += stack.pop()!;
      return repaired;
    })();

  const cleaned = candidate.replace(/,\s*([}\]])/g, "$1");
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function findJsonObject(value: string): unknown | null {
  const stripped = stripCodeFence(value);
  try {
    return JSON.parse(stripped);
  } catch {
    const match = stripped.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        // Fall through to balanced-delimiter repair.
      }
    }
    return tryRepairJsonObject(stripped);
  }
}

function normalizeDirectiveText(value: string): string | null {
  const normalized = value
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!normalized) return null;
  return normalized;
}

export function parseControllerDirective(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const stripped = stripCodeFence(raw);
  const parsed = findJsonObject(stripped);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    const keys = [
      "director_note",
      "directorNote",
      "directive",
      "world_directive",
      "worldDirective",
      "note",
      "reaction",
      "instruction",
      "summary",
      "content",
    ];
    for (const key of keys) {
      if (typeof obj[key] === "string") return normalizeDirectiveText(obj[key] as string);
    }
    if ("thread_label" in obj) return null;
    const firstString = Object.values(obj).find((value): value is string => typeof value === "string" && value.trim().length > 0);
    if (firstString) return normalizeDirectiveText(firstString);
  }
  return normalizeDirectiveText(stripped);
}

function readStringAtPath(value: unknown, path: Array<string | number>): string | null {
  let current = value;
  for (const key of path) {
    if (current == null || typeof current !== "object") return null;
    if (Array.isArray(current)) {
      if (typeof key !== "number") return null;
      current = current[key];
    } else {
      if (typeof key !== "string") return null;
      current = (current as Record<string, unknown>)[key];
    }
  }
  return typeof current === "string" && current.trim() ? current : null;
}

function readNumberAtPath(value: unknown, path: Array<string | number>): number | null {
  let current = value;
  for (const key of path) {
    if (current == null || typeof current !== "object") return null;
    if (Array.isArray(current)) {
      if (typeof key !== "number") return null;
      current = current[key];
    } else {
      if (typeof key !== "string") return null;
      current = (current as Record<string, unknown>)[key];
    }
  }
  return typeof current === "number" && Number.isFinite(current) ? current : null;
}

function extractTextFromContentParts(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const parts = value
    .map((part) => {
      if (typeof part === "string") return part;
      if (!part || typeof part !== "object") return "";
      const obj = part as Record<string, unknown>;
      const text = obj.text ?? obj.content ?? obj.value;
      if (typeof text === "string") return text;
      if (Array.isArray(obj.content)) return extractTextFromContentParts(obj.content) ?? "";
      return "";
    })
    .filter((part) => part.trim().length > 0);
  return parts.length ? parts.join("\n") : null;
}

export function extractControllerResponseText(response: unknown): string | null {
  if (typeof response === "string") return response.trim() || null;
  if (!response || typeof response !== "object") return null;

  const directPaths: Array<Array<string | number>> = [
    ["content"],
    ["text"],
    ["output_text"],
    ["message", "content"],
    ["message", "text"],
    ["choices", 0, "message", "content"],
    ["choices", 0, "message", "text"],
    ["choices", 0, "text"],
    ["choices", 0, "delta", "content"],
    ["choices", 0, "delta", "text"],
    ["output", 0, "content", 0, "text"],
    ["output", 0, "content", 0, "content"],
  ];
  for (const path of directPaths) {
    const text = readStringAtPath(response, path);
    if (text) return text.trim();
  }

  const contentLike = [
    (response as Record<string, unknown>).content,
    readStringAtPath(response, ["message", "content"]),
    readStringAtPath(response, ["choices", 0, "message", "content"]),
    (response as Record<string, unknown>).output,
  ];
  for (const value of contentLike) {
    const text = extractTextFromContentParts(value);
    if (text) return text.trim();
  }

  return null;
}

export function extractControllerReasoningText(response: unknown): string | null {
  const paths: Array<Array<string | number>> = [
    ["reasoning"],
    ["reasoning_content"],
    ["message", "reasoning"],
    ["message", "reasoning_content"],
    ["choices", 0, "message", "reasoning"],
    ["choices", 0, "message", "reasoning_content"],
  ];
  for (const path of paths) {
    const text = readStringAtPath(response, path);
    if (text) return text.trim();
  }
  return null;
}

export function describeEmptyControllerResponse(response: unknown): string {
  const reasoning = extractControllerReasoningText(response);
  const reasoningTokens = readNumberAtPath(response, ["usage", "completion_tokens_details", "reasoning_tokens"]);
  const finishReason = readStringAtPath(response, ["finish_reason"]) ?? readStringAtPath(response, ["choices", 0, "finish_reason"]);
  const suffix = [
    reasoningTokens != null ? `${Math.round(reasoningTokens)} reasoning tokens` : null,
    finishReason ? `finish_reason=${finishReason}` : null,
  ].filter(Boolean).join(", ");

  if (reasoning) {
    return [
      `LumiWorld controller returned reasoning-only output${suffix ? ` (${suffix})` : ""}.`,
      "No director note was injected because LumiWorld only uses final controller content.",
    ].join(" ");
  }

  return [
    `LumiWorld controller returned no final directive${suffix ? ` (${suffix})` : ""}.`,
    "No director note was injected.",
  ].join(" ");
}

export function parseControllerDirectiveFromResponse(response: unknown): string | null {
  return parseControllerDirective(extractControllerResponseText(response));
}

/** Optional structured thread name; plain-text Director replies do not create threads. */
export function parseControllerThreadLabelFromResponse(response: unknown): string | null {
  const raw = extractControllerResponseText(response);
  if (!raw) return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const label = (parsed as Record<string, unknown>).thread_label;
  return typeof label === "string" ? label : null;
}

function cleanShortPatchText(value: unknown, maxChars = 140): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim().slice(0, maxChars);
  return text || undefined;
}

function cleanPatchStringList(value: unknown, limit = 8): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value
    .map((entry) => cleanShortPatchText(entry, 80))
    .filter((entry): entry is string => Boolean(entry));
  return items.length ? [...new Set(items)].slice(0, limit) : undefined;
}

function cleanPatchInt(value: unknown, min: number, max: number): number | undefined {
  if (value == null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  const rounded = Math.round(n);
  return Math.min(max, Math.max(min, rounded));
}

/** Parses a structured spatial blocking patch from an object candidate. */
export function parseSpatialPatchObject(candidate: unknown): SpatialPatch | null {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  const obj = candidate as Record<string, unknown>;
  const patch: SpatialPatch = {};

  if (obj.layout_notes === null || obj.layoutNotes === null) {
    patch.layoutNotes = null;
  } else {
    const notes = cleanShortPatchText(obj.layout_notes ?? obj.layoutNotes, 280);
    if (notes) patch.layoutNotes = notes;
  }

  const zonesAdd = cleanPatchStringList(obj.zones_add ?? obj.zonesAdd, 10);
  if (zonesAdd) patch.zonesAdd = zonesAdd;
  const zonesRemove = cleanPatchStringList(obj.zones_remove ?? obj.zonesRemove, 10);
  if (zonesRemove) patch.zonesRemove = zonesRemove;
  const zonesReplace = cleanPatchStringList(obj.zones_replace ?? obj.zonesReplace, 10);
  if (zonesReplace) patch.zonesReplace = zonesReplace;

  const rawActors = obj.actors_upsert ?? obj.actorsUpsert ?? obj.actors;
  if (Array.isArray(rawActors)) {
    const actors: SpatialActorPatch[] = [];
    for (const item of rawActors) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const name = cleanShortPatchText(rec.name, 80);
      if (!name) continue;
      const entry: SpatialActorPatch = { name };
      const zone = cleanShortPatchText(rec.zone ?? rec.position ?? rec.location, 80);
      if (zone !== undefined) entry.zone = zone;
      const posture = cleanShortPatchText(rec.posture ?? rec.stance, 140);
      if (posture !== undefined) entry.posture = posture;
      const orientation = cleanShortPatchText(rec.orientation ?? rec.facing ?? rec.proximity, 140);
      if (orientation !== undefined) entry.orientation = orientation;
      const rawHolding = rec.holding ?? rec.contact ?? rec.carrying;
      if (typeof rawHolding === "string") {
        const cleanedHolding = rawHolding.replace(/\s+/g, " ").trim().slice(0, 120);
        entry.holding = /^none$/i.test(cleanedHolding) ? "" : cleanedHolding;
      }
      actors.push(entry);
      if (actors.length >= 16) break;
    }
    if (actors.length) patch.actorsUpsert = actors;
  }

  const actorsRemove = cleanPatchStringList(obj.actors_remove ?? obj.actorsRemove, 10);
  if (actorsRemove) patch.actorsRemove = actorsRemove;

  const rawObjects = obj.objects_upsert ?? obj.objectsUpsert ?? obj.objects;
  if (Array.isArray(rawObjects)) {
    const objects: SpatialObjectPatch[] = [];
    for (const item of rawObjects) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const name = cleanShortPatchText(rec.name, 80);
      if (!name) continue;
      const entry: SpatialObjectPatch = { name };
      const zone = cleanShortPatchText(rec.zone ?? rec.location, 80);
      if (zone !== undefined) entry.zone = zone;
      const state = cleanShortPatchText(rec.state ?? rec.status, 120);
      if (state !== undefined) entry.state = state;
      objects.push(entry);
      if (objects.length >= 12) break;
    }
    if (objects.length) patch.objectsUpsert = objects;
  }

  const objectsRemove = cleanPatchStringList(obj.objects_remove ?? obj.objectsRemove, 10);
  if (objectsRemove) patch.objectsRemove = objectsRemove;

  return Object.keys(patch).length > 0 ? patch : null;
}

/** Parses a `spatial_patch` (top-level or nested in `state_patch.space`) from raw JSON text. */
export function parseSpatialPatch(raw: unknown): SpatialPatch | null {
  if (typeof raw !== "string") return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const root = parsed as Record<string, unknown>;
  const statePatch = root.state_patch ?? root.statePatch;
  const nested = statePatch && typeof statePatch === "object" && !Array.isArray(statePatch)
    ? (statePatch as Record<string, unknown>).space ?? (statePatch as Record<string, unknown>).spatial_patch ?? (statePatch as Record<string, unknown>).spatialPatch
    : undefined;
  return parseSpatialPatchObject(nested ?? root.spatial_patch ?? root.spatialPatch ?? root.space);
}

/** Parses an optional structured `state_patch` object (and spatial patch) from JSON Director output. */
export function parseControllerStatePatch(raw: unknown): DirectorStatePatch | null {
  if (typeof raw !== "string") return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const root = parsed as Record<string, unknown>;
  const candidate = root.state_patch ?? root.statePatch;
  const obj = candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? (candidate as Record<string, unknown>)
    : {};
  const patch: DirectorStatePatch = {};

  const rawSpace = obj.space ?? obj.spatial_patch ?? obj.spatialPatch ?? root.spatial_patch ?? root.spatialPatch ?? root.space;
  const rawSpaceObj = rawSpace && typeof rawSpace === "object" && !Array.isArray(rawSpace)
    ? (rawSpace as Record<string, unknown>)
    : null;

  if (obj.location === null) {
    patch.location = null;
  } else {
    const location = cleanShortPatchText(
      obj.location ?? obj.place ?? obj.setting ?? rawSpaceObj?.location ?? root.location,
      140,
    );
    if (location) patch.location = location;
  }
  const dangerDelta = cleanPatchInt(obj.danger_delta ?? obj.dangerDelta, -2, 2);
  if (dangerDelta !== undefined && dangerDelta !== 0) patch.dangerDelta = dangerDelta;
  const tensionDelta = cleanPatchInt(obj.tension_delta ?? obj.tensionDelta, -2, 2);
  if (tensionDelta !== undefined && tensionDelta !== 0) patch.tensionDelta = tensionDelta;
  const charactersAdd = cleanPatchStringList(obj.characters_add ?? obj.charactersAdd, 8);
  if (charactersAdd) patch.charactersAdd = charactersAdd;
  const charactersRemove = cleanPatchStringList(obj.characters_remove ?? obj.charactersRemove, 8);
  if (charactersRemove) patch.charactersRemove = charactersRemove;
  const hookAdd = cleanShortPatchText(obj.hook_add ?? obj.hookAdd, 140);
  if (hookAdd) patch.hookAdd = hookAdd;
  const hookResolve = cleanShortPatchText(obj.hook_resolve ?? obj.hookResolve, 140);
  if (hookResolve) patch.hookResolve = hookResolve;
  const pressureAdd = cleanShortPatchText(obj.pressure_add ?? obj.pressureAdd, 140);
  if (pressureAdd) patch.pressureAdd = pressureAdd;
  const pressureResolve = cleanShortPatchText(obj.pressure_resolve ?? obj.pressureResolve, 140);
  if (pressureResolve) patch.pressureResolve = pressureResolve;
  const relRaw = obj.relationship_delta ?? obj.relationshipDelta;
  if (relRaw && typeof relRaw === "object" && !Array.isArray(relRaw)) {
    const rel = relRaw as Record<string, unknown>;
    const character = cleanShortPatchText(rel.character, 80);
    const delta = cleanPatchInt(rel.delta ?? rel.stance, -3, 3);
    if (character && delta !== undefined && delta !== 0) {
      patch.relationshipDelta = { character, delta };
    }
  }
  const clockAdvanceMinutes = cleanPatchInt(obj.clock_advance_minutes ?? obj.clockAdvanceMinutes, 0, 10_080);
  if (clockAdvanceMinutes !== undefined && clockAdvanceMinutes > 0) {
    patch.clockAdvanceMinutes = clockAdvanceMinutes;
  }
  const space = parseSpatialPatchObject(obj.space ?? obj.spatial_patch ?? obj.spatialPatch ?? root.spatial_patch ?? root.spatialPatch);
  if (space) patch.space = space;

  return Object.keys(patch).length > 0 ? patch : null;
}

export function parseSpatialPatchFromResponse(response: unknown): SpatialPatch | null {
  return parseSpatialPatch(extractControllerResponseText(response));
}

/** Builds a lightweight extraction prompt for optional background post-reply spatial sync. */
export function buildBackgroundSpatialSyncMessages(options: {
  previousSpatialSummary: string | null;
  location: string | null;
  latestPlayerAction: string | null;
  assistantReply: string;
  userName: string;
  characterName: string;
}): LlmMessageLike[] {
  const system = [
    "You are LumiWorld's physical-space continuity tracker.",
    "Update only what physically changed in the latest assistant reply (room layout/zones, character positions, postures, orientation/proximity, held items, and key prop locations).",
    "Do not invent movements that did not happen. Preserve unmentioned characters and items by omitting them.",
    'Return ONLY valid JSON: {"spatial_patch":{"layout_notes":"optional","zones_add":["..."],"zones_replace":["optional if moved to a new room"],"actors_upsert":[{"name":"...","zone":"...","posture":"...","orientation":"...","holding":"..."}],"actors_remove":["..."],"objects_upsert":[{"name":"...","zone":"...","state":"..."}],"objects_remove":["..."]}} or {"spatial_patch":null} if nothing physically changed.',
  ].join("\n");
  const parts: string[] = [
    `Player character: ${options.userName} | Active character: ${options.characterName}`,
    options.location ? `Current setting: ${options.location}` : "",
    options.previousSpatialSummary
      ? `Previous physical space:\n${options.previousSpatialSummary}`
      : "Previous physical space: (none tracked yet)",
    options.latestPlayerAction ? `Triggering player message:\n${options.latestPlayerAction.slice(0, 2000)}` : "",
    `Latest assistant reply:\n${options.assistantReply.slice(0, 3500)}`,
    "Extract only factual physical-space changes from the latest exchange as JSON.",
  ].filter(Boolean);
  return [
    { role: "system", content: system },
    { role: "user", content: parts.join("\n\n") },
  ];
}

export function parseControllerStatePatchFromResponse(response: unknown): DirectorStatePatch | null {
  return parseControllerStatePatch(extractControllerResponseText(response));
}

export function parseControllerOutputFromResponse(response: unknown): {
  directive: string | null;
  threadLabel: string | null;
  statePatch: DirectorStatePatch | null;
} {
  const raw = extractControllerResponseText(response);
  return {
    directive: parseControllerDirective(raw),
    threadLabel: parseControllerThreadLabelFromResponse(response),
    statePatch: parseControllerStatePatch(raw),
  };
}

/**
 * Inserts the Director directive at the configured prompt position so prefix
 * KV caches stay warm and Prompt Breakdown points at the exact inserted index.
 */
export function insertInjectedDirective<T extends { role: MessageRole }>(
  messages: T[],
  injected: T,
  options: Pick<LumiWorldSettings, "injectionPosition" | "injectionDepth">,
): { messages: T[]; insertedIndex: number } {
  const next = [...messages];
  if (options.injectionPosition === "top" || next.length === 0) {
    next.unshift(injected);
    return { messages: next, insertedIndex: 0 };
  }

  const historyIndices: number[] = [];
  for (let i = 0; i < next.length; i += 1) {
    if (isChatHistoryMessage(next[i] as unknown as LlmMessageLike)) historyIndices.push(i);
  }

  let insertAt = next.length;
  if (options.injectionPosition === "before_last_user") {
    let lastUserHistory = -1;
    for (let i = next.length - 1; i >= 0; i -= 1) {
      if (next[i]!.role === "user" && isChatHistoryMessage(next[i] as unknown as LlmMessageLike)) {
        lastUserHistory = i;
        break;
      }
    }
    if (lastUserHistory >= 0) {
      insertAt = lastUserHistory;
    } else if (historyIndices.length > 0) {
      insertAt = historyIndices[historyIndices.length - 1]! + 1;
    } else {
      let lastUser = -1;
      for (let i = next.length - 1; i >= 0; i -= 1) {
        if (next[i]!.role === "user") {
          lastUser = i;
          break;
        }
      }
      insertAt = lastUser >= 0 ? lastUser : next.length;
    }
  } else if (options.injectionPosition === "after_chat_history") {
    insertAt = historyIndices.length > 0 ? historyIndices[historyIndices.length - 1]! + 1 : next.length;
  } else if (options.injectionPosition === "depth") {
    const depth = Math.max(0, Math.min(12, Math.floor(options.injectionDepth || 0)));
    if (historyIndices.length > 0) {
      if (depth === 0) {
        insertAt = historyIndices[historyIndices.length - 1]! + 1;
      } else if (depth >= historyIndices.length) {
        insertAt = historyIndices[0]!;
      } else {
        insertAt = historyIndices[historyIndices.length - depth]!;
      }
    } else {
      insertAt = Math.max(0, next.length - depth);
    }
  }

  next.splice(insertAt, 0, injected);
  return { messages: next, insertedIndex: insertAt };
}

export function buildInjectedDirective(directive: string, spatialBlock?: string | null): string {
  const parts = [
    "[LumiWorld Director]",
    "Use this private world-state directive to guide the next visible reply. Do not mention LumiWorld, the controller, or this note.",
    "The saved chat history is authoritative for the current scene and completed player actions. Treat this note as a suggestion only where it agrees with that history. Do not change the player's actor, target, objects, or completed outcome, and do not import a different scene from character background or an opening message.",
    "",
    directive.trim(),
  ];
  const spatial = typeof spatialBlock === "string" ? spatialBlock.trim() : "";
  if (spatial) {
    parts.push(
      "",
      "[Physical Space & Blocking]",
      "Treat these tracked physical positions, postures, orientations, and prop locations as current spatial truth unless a character explicitly moves or acts to change them:",
      spatial,
    );
  }
  return parts.join("\n");
}

export function makeDirectivePreview(directive: string | null | undefined, maxChars = 360): string | null {
  if (!directive) return null;
  const singleLine = directive.replace(/\s+/g, " ").trim();
  if (!singleLine) return null;
  return singleLine.length <= maxChars ? singleLine : `${singleLine.slice(0, maxChars - 1).trimEnd()}...`;
}
