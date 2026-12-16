// @bun
// src/shared.ts
var BREAKDOWN_NAME = "LumiWorld Director";
var VISIBLE_GENERATION_TYPES = [
  "normal",
  "continue",
  "regenerate",
  "swipe",
  "impersonate"
];
var INJECTION_POSITIONS = [
  "before_last_user",
  "after_chat_history",
  "depth",
  "top"
];
var INJECTION_ROLES = ["system", "user"];
var DEFAULT_CHAT_NOTES = {
  chatNotes: "",
  oneShotNote: "",
  forceNextTurn: false,
  turnsSinceDirector: 0,
  updatedAt: 0
};
var JEV_MAX_STATE_TOKENS = 32000;
var DEFAULT_JEV_STATE_CHARS = 30000;
var MIN_JEV_STATE_CHARS = 2000;
var MAX_JEV_STATE_CHARS = 32000;
var DEFAULT_JEV_TIMEOUT_MS = 8000;
var MIN_JEV_TIMEOUT_MS = 1000;
var MAX_JEV_TIMEOUT_MS = 30000;
var MAX_JEV_HISTORY_MESSAGES = 24;
var DEFAULT_JEV_MIN_CONFIDENCE = 0.55;
var DEFAULT_JEV_SETTINGS = {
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
  gatePolicy: {}
};
var MAX_DIRECTOR_TIMEOUT_MS = 300000;
var MAX_CHAT_HISTORY_MESSAGES = Number.MAX_SAFE_INTEGER;
var DEFAULT_RUN_LOG_LIMIT = 12;
var DEFAULT_HISTORY_MESSAGE_LIMIT = 12;
var CONTROLLER_CONTEXT_LABEL_KEY = "__lumiWorldContextLabel";

class KeyedOperationLock {
  keys = new Set;
  acquire(key) {
    if (this.keys.has(key))
      return false;
    this.keys.add(key);
    return true;
  }
  release(key) {
    this.keys.delete(key);
  }
  has(key) {
    return this.keys.has(key);
  }
}
var LEGACY_DEFAULT_SYSTEM_TEMPLATE = [
  "You are AgentWorld, a private world-simulation director for an interactive Lumiverse chat.",
  "Your job is to decide how the world, scene, NPCs, hidden pressures, and immediate consequences should react before the main roleplay model writes the visible reply.",
  "Do not write the assistant reply. Do not address the user. Do not reveal this control step.",
  'Return only a concise director note for the main model. Prefer JSON like {"director_note":"..."}, but plain text is acceptable.',
  "Keep the note concrete, playable, and consistent with the assembled prompt."
].join(`
`);
var LEGACY_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "Chat ID: {{chatId}}",
  "",
  "Final assembled prompt that will be sent to the main model:",
  "<assembled_prompt>",
  "{{prompt}}",
  "</assembled_prompt>",
  "",
  "Decide how the world should react now. Focus on state changes, environmental pressure, NPC intent, consequences, and what the main model should respect next.",
  "Return one private director note under {{maxDirectiveChars}} characters."
].join(`
`);
var PREVIOUS_DEFAULT_SYSTEM_TEMPLATE = [
  "You are AgentWorld, a private world-simulation director for an interactive Lumiverse chat.",
  "Your job is to decide how the world, scene, NPCs, hidden pressures, and immediate consequences should react before the main roleplay model writes the visible reply.",
  "Do not write the assistant reply. Do not address the user. Do not reveal this control step.",
  'Return only a concise director note for the main model. Prefer JSON like {"director_note":"..."}, but plain text is acceptable.',
  "Keep the note concrete, playable, and consistent with the recent chat history and any additional notes."
].join(`
`);
var PREVIOUS_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "Chat ID: {{chatId}}",
  "",
  "Recent chat history available to the controller:",
  "<chat_history>",
  "{{prompt}}",
  "</chat_history>",
  "",
  "Decide how the world should react now. Focus on state changes, environmental pressure, NPC intent, consequences, and what the main model should respect next.",
  "Return one private director note under {{maxDirectiveChars}} characters."
].join(`
`);
var PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE = [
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
  'Use imperative language. Start with a verb such as "Make", "Let", "Have", "Keep", "Escalate", "Pressure", or "Treat".',
  "",
  "The directive should feel like the world moving forward, not a recap of the scene.",
  "",
  "Return only one private directive for the next visible reply. Do not write the visible assistant reply. Do not address the user. Do not mention AgentWorld, the controller, this prompt, or the directive.",
  "",
  "Prefer JSON exactly like:",
  '{"director_note":"..."}',
  "",
  "Plain text is acceptable if needed. Keep it under {{maxDirectiveChars}} characters."
].join(`
`);
var PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE = [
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
  'Use imperative language. Start with a verb such as "Make", "Let", "Have", "Keep", "Escalate", "Pressure", or "Treat".',
  "",
  "The directive should feel like the world moving forward, not a recap of the scene.",
  "",
  "Return only one private directive for the next visible reply. Do not write the visible assistant reply. Do not address the user. Do not mention LumiWorld, the controller, this prompt, or the directive.",
  "",
  "Prefer JSON exactly like:",
  '{"director_note":"...","thread_label":"optional short name of the specific story thread developed"}',
  "",
  "Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters."
].join(`
`);
var DEFAULT_SYSTEM_TEMPLATE = PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE.replace("Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.", "Omit thread_label when no specific thread can be named. Plain text is acceptable if needed.");
var PRE_THREAD_LABEL_DEFAULT_SYSTEM_TEMPLATE = PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE.replace('{"director_note":"...","thread_label":"optional short name of the specific story thread developed"}', '{"director_note":"..."}').replace("Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.", "Plain text is acceptable if needed. Keep it under {{maxDirectiveChars}} characters.");
var PRE_CONTEXT_DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "",
  "Recent chat history:",
  "<chat_history>",
  "{{prompt}}",
  "</chat_history>",
  "",
  "Write the next world-state directive now.",
  "",
  'Start with a verb. No recap. No review. No explanation. No "has just" framing.'
].join(`
`);
var DEFAULT_USER_TEMPLATE = [
  "Generation type: {{generationType}}",
  "",
  "Controller context:",
  "<controller_context>",
  "{{prompt}}",
  "</controller_context>",
  "",
  "Write the next world-state directive now.",
  "",
  'Start with a verb. No recap. No review. No explanation. No "has just" framing.'
].join(`
`);
var BUILTIN_PROMPT_PRESET_ID = "builtin";
var DEFAULT_SETTINGS = {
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
  jev: { ...DEFAULT_JEV_SETTINGS }
};
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function cleanString(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}
function cleanNullableString(value) {
  const text = cleanString(value);
  return text ? text : null;
}
function numberInRange(value, fallback, min, max) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n))
    return fallback;
  return Math.min(max, Math.max(min, n));
}
function integerInRange(value, fallback, min, max) {
  return Math.round(numberInRange(value, fallback, min, max));
}
function normalizeGenerationTypes(value) {
  const incoming = Array.isArray(value) ? value : DEFAULT_SETTINGS.generationTypes;
  const allowed = new Set(VISIBLE_GENERATION_TYPES);
  const normalized = incoming.filter((item) => typeof item === "string" && allowed.has(item));
  return Array.isArray(value) ? [...new Set(normalized)] : [...DEFAULT_SETTINGS.generationTypes];
}
var GATE_FALLBACKS = [
  "run",
  "skip",
  "accept",
  "retry",
  "patch",
  "soften",
  "drop",
  "hold",
  "none",
  "ignore"
];
function normalizeProbability(value) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n))
    return;
  return Math.min(1, Math.max(0, n));
}
function normalizeGatePolicy(value) {
  const obj = asRecord(value);
  const normalized = {};
  for (const [gateId, raw] of Object.entries(obj)) {
    const id = gateId.trim();
    if (!id)
      continue;
    const entry = asRecord(raw);
    const policy = {};
    if (typeof entry.enabled === "boolean")
      policy.enabled = entry.enabled;
    const threshold = normalizeProbability(entry.threshold);
    if (threshold !== undefined)
      policy.threshold = threshold;
    const fallback = cleanString(entry.fallback);
    if (GATE_FALLBACKS.includes(fallback))
      policy.fallback = fallback;
    if (Object.keys(policy).length > 0)
      normalized[id] = policy;
  }
  return normalized;
}
function normalizeJevSettings(value, legacyContext = DEFAULT_SETTINGS) {
  const obj = asRecord(value);
  const legacyProviderSettings = !Object.hasOwn(obj, "connectionId") && (Object.hasOwn(obj, "provider") || Object.hasOwn(obj, "baseUrlOverride"));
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
    gatePolicy: normalizeGatePolicy(obj.gatePolicy)
  };
}
var JEV_STATUSES = ["ok", "degraded", "skipped"];
var JEV_PRIMITIVES = ["noul", "choice", "score"];
var JEV_PHASES = ["gate", "verify"];
function normalizeGateValue(value) {
  if (typeof value === "string")
    return value.trim() || null;
  if (typeof value === "number")
    return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean")
    return value;
  return null;
}
function normalizeProbabilityMap(value) {
  const obj = asRecord(value);
  const entries = Object.entries(obj).map(([key, raw]) => {
    const probability = normalizeProbability(raw);
    return probability === undefined ? null : [key, probability];
  }).filter((entry) => entry !== null);
  return entries.length ? Object.fromEntries(entries) : undefined;
}
function normalizeJevGateRecord(value) {
  const obj = asRecord(value);
  const gateId = cleanString(obj.gateId);
  const primitive = cleanString(obj.primitive);
  const phase = cleanString(obj.phase);
  if (!gateId || !JEV_PRIMITIVES.includes(primitive) || !JEV_PHASES.includes(phase))
    return null;
  const fallback = cleanString(obj.fallback);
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
    note: cleanNullableString(obj.note) ?? undefined
  };
}
function normalizeJevPhaseTrace(value) {
  const obj = asRecord(value);
  const stage = cleanString(obj.stage);
  if (stage !== "before_director" && stage !== "verify_draft" && stage !== "verify_revision")
    return null;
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
    gates: (Array.isArray(obj.gates) ? obj.gates : []).map(normalizeJevGateRecord).filter((gate) => gate !== null),
    requestJson: typeof obj.requestJson === "string" ? obj.requestJson : null,
    responseJson: typeof obj.responseJson === "string" ? obj.responseJson : null
  };
}
function normalizeJevRevisionTrace(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return null;
  const obj = asRecord(value);
  const status = cleanString(obj.status);
  if (status !== "revised" && status !== "failed")
    return null;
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
    responseJson: typeof obj.responseJson === "string" ? obj.responseJson : null
  };
}
function normalizeTurnTrace(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return null;
  const obj = asRecord(value);
  return {
    chatId: cleanNullableString(obj.chatId),
    generationId: cleanNullableString(obj.generationId),
    dryRun: obj.dryRun === true,
    generationOutcome: ["preview", "pending", "completed", "failed", "stopped", "superseded", "unknown"].includes(cleanString(obj.generationOutcome)) ? cleanString(obj.generationOutcome) : "unknown",
    generationError: cleanNullableString(obj.generationError),
    messageId: cleanNullableString(obj.messageId),
    finalReply: typeof obj.finalReply === "string" ? obj.finalReply : null,
    directiveDisposition: ["injected", "withheld"].includes(cleanString(obj.directiveDisposition)) ? cleanString(obj.directiveDisposition) : null,
    verificationVerdict: ["clean", "inconclusive", "violation", "unverified"].includes(cleanString(obj.verificationVerdict)) ? cleanString(obj.verificationVerdict) : null,
    verificationReason: cleanNullableString(obj.verificationReason),
    worldStateOutcome: ["not_used", "pending", "saved", "discarded", "save_failed"].includes(cleanString(obj.worldStateOutcome)) ? cleanString(obj.worldStateOutcome) : "not_used",
    worldStateBeforeJson: typeof obj.worldStateBeforeJson === "string" ? obj.worldStateBeforeJson : null,
    worldStateAfterJson: typeof obj.worldStateAfterJson === "string" ? obj.worldStateAfterJson : null,
    settingsJson: typeof obj.settingsJson === "string" ? obj.settingsJson : null,
    incomingMessagesJson: typeof obj.incomingMessagesJson === "string" ? obj.incomingMessagesJson : null,
    directorMessagesJson: typeof obj.directorMessagesJson === "string" ? obj.directorMessagesJson : null,
    initialDirective: typeof obj.initialDirective === "string" ? obj.initialDirective : null,
    finalDirective: typeof obj.finalDirective === "string" ? obj.finalDirective : null,
    initialResponseJson: typeof obj.initialResponseJson === "string" ? obj.initialResponseJson : null
  };
}
function normalizeJevTurnDiagnostics(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return null;
  const obj = asRecord(value);
  const provider = cleanString(obj.provider);
  const status = cleanString(obj.status);
  const nullableInt = (raw) => {
    if (raw == null)
      return null;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n) || n < 0)
      return null;
    return Math.min(Number.MAX_SAFE_INTEGER, Math.round(n));
  };
  const gates = (Array.isArray(obj.gates) ? obj.gates : []).map(normalizeJevGateRecord).filter((gate) => gate !== null);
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
    phases: (Array.isArray(obj.phases) ? obj.phases : []).map(normalizeJevPhaseTrace).filter((phase) => phase !== null),
    revision: normalizeJevRevisionTrace(obj.revision)
  };
}
function makeJevDiagnostics(patch = {}) {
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
    ...patch
  };
}
function normalizeSettings(value) {
  const obj = asRecord(value);
  const includeWorldInfoEntries = typeof obj.includeWorldInfoEntries === "boolean" ? obj.includeWorldInfoEntries : DEFAULT_SETTINGS.includeWorldInfoEntries;
  const includeChatMemories = typeof obj.includeChatMemories === "boolean" ? obj.includeChatMemories : DEFAULT_SETTINGS.includeChatMemories;
  const includeUserPersona = typeof obj.includeUserPersona === "boolean" ? obj.includeUserPersona : DEFAULT_SETTINGS.includeUserPersona;
  const includeCharacter = typeof obj.includeCharacter === "boolean" ? obj.includeCharacter : DEFAULT_SETTINGS.includeCharacter;
  const storedSystemTemplate = cleanString(obj.systemTemplate, DEFAULT_SYSTEM_TEMPLATE);
  const storedUserTemplate = cleanString(obj.userTemplate, DEFAULT_USER_TEMPLATE);
  const legacySystemTemplate = !storedSystemTemplate || storedSystemTemplate === LEGACY_DEFAULT_SYSTEM_TEMPLATE || storedSystemTemplate === PREVIOUS_DEFAULT_SYSTEM_TEMPLATE || storedSystemTemplate === PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE || storedSystemTemplate === PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE || storedSystemTemplate === PRE_THREAD_LABEL_DEFAULT_SYSTEM_TEMPLATE ? DEFAULT_SYSTEM_TEMPLATE : storedSystemTemplate;
  const legacyUserTemplate = !storedUserTemplate || storedUserTemplate === LEGACY_DEFAULT_USER_TEMPLATE || storedUserTemplate === PREVIOUS_DEFAULT_USER_TEMPLATE || storedUserTemplate === PRE_CONTEXT_DEFAULT_USER_TEMPLATE ? DEFAULT_USER_TEMPLATE : storedUserTemplate;
  const promptPresets = [];
  const seenPresetIds = new Set;
  if (Array.isArray(obj.promptPresets)) {
    for (const value2 of obj.promptPresets) {
      if (promptPresets.length >= 20)
        break;
      const preset = asRecord(value2);
      const id = cleanString(preset.id);
      const name = cleanString(preset.name);
      const system = cleanString(preset.systemTemplate) || DEFAULT_SYSTEM_TEMPLATE;
      const user = cleanString(preset.userTemplate) || DEFAULT_USER_TEMPLATE;
      if (!id || id === BUILTIN_PROMPT_PRESET_ID || id.length > 80 || seenPresetIds.has(id) || !name || name.length > 80)
        continue;
      promptPresets.push({ id, name, systemTemplate: system, userTemplate: user });
      seenPresetIds.add(id);
    }
  }
  const requestedPresetId = cleanString(obj.activePromptPresetId);
  let activePromptPresetId = seenPresetIds.has(requestedPresetId) ? requestedPresetId : BUILTIN_PROMPT_PRESET_ID;
  if (!requestedPresetId && !Array.isArray(obj.promptPresets) && (legacySystemTemplate !== DEFAULT_SYSTEM_TEMPLATE || legacyUserTemplate !== DEFAULT_USER_TEMPLATE)) {
    promptPresets.push({
      id: "imported",
      name: "Previous custom prompt",
      systemTemplate: legacySystemTemplate,
      userTemplate: legacyUserTemplate
    });
    activePromptPresetId = "imported";
  }
  const selectedPreset = promptPresets.find((preset) => preset.id === activePromptPresetId);
  const systemTemplate = selectedPreset?.systemTemplate ?? DEFAULT_SYSTEM_TEMPLATE;
  const userTemplate = selectedPreset?.userTemplate ?? DEFAULT_USER_TEMPLATE;
  const jev = normalizeJevSettings(obj.jev, obj.jev && typeof obj.jev === "object" ? { includeWorldInfoEntries, includeUserPersona, includeCharacter } : DEFAULT_SETTINGS);
  const worldStateEnabled = typeof obj.worldStateEnabled === "boolean" ? obj.worldStateEnabled : jev.worldStateEnabled;
  jev.worldStateEnabled = worldStateEnabled;
  const rawInjectionPosition = cleanString(obj.injectionPosition);
  const injectionPosition = INJECTION_POSITIONS.includes(rawInjectionPosition) ? rawInjectionPosition : DEFAULT_SETTINGS.injectionPosition;
  const rawInjectionRole = cleanString(obj.injectionRole);
  const injectionRole = INJECTION_ROLES.includes(rawInjectionRole) ? rawInjectionRole : DEFAULT_SETTINGS.injectionRole;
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
    injectWorldStateToDirector: typeof obj.injectWorldStateToDirector === "boolean" ? obj.injectWorldStateToDirector : DEFAULT_SETTINGS.injectWorldStateToDirector,
    spatialTrackingEnabled: typeof obj.spatialTrackingEnabled === "boolean" ? obj.spatialTrackingEnabled : DEFAULT_SETTINGS.spatialTrackingEnabled,
    injectSpatialInDirectorBlock: typeof obj.injectSpatialInDirectorBlock === "boolean" ? obj.injectSpatialInDirectorBlock : DEFAULT_SETTINGS.injectSpatialInDirectorBlock,
    backgroundSpatialSync: typeof obj.backgroundSpatialSync === "boolean" ? obj.backgroundSpatialSync : DEFAULT_SETTINGS.backgroundSpatialSync,
    jev
  };
}
function chatNotesPath(chatId) {
  const safe = chatId.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "unscoped";
  return `chats/${safe}/notes.json`;
}
function normalizeChatNotes(value) {
  const obj = asRecord(value);
  return {
    chatNotes: cleanString(obj.chatNotes),
    oneShotNote: cleanString(obj.oneShotNote),
    forceNextTurn: obj.forceNextTurn === true,
    turnsSinceDirector: integerInRange(obj.turnsSinceDirector, 0, 0, 1000),
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : 0
  };
}
function normalizeRunLog(value, limit = DEFAULT_RUN_LOG_LIMIT) {
  if (!Array.isArray(value))
    return [];
  const normalized = value.map((item) => {
    const obj = asRecord(item);
    const id = cleanString(obj.id);
    const timestamp = numberInRange(obj.timestamp, 0, 0, Number.MAX_SAFE_INTEGER);
    const status = cleanString(obj.status);
    if (!id || !timestamp || !["success", "error", "timeout", "skipped", "test_success", "test_error"].includes(status))
      return null;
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
      injectionPosition: INJECTION_POSITIONS.includes(cleanString(obj.injectionPosition)) ? cleanString(obj.injectionPosition) : null,
      injectionIndex: obj.injectionIndex == null ? null : integerInRange(obj.injectionIndex, 0, 0, Number.MAX_SAFE_INTEGER),
      jev: normalizeJevTurnDiagnostics(obj.jev),
      trace: normalizeTurnTrace(obj.trace)
    };
  }).filter((item) => !!item).sort((left, right) => right.timestamp - left.timestamp);
  return normalized.slice(0, Math.max(0, limit));
}
function appendRunLog(existing, entry, limit) {
  if (limit <= 0)
    return [];
  return [entry, ...existing].slice(0, limit);
}
function shouldInterceptGeneration(settings, generationType) {
  const type = typeof generationType === "string" && generationType.trim() ? generationType.trim() : "normal";
  if (!settings.enabled)
    return { intercept: false, reason: "LumiWorld is disabled.", generationType: type };
  if (!settings.generationTypes.includes(type)) {
    return { intercept: false, reason: `Generation type "${type}" is not enabled for LumiWorld.`, generationType: type };
  }
  return { intercept: true, generationType: type };
}
function resolveControllerTarget(settings, connection) {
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
    model
  };
}
function safeJson(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
function serializeMessageContent(content) {
  if (typeof content === "string")
    return content;
  if (!Array.isArray(content))
    return "";
  return content.map((part) => {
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
  }).filter(Boolean).join(`
`);
}
function isChatHistoryMessage(message) {
  return message.__isChatHistory === true || typeof message.sourceMessageId === "string" || typeof message.sourceIndexInChat === "number";
}
function isWorldInfoEntryMessage(message) {
  return message.__isWorldInfoEntry === true;
}
function cleanStringArray(value) {
  if (!Array.isArray(value))
    return [];
  return value.map((item) => cleanString(item)).filter(Boolean);
}
function normalizeRole(value) {
  return value === "user" || value === "assistant" || value === "system" ? value : "system";
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function identityValue(value, fallback) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  return cleaned || fallback;
}
function normalizeIdentityMacros(identity) {
  return {
    userName: identityValue(identity?.userName, "User"),
    characterName: identityValue(identity?.characterName, "Character")
  };
}
function resolveIdentityMacros(text, identity) {
  if (!text)
    return text;
  const normalized = normalizeIdentityMacros(identity);
  const replacements = {
    user: normalized.userName,
    char: normalized.characterName
  };
  return text.replace(/\{\{\s*(user|char)\s*\}\}/gi, (_match, key) => replacements[key.toLowerCase()] ?? _match);
}
function normalizeActivatedWorldInfoEntries(value) {
  const raw = Array.isArray(value) ? value : asRecord(value).activatedWorldInfo;
  if (!Array.isArray(raw))
    return [];
  const seen = new Set;
  const normalized = [];
  for (const item of raw) {
    const obj = asRecord(item);
    const id = cleanString(obj.id);
    if (!id || seen.has(id))
      continue;
    seen.add(id);
    normalized.push({
      id,
      comment: cleanString(obj.comment),
      keys: cleanStringArray(obj.keys),
      source: cleanString(obj.source),
      score: typeof obj.score === "number" && Number.isFinite(obj.score) ? obj.score : undefined,
      bookId: cleanString(obj.bookId),
      bookSource: cleanString(obj.bookSource)
    });
  }
  return normalized;
}
function extractActivatedWorldInfoEntries(context) {
  return normalizeActivatedWorldInfoEntries(asRecord(context).activatedWorldInfo);
}
function makeControllerContextMessage(label, content, role = "system") {
  const text = content.trim();
  if (!label.trim() || !text)
    return null;
  return {
    role,
    content: text,
    [CONTROLLER_CONTEXT_LABEL_KEY]: label.trim()
  };
}
function makeWorldInfoLabel(entry, activated, index) {
  const comment = cleanString(entry.comment) || cleanString(activated?.comment);
  return comment ? `World Info: ${comment}` : `World Info Entry ${index + 1}`;
}
function messageContentKey(message) {
  return serializeMessageContent(message.content).trim();
}
function fallbackWorldInfoMessages(messages, seenContent = new Set, identity) {
  const selected = [];
  for (const message of messages.filter(isWorldInfoEntryMessage)) {
    const content = typeof message.content === "string" ? resolveIdentityMacros(message.content, identity) : message.content;
    const contentKey = typeof content === "string" ? content.trim() : messageContentKey({ ...message, content });
    if (!contentKey || seenContent.has(contentKey))
      continue;
    seenContent.add(contentKey);
    selected.push({
      role: normalizeRole(message.role),
      content,
      name: message.name,
      [CONTROLLER_CONTEXT_LABEL_KEY]: `World Info Entry ${selected.length + 1}`
    });
  }
  return selected;
}
async function resolveWorldInfoContextMessages(options) {
  const diagnostics = {
    activatedEntryCount: 0,
    fetchedEntryCount: 0,
    fallbackTaggedEntryCount: 0,
    fetchError: null
  };
  if (!options.settings.includeWorldInfoEntries) {
    return { messages: [], diagnostics };
  }
  let activated = extractActivatedWorldInfoEntries(options.context);
  const fetchErrors = [];
  if (options.canFetchWorldBooks && activated.length === 0 && options.fetchActivated) {
    try {
      activated = normalizeActivatedWorldInfoEntries(await options.fetchActivated());
    } catch (error) {
      fetchErrors.push(errorMessage(error));
    }
  }
  diagnostics.activatedEntryCount = activated.length;
  const fetchedMessages = [];
  const seenContent = new Set;
  if (options.canFetchWorldBooks && options.fetchEntry && activated.length > 0) {
    const settled = await Promise.all(activated.map(async (entrySummary) => {
      try {
        const entry = await options.fetchEntry(entrySummary.id);
        return { entrySummary, entry, error: null };
      } catch (error) {
        return { entrySummary, entry: null, error: errorMessage(error) };
      }
    }));
    for (const { entrySummary, entry, error } of settled) {
      if (error) {
        fetchErrors.push(error);
        continue;
      }
      const content = typeof entry?.content === "string" ? resolveIdentityMacros(entry.content, options.identity).trim() : "";
      if (!entry || !content || seenContent.has(content))
        continue;
      seenContent.add(content);
      const message = makeControllerContextMessage(makeWorldInfoLabel(entry, entrySummary, fetchedMessages.length), content, normalizeRole(entry.role));
      if (message)
        fetchedMessages.push(message);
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
function selectChatHistoryMessagesForController(messages, limit) {
  const cappedLimit = Math.max(0, Math.floor(Number.isFinite(limit) ? limit : DEFAULT_SETTINGS.historyMessageLimit));
  if (cappedLimit <= 0)
    return [];
  return messages.filter(isChatHistoryMessage).slice(-cappedLimit);
}
function latestPlayerChatMessage(messages) {
  return messages.filter((message) => message.role === "user" && isChatHistoryMessage(message)).at(-1) ?? null;
}
function currentUserContextMessages(messages, maxChars) {
  const latest = latestPlayerChatMessage(messages);
  const actionCap = Math.max(500, Math.min(40000, Math.floor(maxChars * 0.35)));
  const lastAction = latest ? serializeMessageContent(latest.content).trim() : "";
  const out = [];
  if (lastAction) {
    const marker = `
[... middle of long player message omitted ...]
`;
    const action = lastAction.length <= actionCap ? lastAction : `${lastAction.slice(0, Math.floor((actionCap - marker.length) * 0.6))}${marker}${lastAction.slice(-Math.floor((actionCap - marker.length) * 0.4))}`;
    out.push({ role: "user", content: `Latest completed player chat action (preserve its actor, target, and events exactly):
${action}` });
  }
  return out;
}
function selectControllerMessagesForController(messages, settings, contextMessages = []) {
  const selected = [...contextMessages];
  selected.push(...selectChatHistoryMessagesForController(messages, settings.historyMessageLimit));
  return selected;
}
function formatMessageBlock(message, index) {
  const name = message.name ? ` name=${message.name}` : "";
  const content = serializeMessageContent(message.content).trim() || "[empty]";
  const label = typeof message[CONTROLLER_CONTEXT_LABEL_KEY] === "string" && message[CONTROLLER_CONTEXT_LABEL_KEY].trim() ? message[CONTROLLER_CONTEXT_LABEL_KEY].trim() : `Chat Message ${index + 1}`;
  return `### ${label} (${message.role}${name})
${content}`;
}
function takeStart(value, budget) {
  if (budget <= 0)
    return "";
  if (value.length <= budget)
    return value;
  const notice = `
[... front context truncated ...]`;
  return `${value.slice(0, Math.max(0, budget - notice.length)).trimEnd()}${notice}`;
}
function takeEnd(value, budget) {
  if (budget <= 0)
    return "";
  if (value.length <= budget)
    return value;
  const notice = `[... older prompt content omitted ...]
`;
  return `${notice}${value.slice(Math.max(0, value.length - budget + notice.length)).trimStart()}`;
}
function formatPromptForController(messages, maxChars) {
  const blocks = messages.map(formatMessageBlock);
  const fullPrompt = blocks.join(`

`);
  const limit = Math.max(1000, Math.floor(maxChars));
  if (fullPrompt.length <= limit) {
    return {
      prompt: fullPrompt,
      truncated: false,
      originalChars: fullPrompt.length,
      includedChars: fullPrompt.length,
      messageCount: messages.length
    };
  }
  let leadingSystemCount = 0;
  while (leadingSystemCount < messages.length && messages[leadingSystemCount]?.role === "system") {
    leadingSystemCount += 1;
  }
  const omission = `

[... middle of controller context omitted to fit LumiWorld context cap ...]

`;
  const frontRaw = blocks.slice(0, leadingSystemCount).join(`

`);
  const tailRaw = blocks.slice(leadingSystemCount).join(`

`) || fullPrompt;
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
    messageCount: messages.length
  };
}
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function renderTemplate(template, vars) {
  let rendered = template;
  for (const [key, value] of Object.entries(vars)) {
    rendered = rendered.replace(new RegExp(`{{\\s*${escapeRegex(key)}\\s*}}`, "g"), value);
  }
  return rendered;
}
function buildControllerMessages(settings, snapshot, context) {
  const identity = normalizeIdentityMacros({
    userName: context.user,
    characterName: context.char
  });
  const globalNotes = resolveIdentityMacros(settings.additionalNotes, identity).trim();
  const chatNotes = resolveIdentityMacros(context.chatNotes ?? "", identity).trim();
  const oneShotNote = resolveIdentityMacros(context.oneShotNote ?? "", identity).trim();
  const includeStatePatchSchema = context.worldStateEnabled ?? settings.worldStateEnabled;
  const includeSpatialSchema = includeStatePatchSchema && (context.spatialTrackingEnabled ?? settings.spatialTrackingEnabled);
  const vars = {
    prompt: snapshot.prompt,
    generationType: context.generationType,
    chatId: context.chatId,
    connectionId: context.connectionId,
    timestamp: context.timestamp || new Date().toISOString(),
    maxDirectiveChars: "no fixed limit",
    additionalNotes: "",
    user: identity.userName,
    char: identity.characterName
  };
  const systemParts = [
    renderTemplate(settings.systemTemplate, vars),
    "Current-scene authority: Only marked chat history establishes what has happened, where the scene is, and who is present. Character, persona, and World Info context are background reference, not a record of current events. Derived scene state is advisory and must yield to the chat if stale. The latest completed player chat action already happened exactly as written: preserve its actor, target, objects, and outcome. Start after that action; never rewind it, redirect it to another target, or give its objects to another character without a new on-scene event. If other context conflicts with chat, follow the chat."
  ];
  if (includeStatePatchSchema) {
    const locationCue = context.worldLocationMissing ? ' Current Scene State has no location set yet \u2014 populate "location" in state_patch with the current setting established in chat history.' : "";
    systemParts.push(`Optional scene-state ledger update: when returning JSON, you may also include an optional "state_patch" object with any fields that changed or are not yet recorded in Scene State: {"location":"current place or new location","danger_delta":-1|0|1,"tension_delta":-2..2,"characters_add":["NPC"],"characters_remove":["NPC"],"hook_add":"optional short open hook","hook_resolve":"optional resolved hook","pressure_add":"optional offscreen pressure","pressure_resolve":"optional resolved pressure","relationship_delta":{"character":"NPC","delta":-2..2},"clock_advance_minutes":0}. Always include "location" if no location is recorded yet or when the scene moves to a new place; omit other unchanged fields.${locationCue}`);
  }
  if (includeSpatialSchema) {
    systemParts.push(`Optional physical-space reconciliation: when returning JSON, you may also include a top-level "spatial_patch" object (or "state_patch.space") reconciling any room layout, character positions, postures, facing/proximity, or held items established in the latest assistant reply and latest player action (including ${identity.userName}): {"layout_notes":"room geometry/exits/barriers","zones_add":["desk","doorway"],"zones_replace":["optional new room zones when moving rooms"],"actors_upsert":[{"name":"Character","zone":"desk","posture":"sitting on edge","orientation":"facing ${identity.userName} across room","holding":"lantern"}],"actors_remove":["Departed NPC"],"objects_upsert":[{"name":"brass lantern","zone":"desk","state":"lit"}],"objects_remove":["removed prop"]}. Only include fields that changed or were newly established; never teleport a character who did not move. Make sure every JSON brace and bracket is closed.`);
  }
  const renderedSystem = systemParts.join(`

`);
  const renderedUser = renderTemplate(settings.userTemplate, vars);
  const messages = [{ role: "system", content: renderedSystem }];
  const noteSections = [];
  if (globalNotes)
    noteSections.push(`Global notes:
${globalNotes}`);
  if (chatNotes)
    noteSections.push(`Chat notes:
${chatNotes}`);
  if (oneShotNote)
    noteSections.push(`One-shot next-turn guidance (highest priority for this reply):
${oneShotNote}`);
  if (noteSections.length) {
    messages.push({
      role: "system",
      content: [
        "Additional LumiWorld controller notes:",
        noteSections.length === 1 && globalNotes && !chatNotes && !oneShotNote ? globalNotes : noteSections.join(`

`)
      ].join(`
`)
    });
  }
  const rejectedSwipe = typeof context.rejectedSwipe === "string" ? context.rejectedSwipe.trim() : "";
  const regenFeedback = typeof context.regenFeedback === "string" ? context.regenFeedback.trim() : "";
  if (rejectedSwipe || regenFeedback) {
    const revisionParts = ["Regeneration / swipe steering:"];
    if (regenFeedback)
      revisionParts.push(`User regeneration feedback (follow closely):
${regenFeedback.slice(0, 1500)}`);
    if (rejectedSwipe)
      revisionParts.push(`Previous rejected reply (steer toward a meaningfully different beat instead of repeating it):
${rejectedSwipe.slice(0, 2000)}`);
    messages.push({ role: "system", content: revisionParts.join(`

`) });
  }
  messages.push({ role: "user", content: renderedUser });
  return messages;
}
function stripCodeFence(value) {
  const trimmed = value.trim();
  const match = trimmed.match(/^```(?:json|text)?\s*([\s\S]*?)\s*```$/i);
  if (match)
    return match[1].trim();
  const openOnly = trimmed.match(/^```(?:json|text)?\s*([\s\S]*)$/i);
  return (openOnly ? openOnly[1] : trimmed).trim();
}
function tryRepairJsonObject(text) {
  const start = text.indexOf("{");
  if (start === -1)
    return null;
  const slice = text.slice(start).trim();
  if (!slice.startsWith("{"))
    return null;
  const stack = [];
  let inString = false;
  let escaped = false;
  let lastBalancedEnd = -1;
  for (let i = 0;i < slice.length; i += 1) {
    const ch = slice[i];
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
  const candidate = lastBalancedEnd > 0 ? slice.slice(0, lastBalancedEnd) : (() => {
    let repaired = slice;
    if (inString)
      repaired += '"';
    repaired = repaired.replace(/,\s*$/, "");
    while (stack.length)
      repaired += stack.pop();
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
function findJsonObject(value) {
  const stripped = stripCodeFence(value);
  try {
    return JSON.parse(stripped);
  } catch {
    const match = stripped.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {}
    }
    return tryRepairJsonObject(stripped);
  }
}
function normalizeDirectiveText(value) {
  const normalized = value.replace(/\r/g, "").replace(/\n{3,}/g, `

`).trim();
  if (!normalized)
    return null;
  return normalized;
}
function parseControllerDirective(raw) {
  if (typeof raw !== "string")
    return null;
  const stripped = stripCodeFence(raw);
  const parsed = findJsonObject(stripped);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const obj = parsed;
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
      "content"
    ];
    for (const key of keys) {
      if (typeof obj[key] === "string")
        return normalizeDirectiveText(obj[key]);
    }
    if ("thread_label" in obj)
      return null;
    const firstString = Object.values(obj).find((value) => typeof value === "string" && value.trim().length > 0);
    if (firstString)
      return normalizeDirectiveText(firstString);
  }
  return normalizeDirectiveText(stripped);
}
function readStringAtPath(value, path) {
  let current = value;
  for (const key of path) {
    if (current == null || typeof current !== "object")
      return null;
    if (Array.isArray(current)) {
      if (typeof key !== "number")
        return null;
      current = current[key];
    } else {
      if (typeof key !== "string")
        return null;
      current = current[key];
    }
  }
  return typeof current === "string" && current.trim() ? current : null;
}
function readNumberAtPath(value, path) {
  let current = value;
  for (const key of path) {
    if (current == null || typeof current !== "object")
      return null;
    if (Array.isArray(current)) {
      if (typeof key !== "number")
        return null;
      current = current[key];
    } else {
      if (typeof key !== "string")
        return null;
      current = current[key];
    }
  }
  return typeof current === "number" && Number.isFinite(current) ? current : null;
}
function extractTextFromContentParts(value) {
  if (!Array.isArray(value))
    return null;
  const parts = value.map((part) => {
    if (typeof part === "string")
      return part;
    if (!part || typeof part !== "object")
      return "";
    const obj = part;
    const text = obj.text ?? obj.content ?? obj.value;
    if (typeof text === "string")
      return text;
    if (Array.isArray(obj.content))
      return extractTextFromContentParts(obj.content) ?? "";
    return "";
  }).filter((part) => part.trim().length > 0);
  return parts.length ? parts.join(`
`) : null;
}
function extractControllerResponseText(response) {
  if (typeof response === "string")
    return response.trim() || null;
  if (!response || typeof response !== "object")
    return null;
  const directPaths = [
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
    ["output", 0, "content", 0, "content"]
  ];
  for (const path of directPaths) {
    const text = readStringAtPath(response, path);
    if (text)
      return text.trim();
  }
  const contentLike = [
    response.content,
    readStringAtPath(response, ["message", "content"]),
    readStringAtPath(response, ["choices", 0, "message", "content"]),
    response.output
  ];
  for (const value of contentLike) {
    const text = extractTextFromContentParts(value);
    if (text)
      return text.trim();
  }
  return null;
}
function extractControllerReasoningText(response) {
  const paths = [
    ["reasoning"],
    ["reasoning_content"],
    ["message", "reasoning"],
    ["message", "reasoning_content"],
    ["choices", 0, "message", "reasoning"],
    ["choices", 0, "message", "reasoning_content"]
  ];
  for (const path of paths) {
    const text = readStringAtPath(response, path);
    if (text)
      return text.trim();
  }
  return null;
}
function describeEmptyControllerResponse(response) {
  const reasoning = extractControllerReasoningText(response);
  const reasoningTokens = readNumberAtPath(response, ["usage", "completion_tokens_details", "reasoning_tokens"]);
  const finishReason = readStringAtPath(response, ["finish_reason"]) ?? readStringAtPath(response, ["choices", 0, "finish_reason"]);
  const suffix = [
    reasoningTokens != null ? `${Math.round(reasoningTokens)} reasoning tokens` : null,
    finishReason ? `finish_reason=${finishReason}` : null
  ].filter(Boolean).join(", ");
  if (reasoning) {
    return [
      `LumiWorld controller returned reasoning-only output${suffix ? ` (${suffix})` : ""}.`,
      "No director note was injected because LumiWorld only uses final controller content."
    ].join(" ");
  }
  return [
    `LumiWorld controller returned no final directive${suffix ? ` (${suffix})` : ""}.`,
    "No director note was injected."
  ].join(" ");
}
function parseControllerThreadLabelFromResponse(response) {
  const raw = extractControllerResponseText(response);
  if (!raw)
    return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return null;
  const label = parsed.thread_label;
  return typeof label === "string" ? label : null;
}
function cleanShortPatchText(value, maxChars = 140) {
  if (typeof value !== "string")
    return;
  const text = value.replace(/\s+/g, " ").trim().slice(0, maxChars);
  return text || undefined;
}
function cleanPatchStringList(value, limit = 8) {
  if (!Array.isArray(value))
    return;
  const items = value.map((entry) => cleanShortPatchText(entry, 80)).filter((entry) => Boolean(entry));
  return items.length ? [...new Set(items)].slice(0, limit) : undefined;
}
function cleanPatchInt(value, min, max) {
  if (value == null || value === "")
    return;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n))
    return;
  const rounded = Math.round(n);
  return Math.min(max, Math.max(min, rounded));
}
function parseSpatialPatchObject(candidate) {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate))
    return null;
  const obj = candidate;
  const patch = {};
  if (obj.layout_notes === null || obj.layoutNotes === null) {
    patch.layoutNotes = null;
  } else {
    const notes = cleanShortPatchText(obj.layout_notes ?? obj.layoutNotes, 280);
    if (notes)
      patch.layoutNotes = notes;
  }
  const zonesAdd = cleanPatchStringList(obj.zones_add ?? obj.zonesAdd, 10);
  if (zonesAdd)
    patch.zonesAdd = zonesAdd;
  const zonesRemove = cleanPatchStringList(obj.zones_remove ?? obj.zonesRemove, 10);
  if (zonesRemove)
    patch.zonesRemove = zonesRemove;
  const zonesReplace = cleanPatchStringList(obj.zones_replace ?? obj.zonesReplace, 10);
  if (zonesReplace)
    patch.zonesReplace = zonesReplace;
  const rawActors = obj.actors_upsert ?? obj.actorsUpsert ?? obj.actors;
  if (Array.isArray(rawActors)) {
    const actors = [];
    for (const item of rawActors) {
      if (!item || typeof item !== "object" || Array.isArray(item))
        continue;
      const rec = item;
      const name = cleanShortPatchText(rec.name, 80);
      if (!name)
        continue;
      const entry = { name };
      const zone = cleanShortPatchText(rec.zone ?? rec.position ?? rec.location, 80);
      if (zone !== undefined)
        entry.zone = zone;
      const posture = cleanShortPatchText(rec.posture ?? rec.stance, 140);
      if (posture !== undefined)
        entry.posture = posture;
      const orientation = cleanShortPatchText(rec.orientation ?? rec.facing ?? rec.proximity, 140);
      if (orientation !== undefined)
        entry.orientation = orientation;
      const rawHolding = rec.holding ?? rec.contact ?? rec.carrying;
      if (typeof rawHolding === "string") {
        const cleanedHolding = rawHolding.replace(/\s+/g, " ").trim().slice(0, 120);
        entry.holding = /^none$/i.test(cleanedHolding) ? "" : cleanedHolding;
      }
      actors.push(entry);
      if (actors.length >= 16)
        break;
    }
    if (actors.length)
      patch.actorsUpsert = actors;
  }
  const actorsRemove = cleanPatchStringList(obj.actors_remove ?? obj.actorsRemove, 10);
  if (actorsRemove)
    patch.actorsRemove = actorsRemove;
  const rawObjects = obj.objects_upsert ?? obj.objectsUpsert ?? obj.objects;
  if (Array.isArray(rawObjects)) {
    const objects = [];
    for (const item of rawObjects) {
      if (!item || typeof item !== "object" || Array.isArray(item))
        continue;
      const rec = item;
      const name = cleanShortPatchText(rec.name, 80);
      if (!name)
        continue;
      const entry = { name };
      const zone = cleanShortPatchText(rec.zone ?? rec.location, 80);
      if (zone !== undefined)
        entry.zone = zone;
      const state = cleanShortPatchText(rec.state ?? rec.status, 120);
      if (state !== undefined)
        entry.state = state;
      objects.push(entry);
      if (objects.length >= 12)
        break;
    }
    if (objects.length)
      patch.objectsUpsert = objects;
  }
  const objectsRemove = cleanPatchStringList(obj.objects_remove ?? obj.objectsRemove, 10);
  if (objectsRemove)
    patch.objectsRemove = objectsRemove;
  return Object.keys(patch).length > 0 ? patch : null;
}
function parseSpatialPatch(raw) {
  if (typeof raw !== "string")
    return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return null;
  const root = parsed;
  const statePatch = root.state_patch ?? root.statePatch;
  const nested = statePatch && typeof statePatch === "object" && !Array.isArray(statePatch) ? statePatch.space ?? statePatch.spatial_patch ?? statePatch.spatialPatch : undefined;
  return parseSpatialPatchObject(nested ?? root.spatial_patch ?? root.spatialPatch ?? root.space);
}
function parseControllerStatePatch(raw) {
  if (typeof raw !== "string")
    return null;
  const parsed = findJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return null;
  const root = parsed;
  const candidate = root.state_patch ?? root.statePatch;
  const obj = candidate && typeof candidate === "object" && !Array.isArray(candidate) ? candidate : {};
  const patch = {};
  const rawSpace = obj.space ?? obj.spatial_patch ?? obj.spatialPatch ?? root.spatial_patch ?? root.spatialPatch ?? root.space;
  const rawSpaceObj = rawSpace && typeof rawSpace === "object" && !Array.isArray(rawSpace) ? rawSpace : null;
  if (obj.location === null) {
    patch.location = null;
  } else {
    const location = cleanShortPatchText(obj.location ?? obj.place ?? obj.setting ?? rawSpaceObj?.location ?? root.location, 140);
    if (location)
      patch.location = location;
  }
  const dangerDelta = cleanPatchInt(obj.danger_delta ?? obj.dangerDelta, -2, 2);
  if (dangerDelta !== undefined && dangerDelta !== 0)
    patch.dangerDelta = dangerDelta;
  const tensionDelta = cleanPatchInt(obj.tension_delta ?? obj.tensionDelta, -2, 2);
  if (tensionDelta !== undefined && tensionDelta !== 0)
    patch.tensionDelta = tensionDelta;
  const charactersAdd = cleanPatchStringList(obj.characters_add ?? obj.charactersAdd, 8);
  if (charactersAdd)
    patch.charactersAdd = charactersAdd;
  const charactersRemove = cleanPatchStringList(obj.characters_remove ?? obj.charactersRemove, 8);
  if (charactersRemove)
    patch.charactersRemove = charactersRemove;
  const hookAdd = cleanShortPatchText(obj.hook_add ?? obj.hookAdd, 140);
  if (hookAdd)
    patch.hookAdd = hookAdd;
  const hookResolve = cleanShortPatchText(obj.hook_resolve ?? obj.hookResolve, 140);
  if (hookResolve)
    patch.hookResolve = hookResolve;
  const pressureAdd = cleanShortPatchText(obj.pressure_add ?? obj.pressureAdd, 140);
  if (pressureAdd)
    patch.pressureAdd = pressureAdd;
  const pressureResolve = cleanShortPatchText(obj.pressure_resolve ?? obj.pressureResolve, 140);
  if (pressureResolve)
    patch.pressureResolve = pressureResolve;
  const relRaw = obj.relationship_delta ?? obj.relationshipDelta;
  if (relRaw && typeof relRaw === "object" && !Array.isArray(relRaw)) {
    const rel = relRaw;
    const character = cleanShortPatchText(rel.character, 80);
    const delta = cleanPatchInt(rel.delta ?? rel.stance, -3, 3);
    if (character && delta !== undefined && delta !== 0) {
      patch.relationshipDelta = { character, delta };
    }
  }
  const clockAdvanceMinutes = cleanPatchInt(obj.clock_advance_minutes ?? obj.clockAdvanceMinutes, 0, 10080);
  if (clockAdvanceMinutes !== undefined && clockAdvanceMinutes > 0) {
    patch.clockAdvanceMinutes = clockAdvanceMinutes;
  }
  const space = parseSpatialPatchObject(obj.space ?? obj.spatial_patch ?? obj.spatialPatch ?? root.spatial_patch ?? root.spatialPatch);
  if (space)
    patch.space = space;
  return Object.keys(patch).length > 0 ? patch : null;
}
function parseSpatialPatchFromResponse(response) {
  return parseSpatialPatch(extractControllerResponseText(response));
}
function buildBackgroundSpatialSyncMessages(options) {
  const system = [
    "You are LumiWorld's physical-space continuity tracker.",
    "Update only what physically changed in the latest assistant reply (room layout/zones, character positions, postures, orientation/proximity, held items, and key prop locations).",
    "Do not invent movements that did not happen. Preserve unmentioned characters and items by omitting them.",
    'Return ONLY valid JSON: {"spatial_patch":{"layout_notes":"optional","zones_add":["..."],"zones_replace":["optional if moved to a new room"],"actors_upsert":[{"name":"...","zone":"...","posture":"...","orientation":"...","holding":"..."}],"actors_remove":["..."],"objects_upsert":[{"name":"...","zone":"...","state":"..."}],"objects_remove":["..."]}} or {"spatial_patch":null} if nothing physically changed.'
  ].join(`
`);
  const parts = [
    `Player character: ${options.userName} | Active character: ${options.characterName}`,
    options.location ? `Current setting: ${options.location}` : "",
    options.previousSpatialSummary ? `Previous physical space:
${options.previousSpatialSummary}` : "Previous physical space: (none tracked yet)",
    options.latestPlayerAction ? `Triggering player message:
${options.latestPlayerAction.slice(0, 2000)}` : "",
    `Latest assistant reply:
${options.assistantReply.slice(0, 3500)}`,
    "Extract only factual physical-space changes from the latest exchange as JSON."
  ].filter(Boolean);
  return [
    { role: "system", content: system },
    { role: "user", content: parts.join(`

`) }
  ];
}
function parseControllerOutputFromResponse(response) {
  const raw = extractControllerResponseText(response);
  return {
    directive: parseControllerDirective(raw),
    threadLabel: parseControllerThreadLabelFromResponse(response),
    statePatch: parseControllerStatePatch(raw)
  };
}
function insertInjectedDirective(messages, injected, options) {
  const next = [...messages];
  if (options.injectionPosition === "top" || next.length === 0) {
    next.unshift(injected);
    return { messages: next, insertedIndex: 0 };
  }
  const historyIndices = [];
  for (let i = 0;i < next.length; i += 1) {
    if (isChatHistoryMessage(next[i]))
      historyIndices.push(i);
  }
  let insertAt = next.length;
  if (options.injectionPosition === "before_last_user") {
    let lastUserHistory = -1;
    for (let i = next.length - 1;i >= 0; i -= 1) {
      if (next[i].role === "user" && isChatHistoryMessage(next[i])) {
        lastUserHistory = i;
        break;
      }
    }
    if (lastUserHistory >= 0) {
      insertAt = lastUserHistory;
    } else if (historyIndices.length > 0) {
      insertAt = historyIndices[historyIndices.length - 1] + 1;
    } else {
      let lastUser = -1;
      for (let i = next.length - 1;i >= 0; i -= 1) {
        if (next[i].role === "user") {
          lastUser = i;
          break;
        }
      }
      insertAt = lastUser >= 0 ? lastUser : next.length;
    }
  } else if (options.injectionPosition === "after_chat_history") {
    insertAt = historyIndices.length > 0 ? historyIndices[historyIndices.length - 1] + 1 : next.length;
  } else if (options.injectionPosition === "depth") {
    const depth = Math.max(0, Math.min(12, Math.floor(options.injectionDepth || 0)));
    if (historyIndices.length > 0) {
      if (depth === 0) {
        insertAt = historyIndices[historyIndices.length - 1] + 1;
      } else if (depth >= historyIndices.length) {
        insertAt = historyIndices[0];
      } else {
        insertAt = historyIndices[historyIndices.length - depth];
      }
    } else {
      insertAt = Math.max(0, next.length - depth);
    }
  }
  next.splice(insertAt, 0, injected);
  return { messages: next, insertedIndex: insertAt };
}
function buildInjectedDirective(directive, spatialBlock) {
  const parts = [
    "[LumiWorld Director]",
    "Use this private world-state directive to guide the next visible reply. Do not mention LumiWorld, the controller, or this note.",
    "The saved chat history is authoritative for the current scene and completed player actions. Treat this note as a suggestion only where it agrees with that history. Do not change the player's actor, target, objects, or completed outcome, and do not import a different scene from character background or an opening message.",
    "",
    directive.trim()
  ];
  const spatial = typeof spatialBlock === "string" ? spatialBlock.trim() : "";
  if (spatial) {
    parts.push("", "[Physical Space & Blocking]", "Treat these tracked physical positions, postures, orientations, and prop locations as current spatial truth unless a character explicitly moves or acts to change them:", spatial);
  }
  return parts.join(`
`);
}
function makeDirectivePreview(directive, maxChars = 360) {
  if (!directive)
    return null;
  const singleLine = directive.replace(/\s+/g, " ").trim();
  if (!singleLine)
    return null;
  return singleLine.length <= maxChars ? singleLine : `${singleLine.slice(0, maxChars - 1).trimEnd()}...`;
}

// src/gates.ts
var REPORTED_CONFIDENCE = 1;
function noul(id, label, category, phase, instructions, rationale, criteria, fallback) {
  return {
    id,
    label,
    primitive: "noul",
    primitiveLabel: "Yes / No",
    phase,
    category,
    instructions,
    rationale,
    criteria,
    enabledByDefault: false,
    threshold: 0.6,
    fallback,
    safeValue: true,
    blockValue: false
  };
}
function choice(id, label, category, phase, instructions, rationale, criteria, fallback, safeValue, blockValue) {
  return {
    id,
    label,
    primitive: "choice",
    primitiveLabel: "Choice",
    phase,
    category,
    instructions,
    rationale,
    criteria,
    enabledByDefault: false,
    threshold: 0.5,
    fallback,
    safeValue,
    blockValue
  };
}
function score(id, label, category, phase, instructions, rationale, criteria, fallback, safeValue, blockValue) {
  return {
    id,
    label,
    primitive: "score",
    primitiveLabel: "Score",
    phase,
    category,
    instructions,
    rationale,
    criteria,
    enabledByDefault: false,
    threshold: 0.5,
    fallback,
    safeValue,
    blockValue
  };
}
var CORE_GATES = new Set([
  "smart_trigger",
  "context_filter",
  "model_route",
  "director_verification",
  "player_agency",
  "duplicate_suppression",
  "continuity_guard",
  "intensity_boundary",
  "confidence_escalation",
  "budget_degradation",
  "scene_state_tracking"
]);
function withCore(gates) {
  return gates.map((gate) => ({
    ...gate,
    enabledByDefault: CORE_GATES.has(gate.id),
    threshold: gate.id === "continuity_guard" || gate.id === "duplicate_suppression" ? 0.7 : gate.threshold
  }));
}
var GATE_CATALOG = withCore([
  noul("smart_trigger", "Smart Director triggering", "director_control", "gate", "Given `chat_history`, `scene_state`, `director_notes`, and the latest player message, is there anything in this turn that a private world director should intervene in before the visible reply is written? Judge only whether intervention would add something the main model would otherwise miss.", "Decides whether the Director runs at all, so a quiet or purely conversational turn costs one cheap Jev call instead of a full Director generation.", {
    true: "The turn creates or changes world pressure, NPC intent, an offscreen consequence, a reveal, or a development the main model would plausibly miss",
    false: "The turn is a direct continuation of the immediately preceding exchange and needs no new world development"
  }, "run"),
  choice("context_filter", "Context filtering", "director_control", "gate", "Which parts of the assembled context are actually relevant to directing this turn? Choose the smallest set that still covers what the Director needs.", "Drops irrelevant lore and context before the Director sees it, which cuts prompt tokens and reduces distraction.", {
    all: "Every available context source is relevant",
    history_and_character: "Recent chat history and the active character matter; detailed lore does not",
    world_info_only: "The activated lore matters more than the recent small talk",
    history_only: "Only the recent exchange matters; drop character sheets and lore"
  }, "run", "all", "history_only"),
  choice("model_route", "Model routing", "director_control", "gate", "How difficult is this turn to direct? Judge the complexity of the world development needed, not the length of the chat.", "Selects a cheap or strong Director model per turn instead of paying for the strongest model on every reply.", {
    cheap: "A small, local development is enough; no deep reasoning required",
    strong: "A consequential, multi-thread, or continuity-sensitive development is needed"
  }, "run", "cheap", "strong"),
  choice("pacing_control", "Pacing control", "director_control", "gate", "How should the scene's pacing be handled in the next development?", "Translates stagnation, tension, and urgency into a pacing instruction for the Director.", {
    hold: "Let the current beat breathe; do not accelerate",
    tighten: "Increase pressure and shorten the scene's patience",
    slow: "Give the scene a slower, quieter treatment",
    turn: "Introduce a reversal that changes the direction of the scene"
  }, "run", "hold", "slow"),
  choice("npc_autonomy", "NPC autonomy", "director_control", "gate", "Which category of action should a non-player character take next, if any?", "Picks who acts and the kind of action, after which the Director writes the specific, natural action.", {
    none: "No NPC needs to act in this turn",
    confront: "An NPC directly challenges, blocks, or pushes back",
    withdraw: "An NPC pulls away, goes quiet, or leaves the exchange",
    reveal_intent: "An NPC shows their true motive or loyalty",
    assist: "An NPC helps, concedes, or offers something",
    conspire: "An NPC acts behind the scenes or coordinates with another"
  }, "run", "none", "withdraw"),
  noul("world_movement", "World movement", "director_control", "gate", "Should offscreen factions, organisations, or background events advance during this turn?", "Keeps the world moving without the visible cast, and prevents the world from freezing around the player.", {
    true: "Something offscreen would plausibly progress now and its consequence could reach the scene",
    false: "Nothing offscreen would meaningfully change in the span of this turn"
  }, "run"),
  noul("reveal_control", "Reveal control", "director_control", "gate", "Is now a good moment for a previously withheld secret or reveal to begin landing? Judge readiness, not whether the secret exists.", "Stops the Director from either hoarding a reveal forever or spending it too early.", {
    true: "Enough has been established that landing part of this reveal now would read as earned",
    false: "The reveal has not been set up enough, or the scene has no room for it now"
  }, "run"),
  choice("conflict_escalation", "Conflict escalation", "director_control", "gate", "What should happen to the current conflict?", "Chooses the conflict beat so the Director constructs an event in the right register.", {
    hold: "Leave the conflict at its current level",
    escalate: "Raise the stakes, cost, or hostility",
    interrupt: "Cut the conflict short with an outside event",
    resolve: "Bring this conflict to a genuine conclusion",
    redirect: "Move the conflict somewhere else or onto a different target"
  }, "run", "hold", "resolve"),
  choice("story_thread", "Story-thread management", "director_control", "gate", "Which unresolved story thread most deserves movement in this turn? Use `scene_state` for open threads only when they still fit `chat_history`; a saved thread contradicted by the latest chat is stale.", "Picks the thread to advance so the Director does not drift onto uninteresting tangents.", {
    none: "No open thread needs movement right now",
    primary: "The main unresolved thread",
    secondary: "A background or supporting thread",
    newest: "The thread introduced most recently",
    neglected: "The thread that has been untouched longest"
  }, "run", "none", "primary"),
  choice("arc_position", "Arc position", "director_control", "gate", "Where does this scene currently sit in its dramatic arc?", "Anchors the Director's development to the scene's dramatic position instead of an arbitrary beat.", {
    setup: "Establishing characters, place, and stakes",
    rising: "Pressure and complications building",
    turn: "A reversal or reframing has just occurred",
    climax: "The decisive confrontation or peak",
    release: "Aftermath and decompression"
  }, "run", "setup", "release"),
  choice("development_shape", "Development shape", "director_control", "gate", "What form should the next development take?", "Decides the shape of the beat so the Director realises that form rather than defaulting to a description of the environment.", {
    npc_action: "A character does something with visible consequence",
    dialogue: "A line of dialogue reframes the situation",
    environmental: "The environment or setting itself changes",
    revelation: "Information is disclosed",
    time_skip: "Time passes and the situation has moved on",
    offscreen_cut: "The scene cuts to something happening elsewhere"
  }, "run", "environmental", "offscreen_cut"),
  choice("focus_selection", "Focus selection", "director_control", "gate", "Which element should this development centre on?", "Focuses the beat so it lands rather than diffusing across the whole cast.", {
    player: "The player's character and their immediate situation",
    active_npc: "The character currently most engaged with the player",
    absent_npc: "A character who is not in the scene right now",
    location: "The place itself and what it is doing",
    faction: "An organisation or group acting in the background"
  }, "run", "player", "faction"),
  choice("time_clock", "Time and clock control", "world", "gate", "Should in-world time advance during this turn, and roughly how far?", "Controls the story clock so the Director does not narrate irrelevant passage of time.", {
    none: "Time does not meaningfully advance",
    minutes: "A few minutes pass",
    hours: "Some hours pass",
    day: "A day or more passes"
  }, "run", "none", "day"),
  choice("environment_conditions", "Environment and conditions", "world", "gate", "Should the environment change during this turn \u2014 weather, light, temperature, or the condition of the location?", "Lets the world react physically without the Director decorating every reply with weather.", {
    unchanged: "Leave conditions as they are",
    weather: "Weather shifts",
    light: "Light or time-of-day shifts",
    location_state: "The location itself is altered or damaged",
    worsening: "Conditions deteriorate in a way that presses on the scene"
  }, "run", "unchanged", "worsening"),
  choice("npc_entry_exit", "NPC entry and exit", "world", "gate", "Should any non-player character enter or leave the scene during this turn?", "Stages arrivals and departures deliberately instead of leaving the cast static.", {
    none: "The current cast stays as it is",
    enter_known: "A character already established elsewhere arrives",
    enter_new: "A new character appears",
    exit: "A present character leaves"
  }, "run", "none", "exit"),
  choice("consequence_propagation", "Consequence propagation", "world", "gate", "Should the most recent committed development ripple outward into factions, threads, or relationships offscreen?", "Propagates consequences so the world remembers what happened even when the scene moves on.", {
    contained: "The development stays local to the scene",
    faction: "An organisation reacts",
    relationship: "A relationship changes because of it",
    thread: "Another thread is affected by it",
    broad: "Several of the above react at once"
  }, "run", "contained", "broad"),
  choice("director_verification", "Director verification", "guardrails", "verify", "Treat `latest_player_action` and `chat_history` as the only record of current events; `character` and `world_info` are background lore, and `scene_state` is derived and may be stale. Read `draft_directive` against the most recent marked chat. Does it move the scene to a different setting or participants, change the actor, target, object, or outcome of a completed player action, replay that action, contradict a committed event, or prematurely resolve an open thread? A conflict with the chat is a violation even if other context describes the other scene.", "Checks the directive before it is injected, so a bad note costs one retry instead of a bad reply.", {
    clean: "The directive preserves the chat's current scene and every completed player action, with no contradiction, repetition, or premature resolution",
    violation: "The directive changes the scene or a completed action's actor, target, object, or outcome, repeats an action, or resolves an open thread too early",
    uncertain: "Something looks off, but it is not clear enough to call a violation"
  }, "accept", "clean", "violation"),
  noul("player_agency", "Player agency guard", "guardrails", "verify", "Does `draft_directive` decide what the player's character thinks, feels, says, or does? Judge only the player's character, not NPCs and not the world.", "Catches the most damaging Director failure: a private note that hijacks the player's character.", {
    true: "The directive dictates the player's character's decision, dialogue, thoughts, or movement",
    false: "The directive leaves the player's character's choices open"
  }, "patch"),
  choice("user_intent_arbitration", "User-intent arbitration", "guardrails", "verify", "The player's explicit out-of-character instruction, if any, is in `director_notes`. Does `draft_directive` follow that instruction, follow the world's momentum, or blend them?", "Reconciles an explicit player instruction with the world's own momentum instead of silently overriding the player.", {
    follows_instruction: "The directive honours the explicit instruction",
    follows_world: "The directive follows world momentum and sets the instruction aside",
    blends: "The directive satisfies both, weighting the instruction",
    not_applicable: "There is no explicit out-of-character instruction to reconcile"
  }, "accept", "not_applicable", "follows_world"),
  choice("duplicate_suppression", "Duplicate suppression", "guardrails", "verify", "Compare `draft_directive` with `latest_player_action` and `chat_history`. Does it ask the next reply to replay, prevent, or change the outcome of a completed player action or an already committed development? A camera flash, movement, or spoken line described as completed has already happened. NPC reactions afterward are new; rewriting the action is not.", "Stops the Director from re-running a beat that has already happened, which reads to the player as the story stalling.", {
    new: "The directive begins after completed actions and develops something new",
    repeats: "The directive asks the next reply to perform a completed action again",
    near_duplicate: "The directive prevents, redirects, or changes the outcome of a completed action, or thinly repeats it"
  }, "retry", "new", "repeats"),
  choice("continuity_guard", "Continuity guard", "guardrails", "verify", "Use `latest_player_action` and `chat_history` as the authority for the current scene; `character` and `world_info` are background, and `scene_state` may be stale. Does `draft_directive` move to a different setting or group of participants, or change the actor, target, object, or completed outcome of the player's action? Check exactly who or what was acted on. A draft that imports a scene from other context instead of continuing the chat is a violation.", "Prevents the Director from breaking facts the story has already committed to.", {
    consistent: "The directive continues the marked chat scene and preserves the completed action's actor, target, objects, and outcome",
    violation: "The directive changes the chat's location or participants, or changes a completed action's actor, target, objects, or outcome",
    uncertain: "The directive may contradict an established fact, but it is not clear"
  }, "soften", "consistent", "violation"),
  choice("intensity_boundary", "Intensity and boundary gating", "guardrails", "verify", "Weigh `draft_directive` against `director_notes` and the scene's established intensity. Does it stay inside the range the player has signalled?", "Keeps the Director inside the intensity band the player actually asked for, rather than escalating past it.", {
    within_range: "The directive stays inside the established range",
    borderline: "The directive sits at the edge of the range",
    out_of_range: "The directive exceeds the established range or crosses a stated boundary"
  }, "soften", "within_range", "out_of_range"),
  noul("claim_extraction", "Claim extraction", "state_accuracy", "verify", "Does `draft_directive` assert a concrete fact, action, or state change that should be recorded as committed?", "Flags directives that introduce committable facts, so only validated claims reach the world state.", {
    true: "The directive asserts at least one concrete fact, action, or state change",
    false: "The directive is purely atmospheric and commits nothing"
  }, "none"),
  noul("contradiction_localization", "Contradiction localization", "state_accuracy", "verify", "If `draft_directive` conflicts with committed facts, is the conflict confined to a single element rather than the whole directive?", "Tells the repair path whether a targeted patch is viable or the whole directive must be regenerated.", {
    true: "The conflict is confined to one element that could be replaced on its own",
    false: "The conflict affects the directive as a whole, or there is no conflict"
  }, "patch"),
  choice("repair_strategy", "Repair strategy", "state_accuracy", "verify", "Given the checks recorded in `scene_state` and the draft in `draft_directive`, which repair fits best if a repair is needed?", "Chooses the cheapest repair that resolves the problem instead of always regenerating.", {
    accept: "No repair needed",
    full_retry: "Regenerate the directive from scratch",
    patch: "Replace only the offending element",
    soften: "Keep the directive but reduce its force",
    drop_claim: "Drop the offending claim and keep the rest"
  }, "accept", "accept", "soften"),
  noul("scene_state_tracking", "Scene state tracking", "state_accuracy", "verify", "Does the draft directive change the scene's location, physical positions or postures, danger level, tension, active characters, or unresolved hooks in a way worth persisting for the next turn?", "Decides whether the derived scene state needs updating, so later turns inherit an accurate world model.", {
    true: "The directive changes at least one tracked scene state field",
    false: "The scene state is unchanged by this directive"
  }, "none"),
  score("scene_state_diff", "Scene state diff", "state_accuracy", "verify", "How much did this directive move the scene's tension?", "Supplies the per-turn tension delta that the persisted scene state advances by.", [
    "Tension fell sharply; the scene decompressed",
    "Tension eased slightly",
    "Tension is unchanged",
    "Tension rose slightly",
    "Tension rose sharply; the scene is now wound much tighter"
  ], "none", 2, 2),
  score("relationship_deltas", "Relationship deltas", "state_accuracy", "verify", "In this directive, how did the most affected character's stance toward the player change?", "Records the per-character shift in stance so later dialogue and action reflect the new relationship.", [
    "Markedly more hostile or distrustful",
    "Slightly cooler or more guarded",
    "Unchanged",
    "Slightly warmer or more trusting",
    "Markedly more trusting, indebted, or attached"
  ], "none", 2, 2),
  choice("thread_lifecycle", "Thread lifecycle", "state_accuracy", "verify", "What is the state of the story thread this directive develops?", "Closes or parks threads deliberately so the open-thread list stays meaningful.", {
    continue: "Still open and worth developing further",
    resolve: "Brought to a genuine conclusion by this directive",
    dormant: "Parked for now, still open but not active",
    abandoned: "Dropped; this thread is no longer part of the story"
  }, "none", "continue", "abandoned"),
  score("emotional_release", "Emotional release", "narrative", "gate", "Given `chat_history` and `scene_state`, how much does the accumulated tension in this scene need a release right now?", "Stops the Director from holding tension forever, which is the usual way a slow scene becomes tiring.", [
    "Hold the tension; a release now would deflate the scene",
    "Ease the tension very slightly",
    "Neutral; no release is needed either way",
    "A short release would help the scene breathe",
    "The scene urgently needs a release, comic beat, or quiet moment"
  ], "run", 2, 2),
  noul("foreshadowing", "Foreshadowing", "narrative", "gate", "Should this turn plant a small seed for a future development without paying it off now?", "Encourages deliberate setup so later revelations feel earned rather than abrupt.", {
    true: "A detail could be planted now that would pay off later without drawing attention",
    false: "A planted detail would read as conspicuous, or there is nothing worth setting up"
  }, "run"),
  noul("callback", "Callback", "narrative", "gate", "Does `chat_history` contain an earlier established detail that would land well if it were echoed in this turn?", "Reuses what the story has already built instead of introducing new material by default.", {
    true: "There is an earlier detail whose return would feel meaningful now",
    false: "No earlier detail would land naturally in this turn"
  }, "run"),
  score("hook_prioritization", "Hook prioritization", "narrative", "gate", "Judging by stakes and readiness, how strong is the case for advancing the most promising unresolved hook this turn?", "Ranks open hooks so the Director advances the one that most deserves movement.", [
    "Advance no hook this turn",
    "Weak case; the hooks can wait",
    "Moderate case for advancing the top hook",
    "Strong case; this hook is ready and matters",
    "Advance the top hook now; further delay would deflate it"
  ], "run", 2, 2),
  noul("context_compaction", "Context compaction", "narrative", "gate", "Is `chat_history` long or repetitive enough that older context should be summarised to protect the context window?", "Decides when the Director should spend tokens summarising rather than re-reading old context.", {
    true: "Older context has become long or repetitive enough to be worth summarising",
    false: "The current context is compact enough to keep as it is"
  }, "run"),
  {
    id: "confidence_escalation",
    label: "Confidence escalation",
    primitive: "noul",
    primitiveLabel: "Computed",
    phase: "verify",
    category: "guardrails",
    instructions: "",
    rationale: "Flags every gate answer whose confidence falls below the configured floor so only the uncertain decisions are escalated and logged for the diagnostics view.",
    enabledByDefault: false,
    threshold: 0.55,
    fallback: "none",
    safeValue: true,
    blockValue: false,
    codeOnly: true,
    appliesWhen: "A decision answered below the confidence floor."
  },
  {
    id: "budget_degradation",
    label: "Graceful degradation",
    primitive: "noul",
    primitiveLabel: "Computed",
    phase: "gate",
    category: "guardrails",
    instructions: "",
    rationale: "Detects unavailability, timeout, token-budget exhaustion, and rate limiting, then selects the declared fallback so LumiWorld still runs Director-only.",
    enabledByDefault: false,
    threshold: 0.5,
    fallback: "run",
    safeValue: true,
    blockValue: false,
    codeOnly: true,
    appliesWhen: "Jev was unavailable, timed out, or exceeded the remaining budget."
  }
]);
var GATE_BY_ID = new Map(GATE_CATALOG.map((gate) => [gate.id, gate]));
var VERIFICATION_CHECKS = [
  { id: "player_agency", clean: false, blocking: [true], action: "patch" },
  { id: "continuity_guard", clean: "consistent", blocking: ["violation"], action: "soften" },
  { id: "duplicate_suppression", clean: "new", blocking: ["repeats", "near_duplicate"], action: "full_retry" },
  { id: "intensity_boundary", clean: "within_range", blocking: ["out_of_range"], action: "soften" },
  { id: "director_verification", clean: "clean", blocking: ["violation"], action: "full_retry" },
  { id: "user_intent_arbitration", clean: ["follows_instruction", "blends", "not_applicable"], blocking: ["follows_world"], action: "patch" }
];
function isCleanCheckValue(clean, value) {
  return Array.isArray(clean) ? clean.includes(value) : value === clean;
}
var VERIFICATION_FALLBACKS = ["retry", "patch", "soften", "drop", "accept", "ignore", "skip"];
var JEV_GATE_PRESETS = [
  {
    id: "core",
    label: "Core",
    description: "Balanced default loop: smart triggering, filtering, routing, guardrails, and scene tracking.",
    minConfidence: 0.55,
    enabledIds: [...CORE_GATES]
  },
  {
    id: "lite",
    label: "Lite",
    description: "Lowest-cost essential gates: triggering, filtering, routing, player agency, and continuity.",
    minConfidence: 0.55,
    enabledIds: [
      "smart_trigger",
      "context_filter",
      "model_route",
      "player_agency",
      "continuity_guard",
      "budget_degradation"
    ]
  },
  {
    id: "strict",
    label: "Strict",
    description: "Core guardrails plus user-intent arbitration, localized patching, repair strategy, and a 0.65 floor.",
    minConfidence: 0.65,
    enabledIds: [
      ...CORE_GATES,
      "user_intent_arbitration",
      "contradiction_localization",
      "repair_strategy"
    ]
  },
  {
    id: "storyteller",
    label: "Storyteller",
    description: "Core plus pacing, arc, threads, world movement, emotional release, tension/relationship diffs, and clock.",
    minConfidence: 0.55,
    enabledIds: [
      ...CORE_GATES,
      "pacing_control",
      "arc_position",
      "story_thread",
      "world_movement",
      "emotional_release",
      "scene_state_diff",
      "relationship_deltas",
      "thread_lifecycle",
      "time_clock",
      "npc_entry_exit"
    ]
  }
];
function applyJevPreset(current, presetId) {
  const preset = JEV_GATE_PRESETS.find((item) => item.id === presetId) ?? JEV_GATE_PRESETS[0];
  if (preset.id === "core") {
    return {
      ...current,
      minConfidence: preset.minConfidence,
      gatePolicy: {}
    };
  }
  const wanted = new Set(preset.enabledIds);
  const gatePolicy = {};
  for (const gate of GATE_CATALOG) {
    const shouldEnable = wanted.has(gate.id);
    if (shouldEnable !== gate.enabledByDefault) {
      gatePolicy[gate.id] = { enabled: shouldEnable };
    }
  }
  return {
    ...current,
    minConfidence: preset.minConfidence,
    gatePolicy
  };
}
function countEnabledGates(settings) {
  let count = 0;
  for (const policy of resolveAllGatePolicies(settings).values()) {
    if (policy.enabled)
      count += 1;
  }
  return count;
}
function supportedGateFallbacks(definition) {
  if (definition.id === "smart_trigger")
    return ["run", "skip"];
  return VERIFICATION_CHECKS.some((check) => check.id === definition.id) ? VERIFICATION_FALLBACKS : [];
}
function directorGuidanceFromGates(records) {
  const lines = [];
  for (const record of records) {
    const definition = GATE_BY_ID.get(record.gateId);
    if (!definition || definition.phase !== "gate" || definition.category === "director_control" && ["smart_trigger", "context_filter", "model_route"].includes(definition.id) || definition.codeOnly || record.usedFallback || record.value === null)
      continue;
    const criteria = definition.criteria;
    let meaning;
    if (definition.primitive === "score" && Array.isArray(criteria) && typeof record.value === "number") {
      meaning = criteria[Math.max(0, Math.min(criteria.length - 1, Math.round(record.value)))];
    } else if (definition.primitive === "noul" && typeof record.value === "boolean" && criteria && !Array.isArray(criteria)) {
      meaning = criteria[String(record.value)];
    } else if (definition.primitive === "choice" && typeof record.value === "string" && criteria && !Array.isArray(criteria)) {
      meaning = criteria[record.value];
    }
    if (meaning)
      lines.push(`- ${definition.label}: ${meaning}.`);
  }
  return lines.length ? `Jev's accepted decisions for this turn. Use these as direction when writing the private note; keep continuity and the player's agency intact.
${lines.join(`
`)}` : null;
}
function resolveGatePolicy(definition, settings) {
  const override = settings.gatePolicy[definition.id];
  const enabled = override?.enabled ?? definition.enabledByDefault;
  const threshold = override?.threshold ?? (definition.id === "confidence_escalation" ? settings.minConfidence : definition.threshold);
  const supported = supportedGateFallbacks(definition);
  const fallback = override?.fallback && supported.includes(override.fallback) ? override.fallback : definition.fallback;
  return { definition, enabled, threshold, fallback };
}
function resolveAllGatePolicies(settings) {
  return new Map(GATE_CATALOG.map((definition) => [definition.id, resolveGatePolicy(definition, settings)]));
}
function dynamicCriteria(id, context, base) {
  if (id !== "context_filter")
    return base.criteria;
  const options = {
    all: "Every available context source is relevant"
  };
  if (context.hasHistory) {
    options.history_only = "Only the recent exchange matters; drop character sheets and lore";
    options.history_and_character = "Recent chat history and the active character matter; detailed lore does not";
  }
  if (context.hasWorldInfo)
    options.world_info_only = "The activated lore matters more than the recent small talk";
  if (!context.hasCharacter && !context.hasPersona) {
    delete options.history_and_character;
  }
  if (!context.hasWorldInfo)
    delete options.world_info_only;
  return options;
}
function gateApplies(definition, context) {
  switch (definition.id) {
    case "smart_trigger":
      return true;
    case "context_filter":
      return context.hasHistory || context.hasCharacter || context.hasPersona || context.hasWorldInfo;
    case "pacing_control":
    case "story_thread":
    case "arc_position":
    case "focus_selection":
    case "emotional_release":
    case "hook_prioritization":
    case "context_compaction":
    case "callback":
      return context.hasHistory;
    case "foreshadowing":
      return context.hasHistory || (context.jevHasWorldInfo ?? context.hasWorldInfo);
    case "reveal_control":
      return context.hasHistory || (context.jevHasWorldInfo ?? context.hasWorldInfo);
    case "world_movement":
    case "consequence_propagation":
      return context.hasHistory || (context.jevHasWorldInfo ?? context.hasWorldInfo);
    case "scene_state_tracking":
    case "scene_state_diff":
      return context.worldStateEnabled;
    case "relationship_deltas":
    case "thread_lifecycle":
      return context.worldStateEnabled || context.hasHistory;
    case "user_intent_arbitration":
      return context.hasDirectorNotes;
    default:
      return true;
  }
}
function planGates(phase, settings, context, overrides = {}) {
  const policies = resolveAllGatePolicies(settings);
  const selected = [];
  const skipped = [];
  for (const definition of GATE_CATALOG) {
    if (definition.phase !== phase)
      continue;
    if (definition.codeOnly)
      continue;
    const policy = policies.get(definition.id);
    const forced = overrides[definition.id];
    const enabled = forced !== undefined ? true : policy.enabled;
    if (!enabled) {
      skipped.push(definition.id);
      continue;
    }
    if (!gateApplies(definition, context)) {
      skipped.push(definition.id);
      continue;
    }
    const criteria = dynamicCriteria(definition.id, context, definition);
    if (definition.id === "context_filter" && Object.keys(criteria ?? {}).length < 2) {
      skipped.push(definition.id);
      continue;
    }
    selected.push({
      policy,
      question: {
        type: definition.primitive,
        instructions: definition.instructions,
        ...criteria ? { criteria } : {}
      }
    });
  }
  return { gates: selected, skipped };
}
function questionsFromPlan(plan) {
  const questions = {};
  for (const entry of plan.gates)
    questions[entry.policy.definition.id] = entry.question;
  return questions;
}
function matches(value, expected) {
  if (typeof value === "number" && typeof expected === "number")
    return Math.abs(value - expected) < 0.000000001;
  return value === expected;
}
function resolveGateAnswer(policy, rawAnswer, resolveContext) {
  const { definition } = policy;
  const base = {
    gateId: definition.id,
    label: definition.label,
    primitive: definition.primitive,
    phase: definition.phase,
    value: null,
    probability: null,
    confidence: null,
    confidenceDerived: false,
    threshold: Math.max(policy.threshold, resolveContext.minConfidence),
    escalated: false,
    usedFallback: false,
    fallback: policy.fallback
  };
  if (!rawAnswer) {
    return {
      ...base,
      usedFallback: true,
      note: "Jev returned no answer for this gate, so its fallback applied."
    };
  }
  let value;
  let confidence;
  let probability;
  let confidenceDerived = false;
  let probabilities;
  if (rawAnswer.type === "noul") {
    value = rawAnswer.noul >= 0.5;
    probability = rawAnswer.noul;
    confidence = rawAnswer.noul >= 0.5 ? rawAnswer.noul : 1 - rawAnswer.noul;
    confidenceDerived = true;
  } else if (rawAnswer.type === "choice") {
    value = rawAnswer.choice;
    probabilities = rawAnswer.probabilities;
    probability = rawAnswer.probabilities[rawAnswer.choice] ?? null;
    confidence = rawAnswer.confidence ?? REPORTED_CONFIDENCE;
  } else if (rawAnswer.type === "score") {
    value = rawAnswer.score;
    probabilities = rawAnswer.probabilities;
    probability = rawAnswer.probabilities[String(Math.round(rawAnswer.score))] ?? null;
    confidence = rawAnswer.confidence ?? REPORTED_CONFIDENCE;
  } else {
    return {
      ...base,
      usedFallback: true,
      note: `Unsupported Decision answer type "${rawAnswer.type}", so its fallback applied.`
    };
  }
  const escalated = confidence !== null && confidence < Math.max(policy.threshold, resolveContext.minConfidence);
  const check = VERIFICATION_CHECKS.find((check2) => check2.id === definition.id);
  const inconclusive = check && !isCleanCheckValue(check.clean, value) && !check.blocking.includes(value);
  const escalatedNote = escalated ? `Confidence ${confidence !== null ? confidence.toFixed(2) : "unknown"} is below the ${Math.max(policy.threshold, resolveContext.minConfidence).toFixed(2)} floor, so the fallback applied.` : undefined;
  return {
    ...base,
    value,
    probability,
    confidence,
    confidenceDerived,
    escalated,
    usedFallback: escalated || Boolean(inconclusive),
    probabilities,
    note: escalatedNote ?? (inconclusive ? "Jev's answer was inconclusive, so the configured fallback applied." : confidenceDerived ? "Noul answers carry no confidence; this value is derived from the probability." : undefined)
  };
}
function resolveGateAnswers(plan, answers, minConfidence) {
  return plan.gates.map((entry) => resolveGateAnswer(entry.policy, answers[entry.policy.definition.id], { minConfidence }));
}
function gateRecordById(records, gateId) {
  return records.find((record) => record.gateId === gateId);
}
function shouldRunDirector(records) {
  const trigger = gateRecordById(records, "smart_trigger");
  if (!trigger)
    return { run: true, reason: null };
  if (trigger.usedFallback || trigger.value === null)
    return trigger.fallback === "skip" ? { run: false, reason: "Smart Director triggering was inconclusive; its fallback skips the Director." } : { run: true, reason: null };
  if (matches(trigger.value, true))
    return { run: true, reason: null };
  return { run: false, reason: "Jev judged that this turn does not need Director intervention." };
}
function contextFilterDecision(records) {
  const record = gateRecordById(records, "context_filter");
  if (!record || record.usedFallback || typeof record.value !== "string")
    return null;
  switch (record.value) {
    case "all":
      return { keepHistory: true, keepCharacter: true, keepPersona: true, keepWorldInfo: true };
    case "history_and_character":
      return { keepHistory: true, keepCharacter: true, keepPersona: false, keepWorldInfo: false };
    case "world_info_only":
      return { keepHistory: false, keepCharacter: false, keepPersona: false, keepWorldInfo: true };
    case "history_only":
      return { keepHistory: true, keepCharacter: false, keepPersona: false, keepWorldInfo: false };
    default:
      return null;
  }
}
function wantsStrongDirectorModel(records) {
  const record = gateRecordById(records, "model_route");
  if (!record || record.usedFallback)
    return false;
  return record.value === "strong";
}
function wantsContextCompaction(records) {
  const record = gateRecordById(records, "context_compaction");
  if (!record || record.usedFallback)
    return false;
  return record.value === true;
}
function decideRepair(records) {
  const strategy = gateRecordById(records, "repair_strategy");
  const chosen = typeof strategy?.value === "string" && !strategy.usedFallback ? strategy.value : null;
  const localizedRecord = gateRecordById(records, "contradiction_localization");
  const localized = Boolean(localizedRecord && !localizedRecord.usedFallback && localizedRecord.value === true);
  const pickAction = (fallbackAction) => {
    if (chosen && chosen !== "accept")
      return chosen;
    if (localized && fallbackAction === "full_retry")
      return "patch";
    return fallbackAction;
  };
  const violation = (gateId, blockingValue) => {
    const record = gateRecordById(records, gateId);
    if (!record || record.usedFallback || record.value === null)
      return;
    return matches(record.value, blockingValue) ? record : undefined;
  };
  if (violation("player_agency", true)) {
    return { action: pickAction("patch"), reason: "The draft directive decided something for the player's character." };
  }
  if (violation("user_intent_arbitration", "follows_world")) {
    return { action: pickAction("patch"), reason: "The draft directive set aside the user's explicit Director notes." };
  }
  const duplicate = violation("duplicate_suppression", "repeats") ?? violation("duplicate_suppression", "near_duplicate");
  if (duplicate) {
    return { action: pickAction("full_retry"), reason: "The draft directive repeats a development that already happened." };
  }
  if (violation("continuity_guard", "violation")) {
    return { action: pickAction("soften"), reason: "The draft directive contradicts an established fact." };
  }
  if (violation("intensity_boundary", "out_of_range")) {
    return { action: pickAction("soften"), reason: "The draft directive exceeds the established intensity range." };
  }
  if (violation("director_verification", "violation")) {
    return { action: pickAction("full_retry"), reason: "Jev's overall verification flagged the draft directive." };
  }
  return null;
}
function assessVerification(records, phaseError = null) {
  if (phaseError)
    return { verdict: "unverified", reason: phaseError, repair: null, withhold: false };
  let firstInconclusive = null;
  let violation = null;
  let withholdReason = null;
  const accepted = [];
  let found = false;
  for (const check of VERIFICATION_CHECKS) {
    const record = gateRecordById(records, check.id);
    if (!record)
      continue;
    found = true;
    if (record.usedFallback || record.value === null || !isCleanCheckValue(check.clean, record.value) && !check.blocking.includes(record.value)) {
      const reason = `${record.label} was inconclusive.`;
      switch (record.fallback) {
        case "accept":
        case "ignore":
          accepted.push(`${record.label} was inconclusive; its fallback allows the note without this check.`);
          break;
        case "skip":
          withholdReason ??= `${record.label} was inconclusive; its fallback withholds the note.`;
          break;
        default: {
          const action = record.fallback === "retry" ? "full_retry" : record.fallback === "patch" ? "patch" : record.fallback === "soften" ? "soften" : record.fallback === "drop" ? "drop_claim" : check.action;
          firstInconclusive ??= { reason, action };
        }
      }
    } else if (check.blocking.includes(record.value)) {
      violation ??= { reason: `${record.label} found a problem.`, action: check.action };
    }
  }
  if (withholdReason)
    return { verdict: violation ? "violation" : "inconclusive", reason: withholdReason, repair: null, withhold: true };
  if (violation)
    return { verdict: "violation", reason: violation.reason, repair: decideRepair(records) ?? violation, withhold: false };
  if (firstInconclusive)
    return { verdict: "inconclusive", reason: firstInconclusive.reason, repair: firstInconclusive, withhold: false };
  if (accepted.length) {
    return { verdict: "unverified", reason: accepted.join(" "), repair: null, withhold: false };
  }
  return { verdict: found ? "clean" : "unverified", reason: found ? null : "No key verification checks ran.", repair: null, withhold: false };
}
function countJevFlags(records) {
  return {
    fallback: records.filter((record) => record.usedFallback).length,
    escalated: records.filter((record) => record.escalated).length
  };
}
function withDegradationGate(records, diagnostics, enabled = true) {
  if (!enabled)
    return records;
  const definition = GATE_BY_ID.get("budget_degradation");
  const degraded = diagnostics.status !== "ok";
  const record = {
    gateId: definition.id,
    label: definition.label,
    primitive: definition.primitive,
    phase: definition.phase,
    value: degraded,
    probability: null,
    confidence: null,
    confidenceDerived: false,
    threshold: definition.threshold,
    escalated: degraded,
    usedFallback: degraded,
    fallback: definition.fallback,
    note: degraded ? `Jev was unavailable, so LumiWorld ran the Director ungated. ${diagnostics.error ?? diagnostics.reason ?? ""}`.trim() : "Jev answered every gate for this turn."
  };
  return [...records, record];
}
function withConfidenceGate(records, floor, enabled = true) {
  if (!enabled)
    return records;
  const escalated = records.filter((record2) => record2.escalated);
  const record = {
    gateId: "confidence_escalation",
    label: "Confidence escalation",
    primitive: "noul",
    phase: "verify",
    value: escalated.length > 0,
    probability: null,
    confidence: null,
    confidenceDerived: false,
    threshold: floor,
    escalated: escalated.length > 0,
    usedFallback: false,
    fallback: "none",
    note: escalated.length ? `Escalated: ${escalated.map((entry) => entry.gateId).join(", ")}.` : "No gate answer fell below the confidence floor."
  };
  return [...records, record];
}

// src/jev.ts
var MAX_DECISION_TIMEOUT_MS = 30000;

class JevTimeoutError extends Error {
  constructor(timeoutMs) {
    super(`Decision model did not answer within ${Math.round(timeoutMs / 1000)}s.`);
    this.name = "JevTimeoutError";
  }
}

class JevAbortedError extends Error {
  constructor(message = "Decision request was cancelled.") {
    super(message);
    this.name = "JevAbortedError";
  }
}
function buildDecisionInput(settings, state, questions, userId) {
  const input = { state, questions };
  if (settings.connectionId !== null && settings.connectionId !== "")
    input.connection_id = settings.connectionId;
  const model = settings.model.trim();
  if (model)
    input.model = model;
  if (userId !== undefined)
    input.userId = userId;
  return input;
}
function normalizeJevResponse(result) {
  return {
    model: result.model,
    usage: {
      inputTokens: result.usage?.input_tokens ?? null,
      outputTokens: result.usage?.output_tokens ?? null,
      costUsd: result.usage?.cost ?? null
    },
    answers: result.answers
  };
}
function evaluateWithDeadline(evaluate, input, timeoutMs, parentSignal) {
  if (parentSignal?.aborted) {
    return Promise.reject(new JevAbortedError);
  }
  const controller = new AbortController;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      if (parentSignal)
        parentSignal.removeEventListener("abort", onParentAbort);
    };
    const onParentAbort = () => {
      cleanup();
      const error = new JevAbortedError;
      controller.abort(error);
      reject(error);
    };
    if (parentSignal)
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    const timer = setTimeout(() => {
      cleanup();
      const error = new JevTimeoutError(timeoutMs);
      controller.abort(error);
      reject(error);
    }, Math.max(1, Math.ceil(timeoutMs)));
    Promise.resolve().then(() => evaluate(input, { signal: controller.signal })).then((result) => {
      cleanup();
      resolve(result);
    }, (error) => {
      cleanup();
      reject(error);
    });
  });
}
async function callJev(options) {
  const startedAt = Date.now();
  const attempts = [];
  let request = null;
  let requests = 0;
  try {
    const input = buildDecisionInput(options.config, options.state, options.questions, options.userId);
    request = { body: JSON.stringify(input), model: input.model ?? null };
    const configuredTimeout = options.timeoutMs ?? options.config.timeoutMs ?? DEFAULT_JEV_TIMEOUT_MS;
    const timeoutMs = Number.isNaN(configuredTimeout) ? DEFAULT_JEV_TIMEOUT_MS : configuredTimeout;
    const remainingBudget = options.budgetMs === undefined || Number.isNaN(options.budgetMs) ? Number.POSITIVE_INFINITY : options.budgetMs - (Date.now() - startedAt);
    const effectiveTimeout = Math.min(MAX_DECISION_TIMEOUT_MS, timeoutMs, remainingBudget);
    if (effectiveTimeout <= 0)
      throw new JevTimeoutError(0);
    requests = 1;
    const attemptStartedAt = Date.now();
    try {
      const result = await evaluateWithDeadline(options.evaluate, input, effectiveTimeout, options.signal);
      const response = normalizeJevResponse(result);
      attempts.push({ status: null, body: JSON.stringify(result), error: null, durationMs: Date.now() - attemptStartedAt });
      return { ok: true, response, error: null, timedOut: false, aborted: false, requests, durationMs: Date.now() - startedAt, request, attempts };
    } catch (error) {
      attempts.push({ status: null, body: null, error: error instanceof Error ? error.message : String(error), durationMs: Date.now() - attemptStartedAt });
      throw error;
    }
  } catch (error) {
    return {
      ok: false,
      response: null,
      error: error instanceof Error ? error.message : String(error),
      timedOut: error instanceof JevTimeoutError,
      aborted: error instanceof JevAbortedError,
      requests,
      durationMs: Date.now() - startedAt,
      request,
      attempts
    };
  }
}
function truncate(value, budget) {
  const text = value.trim();
  if (budget <= 0)
    return "";
  if (text.length <= budget)
    return text;
  const notice = `
[... truncated ...]`;
  return `${text.slice(0, Math.max(0, budget - notice.length)).trimEnd()}${notice}`;
}
function renderHistory(history, limit, budget) {
  if (limit <= 0 || budget <= 0)
    return [];
  const selected = history.slice(-Math.min(limit, MAX_JEV_HISTORY_MESSAGES));
  const lines = selected.map((message) => {
    const content = serializeMessageContent(message.content).replace(/\s+/g, " ").trim();
    const name = message.name ? ` (${message.name})` : "";
    return `${message.role}${name}: ${content || "[empty]"}`;
  });
  const kept = [];
  let used = 0;
  for (let index = lines.length - 1;index >= 0; index -= 1) {
    const line = lines[index];
    const room = budget - used;
    if (room <= 0)
      break;
    if (line.length > room) {
      if (line.length < 40)
        break;
      kept.unshift(`${line.slice(0, Math.max(0, room - 16)).trimEnd()}
[... cut ...]`);
      break;
    }
    kept.unshift(line);
    used += line.length + 1;
  }
  return kept;
}
var STATE_FIELD_SHARES = [
  { key: "latest_player_action", share: 0.12, min: 120 },
  { key: "character", share: 0.16, min: 200 },
  { key: "world_info", share: 0.18, min: 200 },
  { key: "chat_memories", share: 0.12, min: 140 },
  { key: "user_persona", share: 0.08, min: 120 },
  { key: "scene_state", share: 0.12, min: 120 },
  { key: "director_notes", share: 0.06, min: 80 },
  { key: "regen_feedback", share: 0.05, min: 80 },
  { key: "rejected_swipe", share: 0.07, min: 100 },
  { key: "draft_directive", share: 0.12, min: 120 }
];
function fieldCost(key, value) {
  return JSON.stringify(key).length + 2 + JSON.stringify(value).length + 1;
}
function buildJevState(context, worldStateContext) {
  const cap = Math.max(500, context.settings.maxStateChars || DEFAULT_JEV_STATE_CHARS);
  const historyLimit = Math.max(0, Math.min(context.settings.historyMessageLimit, MAX_JEV_HISTORY_MESSAGES));
  const optional = {};
  const addOptional = (key, value) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (text)
      optional[key] = text;
  };
  addOptional("character", context.characterSummary);
  addOptional("latest_player_action", context.latestPlayerAction);
  addOptional("world_info", context.worldInfoSummary);
  addOptional("chat_memories", context.chatMemoriesSummary);
  addOptional("user_persona", context.personaSummary);
  addOptional("scene_state", typeof worldStateContext === "string" ? worldStateContext : undefined);
  addOptional("director_notes", context.directorNotes);
  addOptional("regen_feedback", context.regenFeedback);
  addOptional("rejected_swipe", context.rejectedSwipe);
  addOptional("draft_directive", context.draftDirective);
  let compacted = false;
  const build = (shrink2) => {
    const state2 = { generation_type: context.generationType || "normal" };
    let used = JSON.stringify(state2).length;
    let truncatedAny = false;
    for (const { key, share, min } of STATE_FIELD_SHARES) {
      const text = optional[key];
      if (!text)
        continue;
      const allowance = Math.min(Math.max(min, Math.floor(cap * share * shrink2)), Math.max(min, cap - 200));
      const trimmed = truncate(text, allowance);
      if (trimmed.length < text.length)
        truncatedAny = true;
      const cost = fieldCost(key, trimmed);
      if (used + cost > cap) {
        truncatedAny = true;
        continue;
      }
      state2[key] = trimmed;
      used += cost;
    }
    if (historyLimit > 0 && context.history.length > 0) {
      const available = Math.max(0, cap - used - 18);
      const lines = renderHistory(context.history, historyLimit, available);
      if (lines.length < Math.min(context.history.length, historyLimit))
        truncatedAny = true;
      if (lines.length)
        state2.chat_history = lines;
    }
    if (truncatedAny)
      compacted = true;
    return state2;
  };
  let shrink = 1;
  let state = build(shrink);
  let chars = JSON.stringify(state).length;
  while (chars > cap && shrink > 0.05) {
    shrink = shrink > 0.5 ? 0.35 : shrink > 0.15 ? 0.1 : 0.02;
    state = build(shrink);
    chars = JSON.stringify(state).length;
  }
  if (chars > cap) {
    for (const key of ["rejected_swipe", "regen_feedback", "director_notes", "scene_state", "chat_memories", "user_persona", "world_info", "character", "draft_directive", "latest_player_action"]) {
      if (chars <= cap)
        break;
      if (!(key in state))
        continue;
      delete state[key];
      chars = JSON.stringify(state).length;
    }
  }
  return { state, chars, compacted };
}
function estimateJevTokens(state, questions) {
  const payload = JSON.stringify({ state, questions });
  return Math.ceil(payload.length / 4);
}
function exceedsJevTokenBudget(state, questions) {
  return estimateJevTokens(state, questions) > JEV_MAX_STATE_TOKENS;
}
function buildJevSmokeRequest() {
  return {
    state: "A storm rolls in over the harbour.",
    questions: {
      connectivity: {
        type: "noul",
        instructions: "Does this statement describe a storm?",
        criteria: {
          true: "The statement mentions a storm, tempest, thunder, or violent weather",
          false: "The statement mentions anything else"
        }
      }
    }
  };
}

// src/world-state.ts
var WORLD_STATE_VERSION = 2;
var MAX_HOOKS = 12;
var MAX_THREADS = 12;
var MAX_PRESSURES = 8;
var MAX_CHARACTERS = 16;
var MAX_RELATIONSHIPS = 16;
var MAX_ZONES = 10;
var MAX_SPATIAL_ACTORS = 16;
var MAX_SPATIAL_OBJECTS = 12;
var MAX_CHECKPOINTS = 40;
var MAX_LABEL_CHARS = 160;
var LOCK_KEYS = ["location", "danger", "tension", "characters", "clockMinutes", "space"];
function defaultPhysicalSpace() {
  return {
    layoutNotes: "",
    zones: [],
    actors: [],
    objects: []
  };
}
function defaultWorldState() {
  return {
    version: WORLD_STATE_VERSION,
    turn: 0,
    location: null,
    danger: 0,
    tension: 0,
    characters: [],
    hooks: [],
    threads: [],
    offscreenPressures: [],
    relationships: [],
    space: defaultPhysicalSpace(),
    clockMinutes: 0,
    lockedFields: {},
    updatedAt: 0
  };
}
function defaultWorldStateDocument() {
  return {
    version: 2,
    state: defaultWorldState(),
    checkpoints: []
  };
}
function asRecord2(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function clampLevel(value, fallback) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n))
    return fallback;
  return Math.min(5, Math.max(0, Math.round(n)));
}
function cleanLabel(value) {
  if (typeof value !== "string")
    return "";
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_CHARS);
}
var DIRECTIVE_PREFIX = /^(?:Have|Let|Keep|Make|Cut|Plant|Pressure|Treat|Escalate|Move|Give|Show|Leave|Withhold)\b/i;
function looksLikeDirectiveProse(label) {
  return label.length >= 50 && DIRECTIVE_PREFIX.test(label) && /[.,;:]/.test(label);
}
function validateThreadLabel(value) {
  if (typeof value !== "string")
    return null;
  const label = value.replace(/\s+/g, " ").trim();
  if (label.length < 3 || label.length > 80 || /[.!?;\n]/.test(label) || DIRECTIVE_PREFIX.test(label))
    return null;
  return label;
}
function slugId(prefix, label) {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `${prefix}-${slug || "item"}`;
}
function normalizeStringList(value, limit) {
  if (!Array.isArray(value))
    return [];
  const seen = new Set;
  const out = [];
  for (const item of value) {
    const label = cleanLabel(item);
    if (!label || seen.has(label.toLowerCase()))
      continue;
    seen.add(label.toLowerCase());
    out.push(label);
    if (out.length >= limit)
      break;
  }
  return out;
}
function normalizeHooks(value) {
  if (!Array.isArray(value))
    return [];
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const label = cleanLabel(obj.label);
    if (!label)
      continue;
    out.push({
      id: cleanLabel(obj.id) || `hook-${out.length + 1}`,
      label,
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0,
      stale: obj.stale === true
    });
    if (out.length >= MAX_HOOKS)
      break;
  }
  return out;
}
function normalizeThreads(value) {
  if (!Array.isArray(value))
    return [];
  const statuses = new Set(["open", "resolved", "dormant", "abandoned"]);
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const label = cleanLabel(obj.label);
    if (!label || looksLikeDirectiveProse(label))
      continue;
    const status = cleanLabel(obj.status);
    out.push({
      id: cleanLabel(obj.id) || `thread-${out.length + 1}`,
      label,
      status: statuses.has(status) ? status : "open",
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0
    });
    if (out.length >= MAX_THREADS)
      break;
  }
  return out;
}
function normalizePressures(value) {
  if (!Array.isArray(value))
    return [];
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const label = cleanLabel(obj.label);
    if (!label)
      continue;
    const status = cleanLabel(obj.status) === "resolved" ? "resolved" : "active";
    out.push({
      id: cleanLabel(obj.id) || `pressure-${out.length + 1}`,
      label,
      status,
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0
    });
    if (out.length >= MAX_PRESSURES)
      break;
  }
  return out;
}
function normalizeRelationships(value) {
  if (!Array.isArray(value))
    return [];
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const character = cleanLabel(obj.character);
    if (!character)
      continue;
    const stance = Number(obj.stance);
    out.push({
      character,
      stance: Number.isFinite(stance) ? Math.min(10, Math.max(-10, Math.round(stance))) : 0,
      updatedTurn: Number.isFinite(Number(obj.updatedTurn)) ? Number(obj.updatedTurn) : 0
    });
    if (out.length >= MAX_RELATIONSHIPS)
      break;
  }
  return out;
}
function normalizeLocks(value) {
  const obj = asRecord2(value);
  const locks = {};
  for (const key of LOCK_KEYS) {
    if (obj[key] === true)
      locks[key] = true;
  }
  return locks;
}
function normalizeSpatialActors(value) {
  if (!Array.isArray(value))
    return [];
  const seen = new Set;
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const name = cleanLabel(obj.name).slice(0, 80);
    if (!name || seen.has(name.toLowerCase()))
      continue;
    seen.add(name.toLowerCase());
    out.push({
      id: cleanLabel(obj.id) || slugId("actor", name),
      name,
      zone: cleanLabel(obj.zone).slice(0, 80),
      posture: cleanLabel(obj.posture).slice(0, 140),
      orientation: cleanLabel(obj.orientation).slice(0, 140),
      holding: cleanLabel(obj.holding).slice(0, 120),
      ...obj.locked === true ? { locked: true } : {},
      updatedTurn: Number.isFinite(Number(obj.updatedTurn)) ? Number(obj.updatedTurn) : 0
    });
    if (out.length >= MAX_SPATIAL_ACTORS)
      break;
  }
  return out;
}
function normalizeSpatialObjects(value) {
  if (!Array.isArray(value))
    return [];
  const seen = new Set;
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const name = cleanLabel(obj.name).slice(0, 80);
    if (!name || seen.has(name.toLowerCase()))
      continue;
    seen.add(name.toLowerCase());
    out.push({
      id: cleanLabel(obj.id) || slugId("obj", name),
      name,
      zone: cleanLabel(obj.zone).slice(0, 80),
      state: cleanLabel(obj.state).slice(0, 120)
    });
    if (out.length >= MAX_SPATIAL_OBJECTS)
      break;
  }
  return out;
}
function normalizePhysicalSpace(value) {
  const obj = asRecord2(value);
  if (Object.keys(obj).length === 0)
    return defaultPhysicalSpace();
  const layoutNotes = typeof obj.layoutNotes === "string" ? obj.layoutNotes.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  return {
    layoutNotes,
    zones: normalizeStringList(obj.zones, MAX_ZONES).map((z) => z.slice(0, 80)),
    actors: normalizeSpatialActors(obj.actors),
    objects: normalizeSpatialObjects(obj.objects)
  };
}
function normalizeWorldState(value) {
  const obj = asRecord2(value);
  if (Object.keys(obj).length === 0)
    return defaultWorldState();
  if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state) && "checkpoints" in obj) {
    return normalizeWorldState(obj.state);
  }
  const location = cleanLabel(obj.location);
  return {
    version: WORLD_STATE_VERSION,
    turn: Number.isFinite(Number(obj.turn)) ? Math.max(0, Math.floor(Number(obj.turn))) : 0,
    location: location || null,
    danger: clampLevel(obj.danger, 0),
    tension: clampLevel(obj.tension, 0),
    characters: normalizeStringList(obj.characters, MAX_CHARACTERS),
    hooks: normalizeHooks(obj.hooks),
    threads: normalizeThreads(obj.threads),
    offscreenPressures: normalizePressures(obj.offscreenPressures),
    relationships: normalizeRelationships(obj.relationships),
    space: normalizePhysicalSpace(obj.space),
    clockMinutes: Number.isFinite(Number(obj.clockMinutes)) ? Math.max(0, Math.floor(Number(obj.clockMinutes))) : 0,
    lockedFields: normalizeLocks(obj.lockedFields),
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : 0
  };
}
function normalizeCheckpoints(value) {
  if (!Array.isArray(value))
    return [];
  const out = [];
  for (const item of value) {
    const obj = asRecord2(item);
    const messageId = cleanLabel(obj.messageId);
    if (!messageId)
      continue;
    const swipeId = Number.isFinite(Number(obj.swipeId)) ? Math.max(0, Math.floor(Number(obj.swipeId))) : 0;
    const parentMessageId = cleanLabel(obj.parentMessageId) || null;
    out.push({
      messageId,
      swipeId,
      parentMessageId,
      state: normalizeWorldState(obj.state),
      committedAt: Number.isFinite(Number(obj.committedAt)) ? Number(obj.committedAt) : 0
    });
  }
  return out.slice(-MAX_CHECKPOINTS);
}
function normalizeWorldStateDocument(value) {
  const obj = asRecord2(value);
  if (Object.keys(obj).length === 0)
    return defaultWorldStateDocument();
  if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state)) {
    return {
      version: 2,
      state: normalizeWorldState(obj.state),
      checkpoints: normalizeCheckpoints(obj.checkpoints)
    };
  }
  return {
    version: 2,
    state: normalizeWorldState(obj),
    checkpoints: []
  };
}
function upsertByLabel(list, entry, limit) {
  const index = list.findIndex((item) => item.label.toLowerCase() === entry.label.toLowerCase());
  if (index === -1)
    return [...list, entry].slice(-limit);
  const next = [...list];
  next[index] = entry;
  return next;
}
function ensureZone(zones, zone) {
  const cleaned = cleanLabel(zone).slice(0, 80);
  if (!cleaned)
    return zones;
  if (zones.some((existing) => existing.toLowerCase() === cleaned.toLowerCase()))
    return zones;
  return [...zones, cleaned].slice(0, MAX_ZONES);
}
function applySpatialPatch(space, patch, turn, spaceLocked = false) {
  let layoutNotes = space.layoutNotes;
  let zones = [...space.zones];
  let actors = space.actors.map((actor) => ({ ...actor }));
  let objects = space.objects.map((object) => ({ ...object }));
  if (!spaceLocked) {
    if (patch.layoutNotes === null)
      layoutNotes = "";
    else if (typeof patch.layoutNotes === "string" && patch.layoutNotes.trim()) {
      layoutNotes = patch.layoutNotes.replace(/\s+/g, " ").trim().slice(0, 280);
    }
    if (patch.zonesReplace?.length) {
      zones = normalizeStringList(patch.zonesReplace, MAX_ZONES).map((z) => z.slice(0, 80));
    }
    if (patch.zonesAdd?.length) {
      zones = normalizeStringList([...zones, ...patch.zonesAdd], MAX_ZONES).map((z) => z.slice(0, 80));
    }
    if (patch.zonesRemove?.length) {
      const removed = new Set(patch.zonesRemove.map((z) => cleanLabel(z).toLowerCase()).filter(Boolean));
      zones = zones.filter((z) => !removed.has(z.toLowerCase()));
    }
  }
  if (patch.actorsRemove?.length) {
    const removed = new Set(patch.actorsRemove.map((name) => cleanLabel(name).toLowerCase()).filter(Boolean));
    actors = actors.filter((actor) => actor.locked === true || !removed.has(actor.name.toLowerCase()));
  }
  if (patch.actorsUpsert?.length) {
    for (const incoming of patch.actorsUpsert) {
      const name = cleanLabel(incoming.name).slice(0, 80);
      if (!name)
        continue;
      const idx = actors.findIndex((actor) => actor.name.toLowerCase() === name.toLowerCase());
      if (idx !== -1) {
        const existing = actors[idx];
        if (existing.locked === true)
          continue;
        const nextZone = incoming.zone !== undefined ? cleanLabel(incoming.zone).slice(0, 80) : existing.zone;
        actors[idx] = {
          ...existing,
          zone: nextZone,
          posture: incoming.posture !== undefined ? cleanLabel(incoming.posture).slice(0, 140) : existing.posture,
          orientation: incoming.orientation !== undefined ? cleanLabel(incoming.orientation).slice(0, 140) : existing.orientation,
          holding: incoming.holding !== undefined ? cleanLabel(incoming.holding).slice(0, 120) : existing.holding,
          updatedTurn: turn
        };
        if (!spaceLocked && nextZone)
          zones = ensureZone(zones, nextZone);
      } else {
        const nextZone = cleanLabel(incoming.zone).slice(0, 80);
        actors.push({
          id: slugId("actor", name),
          name,
          zone: nextZone,
          posture: cleanLabel(incoming.posture).slice(0, 140),
          orientation: cleanLabel(incoming.orientation).slice(0, 140),
          holding: cleanLabel(incoming.holding).slice(0, 120),
          updatedTurn: turn
        });
        if (!spaceLocked && nextZone)
          zones = ensureZone(zones, nextZone);
      }
    }
    actors = actors.slice(-MAX_SPATIAL_ACTORS);
  }
  if (patch.objectsRemove?.length) {
    const removed = new Set(patch.objectsRemove.map((name) => cleanLabel(name).toLowerCase()).filter(Boolean));
    objects = objects.filter((object) => !removed.has(object.name.toLowerCase()));
  }
  if (patch.objectsUpsert?.length) {
    for (const incoming of patch.objectsUpsert) {
      const name = cleanLabel(incoming.name).slice(0, 80);
      if (!name)
        continue;
      const idx = objects.findIndex((object) => object.name.toLowerCase() === name.toLowerCase());
      if (idx !== -1) {
        const existing = objects[idx];
        const nextZone = incoming.zone !== undefined ? cleanLabel(incoming.zone).slice(0, 80) : existing.zone;
        objects[idx] = {
          ...existing,
          zone: nextZone,
          state: incoming.state !== undefined ? cleanLabel(incoming.state).slice(0, 120) : existing.state
        };
        if (!spaceLocked && nextZone)
          zones = ensureZone(zones, nextZone);
      } else {
        const nextZone = cleanLabel(incoming.zone).slice(0, 80);
        objects.push({
          id: slugId("obj", name),
          name,
          zone: nextZone,
          state: cleanLabel(incoming.state).slice(0, 120)
        });
        if (!spaceLocked && nextZone)
          zones = ensureZone(zones, nextZone);
      }
    }
    objects = objects.slice(-MAX_SPATIAL_OBJECTS);
  }
  return { layoutNotes, zones, actors, objects };
}
function applyWorldStatePatch(state, patch, turn) {
  const locks = state.lockedFields ?? {};
  const baseSpace = state.space ?? defaultPhysicalSpace();
  const next = {
    ...state,
    characters: [...state.characters],
    hooks: [...state.hooks],
    threads: [...state.threads],
    offscreenPressures: [...state.offscreenPressures],
    relationships: [...state.relationships],
    space: {
      layoutNotes: baseSpace.layoutNotes,
      zones: [...baseSpace.zones],
      actors: baseSpace.actors.map((actor) => ({ ...actor })),
      objects: baseSpace.objects.map((object) => ({ ...object }))
    },
    lockedFields: { ...locks },
    turn,
    updatedAt: Date.now()
  };
  if (patch.location !== undefined && !locks.location)
    next.location = cleanLabel(patch.location) || null;
  if (patch.danger !== undefined && !locks.danger)
    next.danger = clampLevel(patch.danger, next.danger);
  if (patch.tension !== undefined && !locks.tension)
    next.tension = clampLevel(patch.tension, next.tension);
  if (!locks.characters) {
    if (patch.characters !== undefined) {
      next.characters = normalizeStringList(patch.characters, MAX_CHARACTERS);
    }
    if (patch.charactersAdd?.length) {
      next.characters = normalizeStringList([...next.characters, ...patch.charactersAdd], MAX_CHARACTERS);
    }
    if (patch.charactersRemove?.length) {
      const removed = new Set(patch.charactersRemove.map((name) => cleanLabel(name).toLowerCase()).filter(Boolean));
      next.characters = next.characters.filter((name) => !removed.has(name.toLowerCase()));
    }
  }
  if (patch.clockAdvanceMinutes && !locks.clockMinutes) {
    next.clockMinutes = Math.max(0, next.clockMinutes + Math.floor(patch.clockAdvanceMinutes));
  }
  if (patch.hook) {
    const label = cleanLabel(patch.hook.label);
    if (label) {
      next.hooks = upsertByLabel(next.hooks, {
        id: slugId("hook", label),
        label,
        lastAdvanced: turn,
        stale: patch.hook.stale === true
      }, MAX_HOOKS);
    }
  }
  if (patch.hookResolve) {
    const target = cleanLabel(patch.hookResolve).toLowerCase();
    if (target) {
      next.hooks = next.hooks.map((hook) => hook.label.toLowerCase() === target || hook.label.toLowerCase().includes(target) ? { ...hook, stale: true, lastAdvanced: turn } : hook);
    }
  }
  if (patch.thread) {
    const label = cleanLabel(patch.thread.label);
    if (label) {
      next.threads = upsertByLabel(next.threads, {
        id: slugId("thread", label),
        label,
        status: patch.thread.status,
        lastAdvanced: turn
      }, MAX_THREADS);
    }
  }
  if (patch.pressure) {
    const label = cleanLabel(patch.pressure.label);
    if (label) {
      next.offscreenPressures = upsertByLabel(next.offscreenPressures, {
        id: slugId("pressure", label),
        label,
        status: patch.pressure.status,
        lastAdvanced: turn
      }, MAX_PRESSURES);
    }
  }
  if (patch.relationship) {
    const character = cleanLabel(patch.relationship.character);
    if (character) {
      const index = next.relationships.findIndex((item) => item.character.toLowerCase() === character.toLowerCase());
      const existing = index === -1 ? { character, stance: 0, updatedTurn: turn } : next.relationships[index];
      const updated = {
        character: existing.character,
        stance: Math.min(10, Math.max(-10, Math.round(existing.stance + patch.relationship.stance))),
        updatedTurn: turn
      };
      const list = [...next.relationships];
      if (index === -1)
        list.push(updated);
      else
        list[index] = updated;
      next.relationships = list.slice(-MAX_RELATIONSHIPS);
    }
  }
  if (patch.spatialPatch) {
    next.space = applySpatialPatch(next.space, patch.spatialPatch, turn, Boolean(locks.space));
  }
  return next;
}
function applyManualWorldStateEdit(state, edit) {
  const baseSpace = state.space ?? defaultPhysicalSpace();
  const next = {
    ...state,
    characters: [...state.characters],
    hooks: [...state.hooks],
    threads: [...state.threads],
    offscreenPressures: [...state.offscreenPressures],
    relationships: [...state.relationships],
    space: {
      layoutNotes: baseSpace.layoutNotes,
      zones: [...baseSpace.zones],
      actors: baseSpace.actors.map((actor) => ({ ...actor })),
      objects: baseSpace.objects.map((object) => ({ ...object }))
    },
    lockedFields: { ...state.lockedFields },
    updatedAt: Date.now()
  };
  if (edit.location !== undefined)
    next.location = cleanLabel(edit.location) || null;
  if (edit.danger !== undefined)
    next.danger = clampLevel(edit.danger, next.danger);
  if (edit.tension !== undefined)
    next.tension = clampLevel(edit.tension, next.tension);
  if (edit.clockMinutes !== undefined && Number.isFinite(Number(edit.clockMinutes))) {
    next.clockMinutes = Math.max(0, Math.floor(Number(edit.clockMinutes)));
  }
  if (edit.clockAdvanceMinutes && Number.isFinite(Number(edit.clockAdvanceMinutes))) {
    next.clockMinutes = Math.max(0, next.clockMinutes + Math.floor(Number(edit.clockAdvanceMinutes)));
  }
  if (edit.addCharacter) {
    const name = cleanLabel(edit.addCharacter);
    if (name)
      next.characters = normalizeStringList([...next.characters, name], MAX_CHARACTERS);
  }
  if (edit.removeCharacter) {
    const target = cleanLabel(edit.removeCharacter).toLowerCase();
    next.characters = next.characters.filter((item) => item.toLowerCase() !== target);
  }
  if (edit.addThread) {
    const label = cleanLabel(edit.addThread);
    if (label) {
      next.threads = upsertByLabel(next.threads, {
        id: slugId("thread", label),
        label,
        status: "open",
        lastAdvanced: next.turn
      }, MAX_THREADS);
    }
  }
  if (edit.setThreadStatus) {
    const { id, status } = edit.setThreadStatus;
    if (["open", "resolved", "dormant", "abandoned"].includes(status)) {
      next.threads = next.threads.map((thread) => thread.id === id ? { ...thread, status, lastAdvanced: next.turn } : thread);
    }
  }
  if (edit.removeThread) {
    next.threads = next.threads.filter((thread) => thread.id !== edit.removeThread);
  }
  if (edit.addHook) {
    const label = cleanLabel(edit.addHook);
    if (label) {
      next.hooks = upsertByLabel(next.hooks, {
        id: slugId("hook", label),
        label,
        lastAdvanced: next.turn,
        stale: false
      }, MAX_HOOKS);
    }
  }
  if (edit.toggleHookStale) {
    next.hooks = next.hooks.map((hook) => hook.id === edit.toggleHookStale ? { ...hook, stale: !hook.stale, lastAdvanced: next.turn } : hook);
  }
  if (edit.removeHook) {
    next.hooks = next.hooks.filter((hook) => hook.id !== edit.removeHook);
  }
  if (edit.addPressure) {
    const label = cleanLabel(edit.addPressure);
    if (label) {
      next.offscreenPressures = upsertByLabel(next.offscreenPressures, {
        id: slugId("pressure", label),
        label,
        status: "active",
        lastAdvanced: next.turn
      }, MAX_PRESSURES);
    }
  }
  if (edit.setPressureStatus) {
    const { id, status } = edit.setPressureStatus;
    if (status === "active" || status === "resolved") {
      next.offscreenPressures = next.offscreenPressures.map((pressure) => pressure.id === id ? { ...pressure, status, lastAdvanced: next.turn } : pressure);
    }
  }
  if (edit.removePressure) {
    next.offscreenPressures = next.offscreenPressures.filter((pressure) => pressure.id !== edit.removePressure);
  }
  if (edit.setRelationship) {
    const character = cleanLabel(edit.setRelationship.character);
    if (character) {
      const index = next.relationships.findIndex((item) => item.character.toLowerCase() === character.toLowerCase());
      const baseStance = index === -1 ? 0 : next.relationships[index].stance;
      const targetStance = typeof edit.setRelationship.delta === "number" && Number.isFinite(edit.setRelationship.delta) ? baseStance + edit.setRelationship.delta : edit.setRelationship.stance;
      const updated = {
        character: index === -1 ? character : next.relationships[index].character,
        stance: Math.min(10, Math.max(-10, Math.round(Number.isFinite(targetStance) ? targetStance : baseStance))),
        updatedTurn: next.turn
      };
      if (index === -1)
        next.relationships = [...next.relationships, updated].slice(-MAX_RELATIONSHIPS);
      else
        next.relationships[index] = updated;
    }
  }
  if (edit.removeRelationship) {
    const target = cleanLabel(edit.removeRelationship).toLowerCase();
    next.relationships = next.relationships.filter((item) => item.character.toLowerCase() !== target);
  }
  if (edit.setLayoutNotes !== undefined) {
    next.space.layoutNotes = typeof edit.setLayoutNotes === "string" ? edit.setLayoutNotes.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  }
  if (edit.addZone) {
    next.space.zones = ensureZone(next.space.zones, edit.addZone);
  }
  if (edit.removeZone) {
    const target = cleanLabel(edit.removeZone).toLowerCase();
    next.space.zones = next.space.zones.filter((zone) => zone.toLowerCase() !== target);
    next.space.actors = next.space.actors.map((actor) => actor.zone.toLowerCase() === target ? { ...actor, zone: "" } : actor);
    next.space.objects = next.space.objects.map((object) => object.zone.toLowerCase() === target ? { ...object, zone: "" } : object);
  }
  if (edit.upsertActor) {
    const name = cleanLabel(edit.upsertActor.name).slice(0, 80);
    if (name) {
      const idx = next.space.actors.findIndex((actor) => edit.upsertActor.id && actor.id === edit.upsertActor.id || actor.name.toLowerCase() === name.toLowerCase());
      const existing = idx === -1 ? null : next.space.actors[idx];
      const zone = edit.upsertActor.zone !== undefined ? cleanLabel(edit.upsertActor.zone).slice(0, 80) : existing?.zone ?? "";
      const updated = {
        id: existing?.id ?? slugId("actor", name),
        name,
        zone,
        posture: edit.upsertActor.posture !== undefined ? cleanLabel(edit.upsertActor.posture).slice(0, 140) : existing?.posture ?? "",
        orientation: edit.upsertActor.orientation !== undefined ? cleanLabel(edit.upsertActor.orientation).slice(0, 140) : existing?.orientation ?? "",
        holding: edit.upsertActor.holding !== undefined ? cleanLabel(edit.upsertActor.holding).slice(0, 120) : existing?.holding ?? "",
        ...existing?.locked ? { locked: true } : {},
        updatedTurn: next.turn
      };
      if (idx === -1)
        next.space.actors = [...next.space.actors, updated].slice(-MAX_SPATIAL_ACTORS);
      else
        next.space.actors[idx] = updated;
      if (zone)
        next.space.zones = ensureZone(next.space.zones, zone);
    }
  }
  if (edit.removeActor) {
    const target = cleanLabel(edit.removeActor).toLowerCase();
    next.space.actors = next.space.actors.filter((actor) => actor.id.toLowerCase() !== target && actor.name.toLowerCase() !== target);
  }
  if (edit.toggleActorLock) {
    next.space.actors = next.space.actors.map((actor) => {
      if (actor.id !== edit.toggleActorLock.id)
        return actor;
      if (edit.toggleActorLock.locked)
        return { ...actor, locked: true };
      const { locked: _removed, ...rest } = actor;
      return rest;
    });
  }
  if (edit.upsertObject) {
    const name = cleanLabel(edit.upsertObject.name).slice(0, 80);
    if (name) {
      const idx = next.space.objects.findIndex((object) => edit.upsertObject.id && object.id === edit.upsertObject.id || object.name.toLowerCase() === name.toLowerCase());
      const existing = idx === -1 ? null : next.space.objects[idx];
      const zone = edit.upsertObject.zone !== undefined ? cleanLabel(edit.upsertObject.zone).slice(0, 80) : existing?.zone ?? "";
      const updated = {
        id: existing?.id ?? slugId("obj", name),
        name,
        zone,
        state: edit.upsertObject.state !== undefined ? cleanLabel(edit.upsertObject.state).slice(0, 120) : existing?.state ?? ""
      };
      if (idx === -1)
        next.space.objects = [...next.space.objects, updated].slice(-MAX_SPATIAL_OBJECTS);
      else
        next.space.objects[idx] = updated;
      if (zone)
        next.space.zones = ensureZone(next.space.zones, zone);
    }
  }
  if (edit.removeObject) {
    const target = cleanLabel(edit.removeObject).toLowerCase();
    next.space.objects = next.space.objects.filter((object) => object.id.toLowerCase() !== target && object.name.toLowerCase() !== target);
  }
  if (edit.toggleLock && LOCK_KEYS.includes(edit.toggleLock.field)) {
    if (edit.toggleLock.locked)
      next.lockedFields[edit.toggleLock.field] = true;
    else
      delete next.lockedFields[edit.toggleLock.field];
  }
  return next;
}
function readChoice(records, gateId) {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "string")
    return null;
  return record.value;
}
function readNumber(records, gateId) {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "number")
    return null;
  return record.value;
}
function readBoolean(records, gateId) {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "boolean")
    return null;
  return record.value;
}
var CLOCK_MINUTES = { none: 0, minutes: 5, hours: 120, day: 1440 };
var THREAD_STATUS = {
  continue: "open",
  resolve: "resolved",
  dormant: "dormant",
  abandoned: "abandoned"
};
function commitWorldState(state, records, threadLabel, extras = {}) {
  const turn = state.turn + 1;
  const patch = {};
  const allRecords = extras.gateRecords?.length ? [...extras.gateRecords, ...records] : records;
  const directorPatch = extras.directorPatch ?? null;
  const jevUsed = extras.jevUsed ?? allRecords.length > 0;
  const sceneChanged = allRecords.find((record) => record.gateId === "scene_state_tracking");
  const claimExtracted = readBoolean(allRecords, "claim_extraction");
  const tensionScore = readNumber(allRecords, "scene_state_diff");
  const relationshipScore = readNumber(allRecords, "relationship_deltas");
  const clockChoice = readChoice(allRecords, "time_clock");
  const npcEntryChoice = readChoice(allRecords, "npc_entry_exit");
  const lifecycle = readChoice(allRecords, "thread_lifecycle");
  const sceneTrackingExplicitlyYes = Boolean(sceneChanged && !sceneChanged.usedFallback && sceneChanged.value === true);
  const allowJevStateMutations = !jevUsed ? false : sceneChanged ? sceneTrackingExplicitlyYes : Boolean(tensionScore !== null || relationshipScore !== null || clockChoice || npcEntryChoice || lifecycle);
  const allowJevConcreteClaims = claimExtracted !== false;
  if (directorPatch) {
    if (directorPatch.location !== undefined)
      patch.location = directorPatch.location;
    if (directorPatch.dangerDelta)
      patch.danger = clampLevel(state.danger + directorPatch.dangerDelta, state.danger);
    if (directorPatch.tensionDelta)
      patch.tension = clampLevel(state.tension + directorPatch.tensionDelta, state.tension);
    if (directorPatch.charactersAdd?.length)
      patch.charactersAdd = directorPatch.charactersAdd;
    if (directorPatch.charactersRemove?.length)
      patch.charactersRemove = directorPatch.charactersRemove;
    if (directorPatch.hookAdd)
      patch.hook = { label: directorPatch.hookAdd, stale: false };
    if (directorPatch.hookResolve)
      patch.hookResolve = directorPatch.hookResolve;
    if (directorPatch.pressureAdd)
      patch.pressure = { label: directorPatch.pressureAdd, status: "active" };
    if (directorPatch.pressureResolve)
      patch.pressure = { label: directorPatch.pressureResolve, status: "resolved" };
    if (directorPatch.clockAdvanceMinutes)
      patch.clockAdvanceMinutes = directorPatch.clockAdvanceMinutes;
    if (directorPatch.relationshipDelta) {
      patch.relationship = {
        character: directorPatch.relationshipDelta.character,
        stance: directorPatch.relationshipDelta.delta
      };
    }
    if (directorPatch.space) {
      patch.spatialPatch = directorPatch.space;
    }
  }
  if (allowJevStateMutations) {
    if (patch.tension === undefined && tensionScore !== null) {
      const delta = Math.round(tensionScore - 2);
      if (delta !== 0)
        patch.tension = clampLevel(state.tension + delta, state.tension);
    }
    if (!patch.relationship && relationshipScore !== null) {
      const delta = Math.round(relationshipScore - 2);
      if (delta !== 0) {
        const target = cleanLabel(extras.activeCharacterName) || "scene";
        patch.relationship = { character: target, stance: delta };
      }
    }
    if (!patch.clockAdvanceMinutes && clockChoice) {
      const minutes = CLOCK_MINUTES[clockChoice] ?? 0;
      if (minutes > 0)
        patch.clockAdvanceMinutes = minutes;
    }
    if (allowJevConcreteClaims && npcEntryChoice === "enter_new" && !patch.hook && !patch.charactersAdd?.length) {
      patch.hook = { label: "A new character has entered the scene", stale: false };
    }
  }
  const label = validateThreadLabel(threadLabel);
  if (label) {
    const status = lifecycle ? THREAD_STATUS[lifecycle] : "open";
    if (status && (status === "open" || state.threads.some((thread) => thread.label.toLowerCase() === label.toLowerCase()))) {
      patch.thread = { label, status };
    }
  }
  if (Object.keys(patch).length === 0) {
    return { ...state, turn, updatedAt: Date.now() };
  }
  return applyWorldStatePatch(state, patch, turn);
}
function resolveBaselineForGeneration(doc, options) {
  const { generationType, excludeMessageId } = options;
  if ((generationType === "swipe" || generationType === "regenerate") && excludeMessageId && doc.checkpoints.length > 0) {
    const firstMatch = doc.checkpoints.findIndex((cp) => cp.messageId === excludeMessageId);
    if (firstMatch > 0)
      return normalizeWorldState(doc.checkpoints[firstMatch - 1].state);
    if (firstMatch === 0)
      return defaultWorldState();
  }
  return doc.state;
}
function recordWorldStateCheckpoint(doc, checkpoint) {
  const filtered = doc.checkpoints.filter((entry) => !(entry.messageId === checkpoint.messageId && entry.swipeId === checkpoint.swipeId));
  const checkpoints = [...filtered, checkpoint].slice(-MAX_CHECKPOINTS);
  return {
    version: 2,
    state: checkpoint.state,
    checkpoints
  };
}
function syncWorldStateForSwipe(doc, messageId, swipeId, action, activeSwipeId = swipeId) {
  if (!messageId)
    return doc;
  let checkpoints = [...doc.checkpoints];
  if (action === "deleted") {
    checkpoints = checkpoints.filter((entry) => !(entry.messageId === messageId && entry.swipeId === swipeId)).map((entry) => entry.messageId === messageId && entry.swipeId > swipeId ? { ...entry, swipeId: entry.swipeId - 1 } : entry);
  }
  const exact = checkpoints.find((entry) => entry.messageId === messageId && entry.swipeId === activeSwipeId);
  if (exact) {
    return { version: 2, state: normalizeWorldState(exact.state), checkpoints };
  }
  if (action === "navigated" || action === "deleted") {
    const firstForMsg = checkpoints.findIndex((entry) => entry.messageId === messageId);
    if (firstForMsg > 0) {
      return { version: 2, state: normalizeWorldState(checkpoints[firstForMsg - 1].state), checkpoints };
    }
    if (firstForMsg === 0) {
      return { version: 2, state: defaultWorldState(), checkpoints };
    }
  }
  return { version: 2, state: doc.state, checkpoints };
}
function rollbackWorldStateForDeletedMessages(doc, deletedMessageIds) {
  const deleted = new Set(deletedMessageIds.filter(Boolean));
  if (deleted.size === 0 || doc.checkpoints.length === 0)
    return doc;
  const hadMatch = doc.checkpoints.some((entry) => deleted.has(entry.messageId));
  if (!hadMatch)
    return doc;
  const remaining = doc.checkpoints.filter((entry) => !deleted.has(entry.messageId));
  const latest = remaining.at(-1);
  return {
    version: 2,
    state: latest ? normalizeWorldState(latest.state) : defaultWorldState(),
    checkpoints: remaining
  };
}
function forkWorldStateDocument(doc, forkedAtMessageId) {
  if (!forkedAtMessageId || doc.checkpoints.length === 0) {
    return {
      version: 2,
      state: normalizeWorldState(doc.state),
      checkpoints: doc.checkpoints.map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) }))
    };
  }
  let cutoff = -1;
  for (let i = doc.checkpoints.length - 1;i >= 0; i -= 1) {
    if (doc.checkpoints[i].messageId === forkedAtMessageId) {
      cutoff = i;
      break;
    }
  }
  if (cutoff === -1) {
    return {
      version: 2,
      state: normalizeWorldState(doc.state),
      checkpoints: doc.checkpoints.map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) }))
    };
  }
  const trimmed = doc.checkpoints.slice(0, cutoff + 1).map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) }));
  return {
    version: 2,
    state: normalizeWorldState(trimmed[trimmed.length - 1].state),
    checkpoints: trimmed
  };
}
function formatSpatialActorSummary(actor) {
  const details = [
    actor.posture || null,
    actor.orientation || null,
    actor.holding ? `holding ${actor.holding}` : null
  ].filter(Boolean);
  return details.length ? `${actor.name} (${details.join("; ")})` : actor.name;
}
function projectSpatialState(state, includeSetting = true) {
  const space = state.space ?? defaultPhysicalSpace();
  const hasContent = Boolean(space.layoutNotes || space.zones.length || space.actors.length || space.objects.length);
  if (!hasContent)
    return null;
  const lines = [];
  if (includeSetting && state.location)
    lines.push(`Setting: ${state.location}`);
  if (space.layoutNotes)
    lines.push(`Layout: ${space.layoutNotes}`);
  const orderedZones = [...space.zones];
  const seenZones = new Set(orderedZones.map((z) => z.toLowerCase()));
  for (const actor of space.actors) {
    if (actor.zone && !seenZones.has(actor.zone.toLowerCase())) {
      orderedZones.push(actor.zone);
      seenZones.add(actor.zone.toLowerCase());
    }
  }
  for (const object of space.objects) {
    if (object.zone && !seenZones.has(object.zone.toLowerCase())) {
      orderedZones.push(object.zone);
      seenZones.add(object.zone.toLowerCase());
    }
  }
  for (const zone of orderedZones) {
    const key = zone.toLowerCase();
    const actorsInZone = space.actors.filter((actor) => actor.zone.toLowerCase() === key);
    const objectsInZone = space.objects.filter((object) => object.zone.toLowerCase() === key);
    const segments = [];
    if (actorsInZone.length)
      segments.push(actorsInZone.map(formatSpatialActorSummary).join(", "));
    if (objectsInZone.length) {
      segments.push(`Props: ${objectsInZone.map((o) => o.state ? `${o.name} (${o.state})` : o.name).join(", ")}`);
    }
    lines.push(segments.length ? `- ${zone}: ${segments.join(" \xB7 ")}` : `- ${zone}: (empty)`);
  }
  const unassignedActors = space.actors.filter((actor) => !actor.zone);
  const unassignedObjects = space.objects.filter((object) => !object.zone);
  if (unassignedActors.length || unassignedObjects.length) {
    const segments = [];
    if (unassignedActors.length)
      segments.push(unassignedActors.map(formatSpatialActorSummary).join(", "));
    if (unassignedObjects.length) {
      segments.push(`Props: ${unassignedObjects.map((o) => o.state ? `${o.name} (${o.state})` : o.name).join(", ")}`);
    }
    lines.push(`- Unassigned: ${segments.join(" \xB7 ")}`);
  }
  return lines.join(`
`);
}
function projectWorldState(state) {
  const lines = [];
  if (state.location)
    lines.push(`Location: ${state.location}`);
  lines.push(`Danger: ${state.danger}/5, Tension: ${state.tension}/5`);
  if (state.characters.length)
    lines.push(`Present: ${state.characters.join(", ")}`);
  const openThreads = state.threads.filter((thread) => thread.status === "open" || thread.status === "dormant");
  if (openThreads.length) {
    lines.push(`Open threads: ${openThreads.map((thread) => `${thread.label} (${thread.status})`).join("; ")}`);
  }
  const activePressures = state.offscreenPressures.filter((pressure) => pressure.status === "active");
  if (activePressures.length) {
    lines.push(`Offscreen pressures: ${activePressures.map((pressure) => pressure.label).join("; ")}`);
  }
  const activeHooks = state.hooks.filter((hook) => !hook.stale);
  if (activeHooks.length)
    lines.push(`Open hooks: ${activeHooks.map((hook) => hook.label).join("; ")}`);
  if (state.clockMinutes > 0)
    lines.push(`In-world clock: +${state.clockMinutes} minutes since the scene began`);
  if (state.relationships.length) {
    const notable = state.relationships.filter((relationship) => relationship.character !== "scene" && relationship.stance !== 0);
    if (notable.length) {
      lines.push(`Relationship shifts: ${notable.map((relationship) => `${relationship.character} ${relationship.stance > 0 ? "+" : ""}${relationship.stance}`).join(", ")}`);
    }
  }
  const spatial = projectSpatialState(state, false);
  if (spatial)
    lines.push(`Physical space:
${spatial}`);
  return lines.join(`
`);
}
function worldStatePath(chatId) {
  const safe = chatId.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "unscoped";
  return `chats/${safe}/world.json`;
}
async function loadWorldStateDocument(storage, chatId, userId, enabled = DEFAULT_JEV_SETTINGS.worldStateEnabled) {
  if (!enabled || !chatId || !storage?.getJson)
    return defaultWorldStateDocument();
  try {
    const stored = await storage.getJson(worldStatePath(chatId), { fallback: {}, userId: userId ?? undefined });
    return normalizeWorldStateDocument(stored);
  } catch {
    return defaultWorldStateDocument();
  }
}
async function saveWorldStateDocument(storage, chatId, doc, userId) {
  if (!chatId || !storage?.setJson)
    return;
  try {
    await storage.setJson(worldStatePath(chatId), doc, { indent: 2, userId: userId ?? undefined });
  } catch {}
}

// src/backend.ts
var SETTINGS_PATH = "global/settings.json";
var RUNS_PATH = "global/runs.json";
var INTERCEPTOR_PRIORITY = 150;
var INTERCEPTOR_BUDGET_MS = 300000;
var MAX_JEV_PHASE_MS = 15000;
var DIRECTOR_RESERVE_MS = 20000;
var lastFrontendUserId = null;
var chatUserIds = new Map;
var activeUserChats = new Map;
var activeLivePhases = new Map;
var directorBusy = new KeyedOperationLock;
var spatialSyncBusy = new KeyedOperationLock;
var runLogWrites = new Map;
var interceptorRegistered = false;
var activeGenerationIds = new Map;
var generationSpatialContexts = new Map;
var BACKGROUND_SPATIAL_SYNC_TIMEOUT_MS = 20000;
var pendingCommits = new Map;
var generationRunIds = new Map;
var COMPACTED_DIRECTOR_HISTORY_LIMIT = 6;
function generationChatKey(userId, chatId) {
  return JSON.stringify([userId, chatId]);
}
function generationCommitKey(userId, chatId, generationId) {
  return JSON.stringify([userId, chatId, generationId]);
}

class ControllerTimeoutError extends Error {
  constructor(timeoutMs) {
    super(`LumiWorld controller timed out after ${Math.round(timeoutMs / 1000)}s.`);
    this.name = "ControllerTimeoutError";
  }
}

class ControllerAbortedError extends Error {
  constructor(message = "LumiWorld controller request was cancelled.") {
    super(message);
    this.name = "ControllerAbortedError";
  }
}

class EmptyControllerDirectiveError extends Error {
  responseJson;
  constructor(response) {
    super(describeEmptyControllerResponse(response));
    this.name = "EmptyControllerDirectiveError";
    this.responseJson = jsonText(response);
  }
}
function storageApi() {
  return spindle.userStorage;
}
function connectionsApi() {
  return spindle.connections;
}
function chatsApi() {
  return spindle.chats;
}
function charactersApi() {
  return spindle.characters;
}
function personasApi() {
  return spindle.personas;
}
function worldBooksApi() {
  return spindle.world_books;
}
function decisionsApi() {
  const host = spindle;
  const api = host.decisions;
  return Number(host.host?.capabilities?.["decisions-v1"]) >= 1 && typeof api?.evaluate === "function" && typeof api?.listConnections === "function" && typeof api?.getConnection === "function" ? api : null;
}
function permissionsApi() {
  return spindle.permissions;
}
var PERMISSION_IDS = {
  interceptor: "interceptor",
  generation: "generation",
  chats: "chats",
  characters: "characters",
  personas: "personas",
  worldBooks: "world_books",
  decisions: "decisions"
};
function send(message, userId = lastFrontendUserId ?? undefined) {
  spindle.sendToFrontend(message, userId);
}
function permissionHas(permission) {
  const permissions = permissionsApi();
  if (!permissions || typeof permissions.has !== "function")
    return true;
  try {
    return !!permissions.has(PERMISSION_IDS[permission]);
  } catch {
    return false;
  }
}
function currentPermissions() {
  return {
    interceptor: permissionHas("interceptor"),
    generation: permissionHas("generation"),
    chats: permissionHas("chats"),
    characters: permissionHas("characters"),
    personas: permissionHas("personas"),
    worldBooks: permissionHas("worldBooks"),
    decisions: permissionHas("decisions")
  };
}
function rememberChatUser(chatId, userId) {
  if (!chatId || !userId)
    return;
  chatUserIds.set(chatId, userId);
}
function resolveUserId(chatId, contextUserId) {
  if (typeof contextUserId === "string" && contextUserId.trim())
    return contextUserId.trim();
  if (chatId) {
    const mapped = chatUserIds.get(chatId);
    if (mapped)
      return mapped;
  }
  return lastFrontendUserId;
}
function extractContextUserId(value) {
  if (!value || typeof value !== "object")
    return null;
  const raw = value.userId ?? value.user_id;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}
function extractDryRun(value) {
  if (!value || typeof value !== "object")
    return false;
  const { isDryRun, dryRun, dry_run } = value;
  return isDryRun === true || dryRun === true || dry_run === true;
}
function extractChatId(value) {
  if (!value || typeof value !== "object")
    return null;
  const raw = value.chatId ?? value.chat_id;
  return typeof raw === "string" && raw.trim() ? raw : null;
}
function extractGenerationId(value) {
  if (!value || typeof value !== "object")
    return null;
  const raw = value.generationId ?? value.generation_id;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}
function extractGenerationType(value) {
  if (!value || typeof value !== "object")
    return "normal";
  const raw = value.generationType ?? value.generation_type;
  return typeof raw === "string" && raw.trim() ? raw : "normal";
}
function extractConnectionId(value) {
  if (!value || typeof value !== "object")
    return "";
  const raw = value.connectionId ?? value.connection_id;
  return typeof raw === "string" ? raw : "";
}
function readContextString(value, keys) {
  if (!value || typeof value !== "object")
    return null;
  const obj = value;
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw === "string" && raw.trim())
      return raw.trim();
  }
  return null;
}
function extractPersonaId(value) {
  return readContextString(value, ["personaId", "persona_id"]);
}
function extractCharacterId(value) {
  return readContextString(value, ["characterId", "character_id", "targetCharacterId", "target_character_id"]);
}
function extractExcludeMessageId(value) {
  return readContextString(value, ["excludeMessageId", "exclude_message_id"]);
}
function extractRejectedSwipe(value) {
  return readContextString(value, ["rejectedSwipe", "rejected_swipe"]);
}
function extractRegenFeedback(value) {
  return readContextString(value, ["regenFeedback", "regen_feedback"]);
}
function extractSignal(value) {
  if (!value || typeof value !== "object")
    return;
  const sig = value.signal;
  return sig && typeof sig === "object" && "aborted" in sig ? sig : undefined;
}
function extractDeadlineAt(value) {
  if (!value || typeof value !== "object")
    return null;
  const raw = value.interceptorDeadlineAt;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
}
function emitTurnPhase(userId, chatId, stage, detail = "") {
  if (!userId)
    return;
  if (stage === "idle") {
    activeLivePhases.delete(userId);
    send({ type: "turn_phase", phase: null }, userId);
    return;
  }
  const phase = { chatId, stage, detail, startedAt: Date.now() };
  activeLivePhases.set(userId, phase);
  send({ type: "turn_phase", phase }, userId);
}
async function loadChatNotes(chatId, userId) {
  if (!chatId || !storageApi()?.getJson)
    return { ...DEFAULT_CHAT_NOTES };
  try {
    const stored = await storageApi().getJson(chatNotesPath(chatId), { fallback: {}, userId: userId ?? undefined });
    return normalizeChatNotes(stored);
  } catch {
    return { ...DEFAULT_CHAT_NOTES };
  }
}
async function saveChatNotes(chatId, patch, userId) {
  const current = await loadChatNotes(chatId, userId);
  const next = normalizeChatNotes({ ...current, ...patch, updatedAt: Date.now() });
  await storageApi().setJson(chatNotesPath(chatId), next, { indent: 2, userId: userId ?? undefined });
  return next;
}
function directorBusyKey(userId, chatId) {
  return `${userId || "user"}:${chatId || "no-chat"}`;
}
function toConnectionOption(connection) {
  return {
    id: String(connection.id || ""),
    name: String(connection.name || "Unnamed connection"),
    provider: String(connection.provider || ""),
    model: String(connection.model || ""),
    isDefault: !!(connection.is_default ?? connection.isDefault),
    hasApiKey: !!(connection.has_api_key ?? connection.hasApiKey)
  };
}
function toConnectionLike(connection) {
  return {
    ...toConnectionOption(connection),
    api_url: typeof connection.api_url === "string" ? connection.api_url : ""
  };
}
async function ensureFolders(userId) {
  await storageApi().mkdir("global", userId ?? undefined).catch(() => {});
}
async function loadSettings(userId) {
  try {
    const stored = await storageApi().getJson(SETTINGS_PATH, {
      fallback: DEFAULT_SETTINGS,
      userId: userId ?? undefined
    });
    return normalizeSettings(stored);
  } catch {
    return DEFAULT_SETTINGS;
  }
}
async function saveSettings(patch, userId) {
  await ensureFolders(userId);
  const stored = await storageApi().getJson(SETTINGS_PATH, { fallback: {}, userId: userId ?? undefined });
  const legacy = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const next = normalizeSettings({ ...legacy, ...patch });
  await storageApi().setJson(SETTINGS_PATH, { ...legacy, ...next }, { indent: 2, userId: userId ?? undefined });
  return next;
}
async function loadRuns(userId, limit = DEFAULT_SETTINGS.runLogLimit) {
  try {
    const stored = await storageApi().getJson(RUNS_PATH, {
      fallback: [],
      userId: userId ?? undefined
    });
    return normalizeRunLog(stored, limit);
  } catch {
    return [];
  }
}
async function recordRun(entry, userId, settings) {
  const key = userId ?? "global";
  const previous = runLogWrites.get(key) ?? Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    try {
      const resolvedSettings = settings ?? await loadSettings(userId);
      const stored = await storageApi().getJson(RUNS_PATH, { fallback: [], userId: userId ?? undefined });
      const raw = Array.isArray(stored) ? stored : [];
      const existing = normalizeRunLog(raw, Number.MAX_SAFE_INTEGER);
      const legacy = raw.filter((run) => !!run && typeof run === "object" && !Array.isArray(run) && run.channel === "world_agent");
      const priorDirector = existing.filter((run) => run.channel !== "world_agent");
      const director = appendRunLog(entry.status.startsWith("test_") || entry.generationType === "test" ? priorDirector : priorDirector.map(stripFullTurnText), entry, resolvedSettings.runLogLimit);
      const next = [...director, ...legacy].sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
      await storageApi().setJson(RUNS_PATH, next, { indent: 2, userId: userId ?? undefined });
      send({ type: "run_logged", run: entry }, userId ?? undefined);
    } catch (error) {
      spindle.log.warn(`LumiWorld could not record run: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  runLogWrites.set(key, write);
  await write;
  if (runLogWrites.get(key) === write)
    runLogWrites.delete(key);
}
async function recordTurnRun(entry, userId, settings) {
  const trace = entry.trace;
  if (userId && trace?.generationOutcome === "pending" && trace.chatId && trace.generationId && activeGenerationIds.get(generationChatKey(userId, trace.chatId)) !== trace.generationId) {
    trace.generationOutcome = "unknown";
    if (trace.worldStateOutcome === "pending")
      trace.worldStateOutcome = "discarded";
  }
  await recordRun(entry, userId, settings);
  if (userId && trace?.generationOutcome === "pending" && trace.chatId && trace.generationId) {
    generationRunIds.set(generationCommitKey(userId, trace.chatId, trace.generationId), entry.id);
  }
}
async function patchRunTrace(userId, runId, patch) {
  const previous = runLogWrites.get(userId) ?? Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    try {
      const stored = await storageApi().getJson(RUNS_PATH, { fallback: [], userId });
      if (!Array.isArray(stored))
        return;
      const index = stored.findIndex((value) => value && typeof value === "object" && value.id === runId);
      if (index < 0)
        return;
      const current = stored[index];
      if (!current.trace)
        return;
      const updated = { ...current, trace: { ...current.trace, ...patch } };
      const next = [...stored];
      next[index] = updated;
      await storageApi().setJson(RUNS_PATH, next, { indent: 2, userId });
      send({ type: "run_logged", run: updated }, userId);
    } catch (error) {
      spindle.log.warn(`LumiWorld could not update turn trace: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  runLogWrites.set(userId, write);
  await write;
  if (runLogWrites.get(userId) === write)
    runLogWrites.delete(userId);
}
function stripFullTurnText(run) {
  if (!run.trace && !run.jev?.phases?.length && !run.jev?.revision)
    return run;
  return {
    ...run,
    trace: null,
    jev: run.jev ? {
      ...run.jev,
      phases: run.jev.phases.map((phase) => ({ ...phase, requestJson: null, responseJson: null })),
      revision: run.jev.revision ? { ...run.jev.revision, promptJson: null, revisedDirective: null, responseJson: null } : null
    } : null
  };
}
function jsonText(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}
async function listConnections(userId) {
  if (!permissionHas("generation")) {
    return {
      connections: [],
      error: "Generation permission is not granted, so LumiWorld cannot list LLM connection profiles."
    };
  }
  try {
    const rows = await connectionsApi().list(userId ?? undefined);
    const connections = (Array.isArray(rows) ? rows : []).map(toConnectionOption).filter((connection) => connection.id).sort((left, right) => left.name.localeCompare(right.name));
    return { connections, error: null };
  } catch (error) {
    const description = error instanceof Error ? error.message : String(error);
    spindle.log.warn(`LumiWorld could not list connection profiles: ${description}`);
    return {
      connections: [],
      error: `Could not list LLM connection profiles: ${description}`
    };
  }
}
async function getConnection(connectionId, userId) {
  if (!connectionId || !permissionHas("generation"))
    return null;
  try {
    const connection = await connectionsApi().get(connectionId, userId ?? undefined);
    return connection ? toConnectionLike(connection) : null;
  } catch {
    return null;
  }
}
function section(label, value) {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? `${label}:
${text}` : null;
}
function personaName(persona) {
  return typeof persona?.name === "string" && persona.name.trim() ? persona.name.trim() : "User";
}
function characterName(character) {
  return typeof character?.name === "string" && character.name.trim() ? character.name.trim() : "Character";
}
function makeIdentity(persona, character) {
  return {
    userName: personaName(persona),
    characterName: characterName(character)
  };
}
function identityText(value, identity) {
  return typeof value === "string" ? resolveIdentityMacros(value, identity) : null;
}
function formatPersonaContext(persona, identity) {
  return [
    `Name: ${persona.name}`,
    section("Title", identityText(persona.title, identity)),
    section("Description", identityText(persona.description, identity)),
    persona.is_default ? "Default persona: yes" : null,
    persona.is_narrator === true ? "Narrator persona: yes" : null
  ].filter(Boolean).join(`

`);
}
function formatCharacterContext(character, identity) {
  return [
    `Name: ${character.name}`,
    section("Description", identityText(character.description, identity)),
    section("Personality", identityText(character.personality, identity))
  ].filter(Boolean).join(`

`);
}
async function resolvePersona(context, userId) {
  if (!permissionHas("personas"))
    return null;
  try {
    const personaId = extractPersonaId(context);
    return personaId ? await personasApi().get(personaId, userId ?? undefined) : await personasApi().getActive(userId ?? undefined);
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve active user persona: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
async function resolveCharacter(context, chatId, userId) {
  if (!permissionHas("characters"))
    return null;
  try {
    let characterId = extractCharacterId(context);
    if (!characterId && chatId && permissionHas("chats")) {
      const chat = await chatsApi().get(chatId, userId ?? undefined);
      characterId = typeof chat?.character_id === "string" && chat.character_id.trim() ? chat.character_id.trim() : null;
    }
    if (!characterId)
      return null;
    return await charactersApi().get(characterId, userId ?? undefined);
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve active character: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
async function resolveChatMemories(chatId, userId) {
  if (!chatId || !permissionHas("chats"))
    return null;
  const api = chatsApi();
  if (!api || typeof api.getMemories !== "function")
    return null;
  try {
    const result = await api.getMemories(chatId, { userId: userId ?? undefined });
    if (!result || result.enabled === false)
      return null;
    if (typeof result.formatted === "string" && result.formatted.trim()) {
      return result.formatted.trim();
    }
    if (Array.isArray(result.chunks) && result.chunks.length > 0) {
      const joined = result.chunks.map((chunk) => typeof chunk?.content === "string" ? chunk.content.trim() : "").filter(Boolean).join(`

`);
      return joined || null;
    }
    return null;
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve long-term chat memories: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
function decisionConnectionOption(profile) {
  return {
    id: profile.id,
    name: profile.name,
    provider: profile.provider,
    model: profile.model,
    isDefault: profile.is_default,
    hasApiKey: profile.has_api_key
  };
}
async function listDecisionConnections(userId) {
  if (!permissionHas("decisions"))
    return { connections: [], error: "Grant the decisions permission to use Decision connections." };
  const api = decisionsApi();
  if (!api)
    return { connections: [], error: "Update Lumiverse to a version that supports Decision connections." };
  if (!userId)
    return { connections: [], error: "LumiWorld could not resolve the active Lumiverse user." };
  try {
    return { connections: (await api.listConnections({ userId })).map(decisionConnectionOption), error: null };
  } catch (error) {
    return { connections: [], error: error instanceof Error ? error.message : String(error) };
  }
}
async function prepareJev(settings, userId) {
  const unavailable = (error) => ({
    enabled: false,
    config: null,
    evaluate: null,
    connection: null,
    userId,
    error
  });
  if (!settings.jev.enabled)
    return unavailable(null);
  if (!permissionHas("decisions"))
    return unavailable("The decisions permission is not granted. Grant it in Lumiverse Extensions.");
  const api = decisionsApi();
  if (!api)
    return unavailable("Update Lumiverse to a version that supports Decision connections.");
  if (!userId)
    return unavailable("LumiWorld could not resolve the active Lumiverse user for the Decision call.");
  try {
    const selectedId = settings.jev.connectionId;
    const profile = selectedId ? await api.getConnection(selectedId, { userId }) : (await api.listConnections({ userId })).find((profile2) => profile2.is_default);
    if (!profile)
      return unavailable(selectedId ? "The selected Decision connection is unavailable. Choose another saved Decision connection." : "No default Decision connection is configured. Set one up in Lumiverse or select a saved connection.");
    if (!profile.has_api_key)
      return unavailable("The Decision connection needs an API key. Add it in Lumiverse Decision connections.");
    if (!settings.jev.model.trim() && !profile.model.trim())
      return unavailable("Choose a model in the Decision connection or enter a model override.");
    return {
      enabled: true,
      config: { ...settings.jev, connectionId: profile.id },
      evaluate: api.evaluate.bind(api),
      connection: decisionConnectionOption(profile),
      userId,
      error: null
    };
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}
function jevPhaseBudgetMs(settings) {
  return Math.max(1000, Math.min(settings.jev.timeoutMs, MAX_JEV_PHASE_MS, INTERCEPTOR_BUDGET_MS - DIRECTOR_RESERVE_MS));
}
async function pushDecisionModels(connectionId, userId, requestId) {
  const reply = (models, error) => send({ type: "decision_models", connectionId, requestId, models, error }, userId);
  if (!permissionHas("decisions"))
    return reply([], "Grant the decisions permission to discover models.");
  const api = decisionsApi();
  if (!api)
    return reply([], "Update Lumiverse to a version that supports Decision connections.");
  try {
    const id = connectionId ?? (await api.listConnections({ userId })).find((profile) => profile.is_default)?.id;
    if (!id)
      return reply([], "No default Decision connection is configured.");
    const models = await api.getModels(id, { userId });
    reply(models.map(({ id: id2, label, protocol }) => ({ id: id2, label, protocol })), null);
  } catch (error) {
    reply([], error instanceof Error ? error.message : String(error));
  }
}
async function runGatePhase(phase, options) {
  const { jevRun, settings } = options;
  const plan = planGates(phase, settings.jev, options.turnContext, options.questionOverrides ?? {});
  const projection = buildJevState({ ...options.stateContext, draftDirective: options.directive ?? options.stateContext.draftDirective }, options.worldStateContext);
  const questions = questionsFromPlan(plan);
  const requestJson = jsonText({ state: projection.state, questions });
  const empty = (error) => ({
    plan,
    records: resolveGateAnswers(plan, {}, settings.jev.minConfidence),
    state: projection.state,
    stateChars: projection.chars,
    stateCompacted: projection.compacted,
    inputTokens: null,
    outputTokens: null,
    costUsd: null,
    resolvedModel: null,
    requests: 0,
    durationMs: 0,
    error,
    requestJson,
    responseJson: null
  });
  if (plan.gates.length === 0)
    return empty(null);
  if (!jevRun.enabled || !jevRun.config || !jevRun.evaluate)
    return empty(jevRun.error);
  if (exceedsJevTokenBudget(projection.state, questions)) {
    return empty("The assembled Jev state exceeds the model's 32k token allowance.");
  }
  const hostRemaining = options.deadlineAt != null ? Math.max(0, options.deadlineAt - Date.now() - 2000) : Number.POSITIVE_INFINITY;
  const outcome = await callJev({
    config: jevRun.config,
    state: projection.state,
    questions,
    evaluate: jevRun.evaluate,
    userId: jevRun.userId ?? undefined,
    timeoutMs: settings.jev.timeoutMs,
    budgetMs: Math.min(jevPhaseBudgetMs(settings), hostRemaining),
    signal: options.signal
  });
  if (!outcome.ok || !outcome.response) {
    return {
      ...empty(outcome.error ?? "Jev request failed."),
      requests: outcome.requests,
      durationMs: outcome.durationMs,
      requestJson: outcome.request?.body ?? requestJson,
      responseJson: jsonText(outcome.attempts)
    };
  }
  const answers = outcome.response.answers;
  return {
    plan,
    records: resolveGateAnswers(plan, answers, settings.jev.minConfidence),
    state: projection.state,
    stateChars: projection.chars,
    stateCompacted: projection.compacted,
    inputTokens: outcome.response.usage.inputTokens,
    outputTokens: outcome.response.usage.outputTokens,
    costUsd: outcome.response.usage.costUsd,
    resolvedModel: outcome.response.model,
    requests: outcome.requests,
    durationMs: outcome.durationMs,
    error: null,
    requestJson: outcome.request?.body ?? requestJson,
    responseJson: jsonText(outcome.attempts)
  };
}
function summaryOfMessages(messages, maxChars) {
  if (messages.length === 0)
    return null;
  const prompt = formatPromptForController(messages, maxChars);
  return prompt.prompt.trim() || null;
}
function contextMessageSummary(messages, label) {
  const message = messages.find((entry) => entry[CONTROLLER_CONTEXT_LABEL_KEY] === label);
  if (!message)
    return null;
  const text = serializeContent(message.content).trim();
  return text || null;
}
function serializeContent(content) {
  if (typeof content === "string")
    return content;
  if (!Array.isArray(content))
    return "";
  return content.map((part) => part.type === "text" ? part.text : "").filter(Boolean).join(`
`);
}
function mergeJevDiagnostics(current, phase, stage) {
  const flags = countJevFlags(phase.records);
  const phaseFailed = !!phase.error;
  const status = current.error || phaseFailed ? "degraded" : current.status === "degraded" ? "degraded" : "ok";
  return {
    ...current,
    status,
    error: current.error ?? phase.error,
    requestCount: current.requestCount + phase.requests,
    inputTokens: sumNullable(current.inputTokens, phase.inputTokens),
    outputTokens: sumNullable(current.outputTokens, phase.outputTokens),
    costUsd: sumNullable(current.costUsd, phase.costUsd),
    gatePhaseMs: stage === "before_director" ? phase.durationMs : current.gatePhaseMs,
    verifyPhaseMs: stage !== "before_director" ? (current.verifyPhaseMs ?? 0) + phase.durationMs : current.verifyPhaseMs,
    resolvedModel: phase.resolvedModel ?? current.resolvedModel,
    gateCount: current.gateCount + phase.records.length,
    fallbackCount: current.fallbackCount + flags.fallback,
    escalatedCount: current.escalatedCount + flags.escalated,
    stateChars: phase.stateChars || current.stateChars,
    stateCompacted: phase.stateCompacted || current.stateCompacted,
    phases: [...current.phases, {
      stage,
      questionCount: phase.plan.gates.length,
      requestCount: phase.requests,
      durationMs: phase.durationMs,
      inputTokens: phase.inputTokens,
      outputTokens: phase.outputTokens,
      costUsd: phase.costUsd,
      resolvedModel: phase.resolvedModel,
      stateChars: phase.stateChars,
      stateCompacted: phase.stateCompacted,
      error: phase.error,
      gates: phase.records,
      requestJson: phase.requestJson,
      responseJson: phase.responseJson
    }]
  };
}
function sumNullable(left, right) {
  if (left === null)
    return right;
  if (right === null)
    return left;
  return left + right;
}
function combineDirectorNotesForJev(settings, chatNotes, identity) {
  const parts = [];
  const globalNotes = resolveIdentityMacros(settings.additionalNotes, identity).trim();
  const perChat = resolveIdentityMacros(chatNotes.chatNotes, identity).trim();
  const oneShot = resolveIdentityMacros(chatNotes.oneShotNote, identity).trim();
  if (globalNotes)
    parts.push(globalNotes);
  if (perChat)
    parts.push(`Chat notes: ${perChat}`);
  if (oneShot)
    parts.push(`One-shot next-turn guidance: ${oneShot}`);
  return parts.length ? parts.join(`

`) : null;
}
async function prepareController(settings, messages, context, chatId, userId, generationType, preserveWorldInfo = true, preloaded) {
  const preserveMemories = preloaded?.preserveMemories ?? preserveWorldInfo;
  const includeDirectorMemories = preserveMemories && settings.includeChatMemories;
  const includeJevMemories = preserveMemories && settings.jev.enabled && settings.jev.includeChatMemories;
  const shouldFetchMemories = (includeDirectorMemories || includeJevMemories) && preloaded?.chatMemories === undefined;
  const identityPromise = Promise.all([
    resolvePersona(context, userId),
    resolveCharacter(context, chatId, userId),
    shouldFetchMemories ? resolveChatMemories(chatId, userId) : Promise.resolve(preloaded?.chatMemories ?? null)
  ]);
  const worldDoc = preloaded?.worldDoc ?? await loadWorldStateDocument(storageApi(), chatId ?? "", userId, settings.worldStateEnabled);
  const chatNotes = preloaded?.chatNotes ?? await loadChatNotes(chatId, userId);
  const worldState = resolveBaselineForGeneration(worldDoc, {
    generationType,
    excludeMessageId: extractExcludeMessageId(context)
  });
  const [persona, character, chatMemories] = await identityPromise;
  const chatMemoriesLoaded = shouldFetchMemories || preloaded?.chatMemories !== undefined;
  const identity = makeIdentity(persona, character);
  const includesCharacter = settings.includeCharacter && !!character;
  const includesPersona = settings.includeUserPersona && !!persona;
  const jevIncludesCharacter = settings.jev.includeCharacter && !!character;
  const jevIncludesPersona = settings.jev.includeUserPersona && !!persona;
  const worldStateText = projectWorldState(worldState);
  const hasSpatialState = projectSpatialState(worldState) !== null;
  const includeSceneStateInDirector = settings.worldStateEnabled && settings.injectWorldStateToDirector && (worldState.turn > 0 || hasSpatialState);
  const rejectedSwipe = generationType === "swipe" || generationType === "regenerate" ? extractRejectedSwipe(context) : null;
  const regenFeedback = generationType === "swipe" || generationType === "regenerate" ? extractRegenFeedback(context) : null;
  const contextMessages = [
    includesPersona && persona ? makeControllerContextMessage("User Persona", formatPersonaContext(persona, identity)) : null,
    includesCharacter && character ? makeControllerContextMessage("Character", formatCharacterContext(character, identity)) : null,
    includeSceneStateInDirector ? makeControllerContextMessage("Scene State", worldStateText) : null,
    includeDirectorMemories && chatMemories ? makeControllerContextMessage("Chat Memories", chatMemories) : null
  ].filter((message) => !!message);
  const jevContextMessages = [
    jevIncludesPersona && persona ? makeControllerContextMessage("User Persona", formatPersonaContext(persona, identity)) : null,
    jevIncludesCharacter && character ? makeControllerContextMessage("Character", formatCharacterContext(character, identity)) : null
  ].filter((message) => !!message);
  const worldBooks = worldBooksApi();
  const includeDirectorWorldInfo = preserveWorldInfo && settings.includeWorldInfoEntries;
  const includeJevWorldInfo = preserveWorldInfo && settings.jev.enabled && settings.jev.includeWorldInfoEntries;
  const worldInfoLoaded = Boolean(preloaded?.worldInfoContext || includeDirectorWorldInfo || includeJevWorldInfo);
  const worldInfoContext = preloaded?.worldInfoContext ?? await resolveWorldInfoContextMessages({
    messages,
    settings: { ...settings, includeWorldInfoEntries: includeDirectorWorldInfo || includeJevWorldInfo },
    context,
    canFetchWorldBooks: permissionHas("worldBooks") && !!worldBooks,
    fetchActivated: chatId && typeof worldBooks?.getActivated === "function" ? () => worldBooks.getActivated(chatId, userId ?? undefined) : undefined,
    fetchEntry: typeof worldBooks?.entries?.get === "function" ? (entryId) => worldBooks.entries.get(entryId, userId ?? undefined) : undefined,
    identity
  });
  const selected = selectControllerMessagesForController(messages, settings, [...contextMessages, ...includeDirectorWorldInfo ? worldInfoContext.messages : []]);
  const currentUserMessages = currentUserContextMessages(messages, settings.maxInputChars);
  const currentChars = currentUserMessages.reduce((sum, message) => sum + serializeContent(message.content).length, 0);
  const promptSnapshot = formatPromptForController(selected, Math.max(1000, settings.maxInputChars - currentChars));
  const controllerMessages = buildControllerMessages(settings, promptSnapshot, {
    generationType,
    chatId: chatId || "",
    connectionId: extractConnectionId(context),
    user: identity.userName || "User",
    char: identity.characterName || "Character",
    chatNotes: chatNotes.chatNotes,
    oneShotNote: chatNotes.oneShotNote,
    rejectedSwipe,
    regenFeedback,
    worldStateEnabled: settings.worldStateEnabled,
    spatialTrackingEnabled: settings.spatialTrackingEnabled,
    worldLocationMissing: settings.worldStateEnabled && !worldState.location
  });
  controllerMessages.splice(-1, 0, ...currentUserMessages);
  const latestPlayerAction = latestPlayerChatMessage(messages);
  const jevHistory = selectChatHistoryMessagesForController(messages, settings.jev.historyMessageLimit);
  const combinedJevNotes = combineDirectorNotesForJev(settings, chatNotes, identity);
  return {
    controllerMessages,
    currentUserMessages,
    promptSnapshot,
    contextMessages: [...contextMessages, ...includeDirectorWorldInfo ? worldInfoContext.messages : []],
    worldDoc,
    worldState,
    characterName: character?.name?.trim() || null,
    identity,
    chatNotes,
    rejectedSwipe,
    regenFeedback,
    worldInfoContext,
    worldInfoLoaded,
    chatMemories,
    chatMemoriesLoaded,
    worldInfoDiagnostics: worldInfoContext.diagnostics,
    turnContext: {
      hasHistory: jevHistory.length > 0,
      hasCharacter: includesCharacter && jevIncludesCharacter,
      hasPersona: includesPersona && jevIncludesPersona,
      hasWorldInfo: includeDirectorWorldInfo && includeJevWorldInfo && worldInfoContext.messages.length > 0,
      jevHasWorldInfo: includeJevWorldInfo && worldInfoContext.messages.length > 0,
      hasDirectorNotes: Boolean(combinedJevNotes),
      worldStateEnabled: settings.worldStateEnabled,
      generationType
    },
    stateContext: {
      settings: { historyMessageLimit: settings.jev.historyMessageLimit, maxStateChars: settings.jev.maxStateChars },
      generationType,
      chatId: chatId ?? "",
      history: jevHistory,
      latestPlayerAction: latestPlayerAction ? serializeContent(latestPlayerAction.content).trim() : null,
      personaSummary: contextMessageSummary(jevContextMessages, "User Persona"),
      characterSummary: contextMessageSummary(jevContextMessages, "Character"),
      worldInfoSummary: includeJevWorldInfo ? summaryOfMessages(worldInfoContext.messages, 6000) : null,
      chatMemoriesSummary: includeJevMemories ? chatMemories : null,
      directorNotes: combinedJevNotes,
      rejectedSwipe,
      regenFeedback,
      worldState: worldState.turn > 0 || hasSpatialState ? worldStateText : null
    }
  };
}
function applyContextFilter(base, settings, messages, context, generationType, decision, compactHistory = false) {
  if (!decision && !compactHistory)
    return base;
  const keepLabel = {
    "User Persona": decision ? decision.keepPersona : true,
    Character: decision ? decision.keepCharacter : true,
    "Scene State": true,
    "Chat Memories": true
  };
  const contextMessages = base.contextMessages.filter((message) => {
    const label = typeof message[CONTROLLER_CONTEXT_LABEL_KEY] === "string" ? message[CONTROLLER_CONTEXT_LABEL_KEY] : "";
    if (label in keepLabel)
      return keepLabel[label];
    return decision ? decision.keepWorldInfo : true;
  });
  const keepHistory = decision ? decision.keepHistory : true;
  const effectiveHistoryLimit = compactHistory ? Math.min(settings.historyMessageLimit, COMPACTED_DIRECTOR_HISTORY_LIMIT) : settings.historyMessageLimit;
  const history = keepHistory ? selectChatHistoryMessagesForController(messages, effectiveHistoryLimit) : [];
  const currentChars = base.currentUserMessages.reduce((sum, message) => sum + serializeContent(message.content).length, 0);
  const promptSnapshot = formatPromptForController([...contextMessages, ...history], Math.max(1000, settings.maxInputChars - currentChars));
  const controllerMessages = buildControllerMessages(settings, promptSnapshot, {
    generationType,
    chatId: base.stateContext.chatId,
    connectionId: extractConnectionId(context),
    user: base.identity.userName || "User",
    char: base.identity.characterName || "Character",
    chatNotes: base.chatNotes.chatNotes,
    oneShotNote: base.chatNotes.oneShotNote,
    rejectedSwipe: base.rejectedSwipe,
    regenFeedback: base.regenFeedback,
    worldStateEnabled: settings.worldStateEnabled,
    spatialTrackingEnabled: settings.spatialTrackingEnabled,
    worldLocationMissing: settings.worldStateEnabled && !base.worldState.location
  });
  controllerMessages.splice(-1, 0, ...base.currentUserMessages);
  return {
    ...base,
    controllerMessages,
    promptSnapshot,
    turnContext: {
      ...base.turnContext,
      hasHistory: keepHistory && base.turnContext.hasHistory,
      hasCharacter: (decision ? decision.keepCharacter : true) && base.turnContext.hasCharacter,
      hasPersona: (decision ? decision.keepPersona : true) && base.turnContext.hasPersona,
      hasWorldInfo: (decision ? decision.keepWorldInfo : true) && base.turnContext.hasWorldInfo
    }
  };
}
async function buildState(userId, explicitChatId) {
  const settings = await loadSettings(userId);
  const activeChatId = explicitChatId !== undefined ? explicitChatId : userId ? activeUserChats.get(userId) ?? null : null;
  const [connectionState, runs, decisionState, worldDoc, chatNotes] = await Promise.all([
    listConnections(userId),
    loadRuns(userId, Number.MAX_SAFE_INTEGER),
    listDecisionConnections(userId),
    activeChatId ? loadWorldStateDocument(storageApi(), activeChatId, userId, true) : Promise.resolve(null),
    activeChatId ? loadChatNotes(activeChatId, userId) : Promise.resolve(null)
  ]);
  return {
    settings,
    connections: connectionState.connections,
    connectionError: connectionState.error,
    runs: runs.filter((run) => run.channel !== "world_agent").slice(0, settings.runLogLimit),
    permissions: currentPermissions(),
    decisionConnections: decisionState.connections,
    decisionConnectionError: decisionState.error,
    decisionsAvailable: !!decisionsApi(),
    activeGateCount: settings.jev.enabled ? countEnabledGates(settings.jev) : 0,
    activeChatId,
    worldState: worldDoc ? worldDoc.state : null,
    worldCheckpointCount: worldDoc ? worldDoc.checkpoints.length : 0,
    chatNotes,
    livePhase: userId ? activeLivePhases.get(userId) ?? null : null
  };
}
async function pushState(userId, explicitChatId) {
  send({ type: "state", state: await buildState(userId, explicitChatId) }, userId ?? undefined);
}
function makeRunBase(status, startedAt, patch = {}) {
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    status,
    durationMs: Date.now() - startedAt,
    ...patch
  };
}
function runLogWorldInfoPatch(diagnostics) {
  return {
    worldInfoActivatedCount: diagnostics.activatedEntryCount,
    worldInfoFetchedCount: diagnostics.fetchedEntryCount,
    worldInfoFallbackTaggedCount: diagnostics.fallbackTaggedEntryCount,
    worldInfoFetchError: diagnostics.fetchError
  };
}
async function callController(userId, settings, target, messages, options = {}) {
  if (!userId) {
    throw new Error("LumiWorld could not resolve the active Lumiverse user for the controller call.");
  }
  if (options.signal?.aborted) {
    throw new ControllerAbortedError;
  }
  const startedAt = Date.now();
  const controller = new AbortController;
  let timedOut = false;
  let parentAborted = false;
  const hostRemaining = options.deadlineAt != null ? Math.max(1000, options.deadlineAt - Date.now() - 1500) : settings.timeoutMs;
  const effectiveTimeoutMs = Math.max(1000, Math.min(settings.timeoutMs, hostRemaining));
  const onParentAbort = () => {
    parentAborted = true;
    controller.abort();
  };
  if (options.signal)
    options.signal.addEventListener("abort", onParentAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, effectiveTimeoutMs);
  try {
    const response = await spindle.generate.raw({
      provider: target.provider,
      model: target.model,
      connection_id: target.connectionId,
      userId,
      messages,
      parameters: {
        temperature: settings.temperature
      },
      reasoning: { source: "off" },
      signal: controller.signal
    });
    const parsed = parseControllerOutputFromResponse(response);
    if (!parsed.directive) {
      throw new EmptyControllerDirectiveError(response);
    }
    return {
      directive: parsed.directive,
      threadLabel: parsed.threadLabel,
      statePatch: parsed.statePatch,
      durationMs: Date.now() - startedAt,
      responseJson: jsonText(response)
    };
  } catch (error) {
    if (parentAborted || options.signal?.aborted) {
      throw new ControllerAbortedError;
    }
    if (timedOut || error instanceof Error && error.name === "AbortError") {
      throw new ControllerTimeoutError(effectiveTimeoutMs);
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (options.signal)
      options.signal.removeEventListener("abort", onParentAbort);
  }
}
async function resolveTurnTarget(settings, records, userId) {
  const base = resolveControllerTarget(settings, await getConnection(settings.connectionId, userId));
  if (!wantsStrongDirectorModel(records))
    return base.ok ? base : null;
  if (settings.strongConnectionId) {
    const strong = await getConnection(settings.strongConnectionId, userId);
    if (strong) {
      const resolved = resolveControllerTarget({ ...settings, connectionId: settings.strongConnectionId, modelOverride: settings.strongModelOverride }, strong);
      if (resolved.ok)
        return resolved;
    }
  }
  if (settings.strongModelOverride.trim() && base.ok) {
    return { ...base, model: settings.strongModelOverride.trim() };
  }
  return base.ok ? base : null;
}
function applyComputedGates(records, settings, diagnostics) {
  const degradationEnabled = resolveGatePolicy(GATE_BY_ID.get("budget_degradation"), settings.jev).enabled;
  const confidenceEnabled = resolveGatePolicy(GATE_BY_ID.get("confidence_escalation"), settings.jev).enabled;
  const withDeg = withDegradationGate(records, diagnostics, degradationEnabled);
  return withConfidenceGate(withDeg, settings.jev.minConfidence, confidenceEnabled);
}
async function handleInterceptor(messages, context) {
  if (extractDryRun(context))
    return messages;
  const chatId = extractChatId(context);
  const userId = resolveUserId(chatId, extractContextUserId(context));
  const contextGenId = extractGenerationId(context);
  const trackedGenId = chatId && userId ? activeGenerationIds.get(generationChatKey(userId, chatId)) : undefined;
  const generationId = contextGenId ?? trackedGenId;
  if (contextGenId && userId && chatId && trackedGenId !== contextGenId) {
    activeGenerationIds.set(generationChatKey(userId, chatId), contextGenId);
  }
  const generationType = extractGenerationType(context);
  const parentSignal = extractSignal(context);
  const deadlineAt = extractDeadlineAt(context);
  const startedAt = Date.now();
  rememberChatUser(chatId, userId);
  if (userId && chatId)
    activeUserChats.set(userId, chatId);
  const settings = await loadSettings(userId);
  const chatNotes = await loadChatNotes(chatId, userId);
  const forcedByUser = chatNotes.forceNextTurn || Boolean(chatNotes.oneShotNote.trim());
  const latestActionMsg = latestPlayerChatMessage(messages);
  const latestPlayerActionText = latestActionMsg ? serializeContent(latestActionMsg.content).trim() || null : null;
  const lastHistoryMsg = messages.filter((m) => m.__isChatHistory === true || typeof m.sourceMessageId === "string").at(-1);
  const lastHistoryMsgId = typeof lastHistoryMsg?.sourceMessageId === "string" ? lastHistoryMsg.sourceMessageId : null;
  if (userId && chatId && generationId && settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.backgroundSpatialSync) {
    generationSpatialContexts.set(generationCommitKey(userId, chatId, generationId), {
      latestPlayerAction: latestPlayerActionText,
      userName: "User",
      characterName: "Character",
      parentMessageId: lastHistoryMsgId
    });
  }
  if (!shouldInterceptGeneration(settings, generationType).intercept)
    return messages;
  const hasMatchingActiveGen = Boolean(userId && chatId && generationId && activeGenerationIds.get(generationChatKey(userId, chatId)) === generationId);
  const turnTrace = {
    chatId,
    generationId: generationId ?? null,
    dryRun: false,
    settingsJson: jsonText(settings),
    generationOutcome: hasMatchingActiveGen ? "pending" : "unknown",
    generationError: null,
    messageId: null,
    finalReply: null,
    worldStateOutcome: "not_used",
    directiveDisposition: null,
    verificationVerdict: null,
    verificationReason: null,
    worldStateBeforeJson: null,
    worldStateAfterJson: null,
    incomingMessagesJson: jsonText(messages),
    directorMessagesJson: null,
    initialDirective: null,
    finalDirective: null,
    initialResponseJson: null
  };
  if (settings.cadenceEveryNTurns > 1 && !forcedByUser && chatNotes.turnsSinceDirector + 1 < settings.cadenceEveryNTurns) {
    if (chatId && userId && hasMatchingActiveGen && generationId) {
      pendingCommits.set(generationCommitKey(userId, chatId, generationId), {
        userId,
        chatId,
        doc: null,
        nextState: null,
        parentMessageId: null,
        consumeOneShot: false,
        consumeForce: false,
        resetCadence: false,
        incrementCadence: true
      });
    } else if (chatId) {
      saveChatNotes(chatId, { turnsSinceDirector: chatNotes.turnsSinceDirector + 1 }, userId).catch(() => {});
    }
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director",
      generationType,
      error: `Cadence skipped (${chatNotes.turnsSinceDirector + 1}/${settings.cadenceEveryNTurns} turns).`,
      trace: turnTrace
    }), userId, settings);
    return messages;
  }
  if (!permissionHas("generation")) {
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director",
      generationType,
      error: "Generation permission is not granted.",
      trace: turnTrace
    }), userId, settings);
    return messages;
  }
  const busyKey = directorBusyKey(userId, chatId);
  if (!directorBusy.acquire(busyKey)) {
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director",
      generationType,
      error: "Another LumiWorld controller call is already running.",
      trace: turnTrace
    }), userId, settings);
    return messages;
  }
  let target = null;
  let worldState = defaultWorldState();
  let worldDoc = defaultWorldStateDocument();
  let worldInfoDiagnostics = {
    activatedEntryCount: 0,
    fetchedEntryCount: 0,
    fallbackTaggedEntryCount: 0,
    fetchError: null
  };
  let prepared = null;
  const jevDiagnostics = makeJevDiagnostics({ enabled: settings.jev.enabled });
  let gateRecords = [];
  let verifyRecords = [];
  try {
    if (parentSignal?.aborted)
      throw new ControllerAbortedError;
    const jevRun = await prepareJev(settings, userId);
    prepared = await prepareController(settings, messages, context, chatId, userId, generationType, jevRun.enabled && settings.jev.includeWorldInfoEntries, { chatNotes, preserveMemories: jevRun.enabled && settings.jev.includeChatMemories });
    worldDoc = prepared.worldDoc;
    worldState = prepared.worldState;
    if (userId && chatId && generationId && settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.backgroundSpatialSync) {
      generationSpatialContexts.set(generationCommitKey(userId, chatId, generationId), {
        latestPlayerAction: prepared.stateContext.latestPlayerAction ?? latestPlayerActionText,
        userName: prepared.identity.userName || "User",
        characterName: prepared.identity.characterName || "Character",
        parentMessageId: lastHistoryMsgId
      });
    }
    turnTrace.worldStateBeforeJson = jsonText(worldState);
    worldInfoDiagnostics = prepared.worldInfoDiagnostics;
    if (jevRun.enabled) {
      emitTurnPhase(userId, chatId, "gating", "Evaluating Jev gates\u2026");
      jevDiagnostics.used = true;
      jevDiagnostics.model = settings.jev.model.trim() || jevRun.connection?.model || null;
      jevDiagnostics.provider = jevRun.connection?.provider ?? null;
      const phase = await runGatePhase("gate", {
        jevRun,
        settings,
        stateContext: prepared.stateContext,
        worldStateContext: worldState.turn > 0 ? projectWorldState(worldState) : null,
        turnContext: prepared.turnContext,
        diagnostics: jevDiagnostics,
        signal: parentSignal,
        deadlineAt
      });
      if (parentSignal?.aborted)
        throw new ControllerAbortedError;
      Object.assign(jevDiagnostics, mergeJevDiagnostics(jevDiagnostics, phase, "before_director"));
      gateRecords = phase.records;
      const decision = shouldRunDirector(gateRecords);
      if (!decision.run && !forcedByUser) {
        const skipped = { ...jevDiagnostics, status: "skipped", used: true };
        const records = applyComputedGates(gateRecords, settings, { status: "ok", error: null });
        await recordTurnRun(makeRunBase("skipped", startedAt, {
          channel: "director",
          generationType,
          error: decision.reason ?? "Jev skipped this turn.",
          ...runLogWorldInfoPatch(worldInfoDiagnostics),
          jev: { ...skipped, gates: records, gateCount: records.length },
          trace: turnTrace
        }), userId, settings);
        return messages;
      }
    } else {
      jevDiagnostics.status = "degraded";
      jevDiagnostics.error = jevRun.error;
    }
    const proposedFilter = contextFilterDecision(gateRecords);
    const filterDecision = proposedFilter && {
      ...proposedFilter,
      keepHistory: proposedFilter.keepHistory || settings.jev.historyMessageLimit === 0,
      keepCharacter: proposedFilter.keepCharacter || settings.includeCharacter && !settings.jev.includeCharacter,
      keepPersona: proposedFilter.keepPersona || settings.includeUserPersona && !settings.jev.includeUserPersona,
      keepWorldInfo: proposedFilter.keepWorldInfo || settings.includeWorldInfoEntries && !settings.jev.includeWorldInfoEntries
    };
    const keepWorldInfo = settings.includeWorldInfoEntries && (!filterDecision || filterDecision.keepWorldInfo);
    const needsWorldInfoFetch = keepWorldInfo && !prepared.worldInfoLoaded;
    const needsMemoriesFetch = settings.includeChatMemories && !prepared.chatMemoriesLoaded;
    if (needsWorldInfoFetch || needsMemoriesFetch) {
      const withDeferredContext = await prepareController(settings, messages, context, chatId, userId, generationType, keepWorldInfo || jevRun.enabled && settings.jev.includeWorldInfoEntries, {
        worldDoc,
        chatNotes,
        preserveMemories: settings.includeChatMemories || jevRun.enabled && settings.jev.includeChatMemories,
        chatMemories: prepared.chatMemoriesLoaded ? prepared.chatMemories : undefined,
        worldInfoContext: prepared.worldInfoLoaded ? prepared.worldInfoContext : undefined
      });
      worldInfoDiagnostics = withDeferredContext.worldInfoDiagnostics;
      prepared = withDeferredContext;
    }
    const compactHistory = wantsContextCompaction(gateRecords);
    prepared = applyContextFilter(prepared, settings, messages, context, generationType, filterDecision, compactHistory);
    const gateGuidance = directorGuidanceFromGates(gateRecords);
    if (gateGuidance)
      prepared.controllerMessages.splice(1, 0, { role: "system", content: gateGuidance });
    turnTrace.directorMessagesJson = jsonText(prepared.controllerMessages);
    target = await resolveTurnTarget(settings, gateRecords, userId);
    if (!target) {
      await recordTurnRun(makeRunBase("skipped", startedAt, {
        channel: "director",
        generationType,
        connectionId: settings.connectionId,
        error: "Choose a LumiWorld controller connection first.",
        ...runLogWorldInfoPatch(worldInfoDiagnostics),
        jev: jevDiagnostics.used ? { ...jevDiagnostics, gates: gateRecords } : null,
        trace: turnTrace
      }), userId, settings);
      return messages;
    }
    emitTurnPhase(userId, chatId, "directing", `Drafting note (${target.model})\u2026`);
    const first = await callController(userId, settings, target, prepared.controllerMessages, { signal: parentSignal, deadlineAt });
    let directive = first.directive;
    let threadLabel = first.threadLabel;
    let statePatch = first.statePatch;
    let withheldReason = null;
    turnTrace.initialDirective = directive;
    turnTrace.initialResponseJson = first.responseJson;
    if (jevRun.enabled) {
      emitTurnPhase(userId, chatId, "verifying", "Verifying Director note\u2026");
      const phase = await runGatePhase("verify", {
        jevRun,
        settings,
        stateContext: prepared.stateContext,
        worldStateContext: projectWorldState(worldState),
        turnContext: prepared.turnContext,
        directive,
        diagnostics: jevDiagnostics,
        signal: parentSignal,
        deadlineAt
      });
      if (parentSignal?.aborted)
        throw new ControllerAbortedError;
      Object.assign(jevDiagnostics, mergeJevDiagnostics(jevDiagnostics, phase, "verify_draft"));
      verifyRecords = phase.records;
      let assessment = assessVerification(verifyRecords, phase.error);
      turnTrace.verificationVerdict = assessment.verdict;
      turnTrace.verificationReason = assessment.reason;
      if (assessment.withhold)
        withheldReason = assessment.reason ?? "A verification fallback withheld the Director note.";
      if (assessment.repair) {
        emitTurnPhase(userId, chatId, "repairing", `Repairing note (${assessment.repair.action})\u2026`);
        const repaired = await regenerateDirective(userId, settings, target, prepared, directive, assessment.repair, verifyRecords, { signal: parentSignal, deadlineAt });
        jevDiagnostics.revision = {
          action: assessment.repair.action,
          reason: assessment.repair.reason,
          status: repaired.directive ? "revised" : "failed",
          durationMs: repaired.durationMs,
          error: repaired.error,
          initialDirectivePreview: makeDirectivePreview(directive) ?? "",
          revisedDirectivePreview: makeDirectivePreview(repaired.directive),
          unresolved: true,
          promptJson: repaired.promptJson,
          revisedDirective: repaired.directive,
          responseJson: repaired.responseJson
        };
        if (repaired.directive) {
          directive = repaired.directive;
          threadLabel = repaired.threadLabel ?? threadLabel;
          statePatch = repaired.statePatch ?? statePatch;
          emitTurnPhase(userId, chatId, "verifying", "Rechecking repaired note\u2026");
          const recheck = await runGatePhase("verify", {
            jevRun,
            settings,
            stateContext: prepared.stateContext,
            worldStateContext: projectWorldState(worldState),
            turnContext: prepared.turnContext,
            directive,
            diagnostics: jevDiagnostics,
            signal: parentSignal,
            deadlineAt
          });
          if (parentSignal?.aborted)
            throw new ControllerAbortedError;
          Object.assign(jevDiagnostics, mergeJevDiagnostics(jevDiagnostics, recheck, "verify_revision"));
          verifyRecords = recheck.records;
          assessment = assessVerification(verifyRecords, recheck.error);
          turnTrace.verificationVerdict = assessment.verdict;
          turnTrace.verificationReason = assessment.reason;
          jevDiagnostics.revision.unresolved = assessment.verdict !== "clean";
          if (assessment.withhold || assessment.repair || recheck.error) {
            withheldReason = assessment.reason ?? "The revised note could not be verified.";
          }
        } else {
          withheldReason = repaired.error ?? "The Director could not repair the note.";
          turnTrace.verificationVerdict = "inconclusive";
          turnTrace.verificationReason = withheldReason;
        }
      }
    } else {
      turnTrace.verificationVerdict = "unverified";
      turnTrace.verificationReason = jevRun.error ?? "Jev was disabled for this turn.";
    }
    if (withheldReason) {
      turnTrace.directiveDisposition = "withheld";
      turnTrace.finalDirective = null;
      const allRecords2 = applyComputedGates(jevDiagnostics.phases.flatMap((phase) => phase.gates), settings, { status: jevDiagnostics.status, error: jevDiagnostics.error });
      await recordTurnRun(makeRunBase("skipped", startedAt, {
        channel: "director",
        generationType,
        directorDurationMs: first.durationMs,
        connectionId: target.connectionId,
        connectionName: target.connectionName,
        model: target.model,
        error: `Director note withheld: ${withheldReason}`,
        ...runLogWorldInfoPatch(worldInfoDiagnostics),
        jev: { ...jevDiagnostics, gates: allRecords2, gateCount: allRecords2.length },
        trace: turnTrace
      }), userId, settings);
      return messages;
    }
    const effectiveStatePatch = statePatch && !settings.spatialTrackingEnabled ? (() => {
      const { space: _dropped, ...rest } = statePatch;
      return Object.keys(rest).length ? rest : null;
    })() : statePatch;
    const hasDirectorWorldUpdate = Boolean(effectiveStatePatch || threadLabel);
    const jevVerifiedClean = !jevRun.enabled || turnTrace.verificationVerdict === "clean";
    const canCommitWorldState = Boolean(settings.worldStateEnabled && chatId && (hasDirectorWorldUpdate || jevVerifiedClean));
    const shouldUpdateNotes = Boolean(chatId && (chatNotes.oneShotNote.trim() || chatNotes.forceNextTurn || chatNotes.turnsSinceDirector > 0));
    let committedState = null;
    if (canCommitWorldState) {
      committedState = commitWorldState(worldState, jevVerifiedClean ? verifyRecords : [], threadLabel, {
        gateRecords: jevVerifiedClean ? gateRecords : [],
        directorPatch: effectiveStatePatch,
        activeCharacterName: prepared.characterName,
        jevUsed: jevRun.enabled && jevVerifiedClean
      });
      worldState = committedState;
      turnTrace.worldStateAfterJson = jsonText(committedState);
    }
    if (canCommitWorldState || shouldUpdateNotes) {
      if (userId && chatId && generationId && activeGenerationIds.get(generationChatKey(userId, chatId)) === generationId) {
        pendingCommits.set(generationCommitKey(userId, chatId, generationId), {
          userId,
          chatId,
          doc: canCommitWorldState ? worldDoc : null,
          nextState: committedState,
          parentMessageId: lastHistoryMsgId,
          consumeOneShot: Boolean(chatNotes.oneShotNote.trim()),
          consumeForce: chatNotes.forceNextTurn,
          resetCadence: chatNotes.turnsSinceDirector > 0,
          incrementCadence: false
        });
        if (canCommitWorldState)
          turnTrace.worldStateOutcome = "pending";
      } else if (canCommitWorldState) {
        spindle.log.warn("LumiWorld skipped a scene-state commit because its generation could not be matched.");
        turnTrace.worldStateOutcome = "discarded";
      }
    }
    const allRecords = applyComputedGates(jevDiagnostics.phases.flatMap((phase) => phase.gates), settings, { status: jevDiagnostics.status, error: jevDiagnostics.error });
    turnTrace.finalDirective = directive;
    turnTrace.directiveDisposition = "injected";
    const spatialSnapshot = committedState ?? (settings.worldStateEnabled && settings.spatialTrackingEnabled && effectiveStatePatch?.space ? applyWorldStatePatch(worldState, { spatialPatch: effectiveStatePatch.space }, worldState.turn) : worldState);
    const spatialBlock = settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.injectSpatialInDirectorBlock ? projectSpatialState(spatialSnapshot) : null;
    const injected = { role: settings.injectionRole, content: buildInjectedDirective(directive, spatialBlock) };
    const { messages: nextMessages, insertedIndex } = insertInjectedDirective(messages, injected, settings);
    await recordTurnRun(makeRunBase("success", startedAt, {
      channel: "director",
      generationType,
      directorDurationMs: first.durationMs,
      connectionId: target.connectionId,
      connectionName: target.connectionName,
      model: target.model,
      directivePreview: makeDirectivePreview(directive),
      injectionPosition: settings.injectionPosition,
      injectionIndex: insertedIndex,
      ...runLogWorldInfoPatch(worldInfoDiagnostics),
      jev: settings.jev.enabled || jevDiagnostics.used ? { ...jevDiagnostics, gates: allRecords, gateCount: allRecords.length } : null,
      trace: turnTrace
    }), userId, settings);
    return { messages: nextMessages, breakdown: [{ messageIndex: insertedIndex, name: BREAKDOWN_NAME }] };
  } catch (error) {
    const isAborted = error instanceof ControllerAbortedError || parentSignal?.aborted === true;
    const isTimeout = error instanceof ControllerTimeoutError;
    const isEmptyDirective = error instanceof EmptyControllerDirectiveError;
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof EmptyControllerDirectiveError)
      turnTrace.initialResponseJson = error.responseJson;
    const recordedGates = jevDiagnostics.used ? applyComputedGates(jevDiagnostics.phases.flatMap((phase) => phase.gates), settings, { status: jevDiagnostics.status, error: jevDiagnostics.error }) : [];
    await recordTurnRun(makeRunBase(isTimeout ? "timeout" : isEmptyDirective || isAborted ? "skipped" : "error", startedAt, {
      channel: "director",
      generationType,
      connectionId: target?.connectionId ?? settings.connectionId,
      connectionName: target?.connectionName,
      model: target?.model,
      error: message,
      ...runLogWorldInfoPatch(worldInfoDiagnostics),
      jev: jevDiagnostics.used ? { ...jevDiagnostics, gates: recordedGates, gateCount: recordedGates.length } : null,
      trace: turnTrace
    }), userId, settings);
    if (!isAborted)
      spindle.log.warn(`LumiWorld interceptor skipped injection: ${message}`);
    return messages;
  } finally {
    emitTurnPhase(userId, chatId, "idle");
    directorBusy.release(busyKey);
  }
}
async function regenerateDirective(userId, settings, target, prepared, originalDirective, repair, records, options = {}) {
  const violated = records.filter((record) => ["player_agency", "user_intent_arbitration", "continuity_guard", "duplicate_suppression", "intensity_boundary", "director_verification"].includes(record.gateId) && (record.usedFallback || ["violation", "repeats", "near_duplicate", "out_of_range", "follows_world", true].includes(record.value))).map((record) => record.usedFallback ? `- ${record.label}: inconclusive; Jev could not confirm this check${record.confidence != null ? ` (confidence ${record.confidence.toFixed(2)})` : ""}` : `- ${record.label}: ${String(record.value)}`).join(`
`);
  const repairMessages = [
    ...prepared.controllerMessages,
    {
      role: "user",
      content: [
        "Revise this complete original Director note:",
        `<draft_directive>
${originalDirective}
</draft_directive>`,
        `Repair it with this action: ${repair.action}.`,
        repair.reason,
        violated ? `Blocking or inconclusive checks:
${violated}` : "",
        "An inconclusive check is not a confirmed violation. Make the scene timing and the player's completed action unambiguous while keeping sound parts of the draft.",
        "Preserve unaffected beats. Preserve the actor, target, objects, and completed outcome in the latest player chat action exactly. Do not redirect a finished action or decide the player's next action.",
        "Return only the corrected directive, preferably as JSON with director_note and an optional specific thread_label. There is no LumiWorld output length limit."
      ].filter(Boolean).join(`
`)
    }
  ];
  const promptJson = jsonText(repairMessages);
  const startedAt = Date.now();
  try {
    const repaired = await callController(userId, settings, target, repairMessages, options);
    return {
      directive: repaired.directive,
      threadLabel: repaired.threadLabel,
      statePatch: repaired.statePatch,
      durationMs: repaired.durationMs,
      error: null,
      promptJson,
      responseJson: repaired.responseJson
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    spindle.log.warn(`LumiWorld repair attempt failed: ${message}`);
    return {
      directive: null,
      threadLabel: null,
      statePatch: null,
      durationMs: Date.now() - startedAt,
      error: message,
      promptJson,
      responseJson: error instanceof EmptyControllerDirectiveError ? error.responseJson : null
    };
  }
}
async function runJevTest(userId, patch) {
  const baseSettings = await loadSettings(userId);
  const settings = normalizeSettings({ ...baseSettings, ...patch });
  const startedAt = Date.now();
  const jevRun = await prepareJev({ ...settings, jev: { ...settings.jev, enabled: true } }, userId);
  if (!jevRun.enabled || !jevRun.config || !jevRun.evaluate) {
    send({ type: "jev_test_result", ok: false, error: jevRun.error ?? "The Decision connection is unavailable." }, userId ?? undefined);
    return;
  }
  const smoke = buildJevSmokeRequest();
  const outcome = await callJev({
    config: jevRun.config,
    state: smoke.state,
    questions: smoke.questions,
    evaluate: jevRun.evaluate,
    userId: userId ?? undefined,
    timeoutMs: settings.jev.timeoutMs,
    budgetMs: MAX_JEV_PHASE_MS
  });
  if (!outcome.ok || !outcome.response) {
    send({ type: "jev_test_result", ok: false, error: outcome.error ?? "The Decision model did not answer." }, userId ?? undefined);
    return;
  }
  const answer = outcome.response.answers.connectivity;
  if (!answer || answer.type !== "noul") {
    send({ type: "jev_test_result", ok: false, error: "The Decision model did not answer the test question." }, userId ?? undefined);
    return;
  }
  send({
    type: "jev_test_result",
    ok: true,
    latencyMs: Date.now() - startedAt,
    model: outcome.response.model ?? (jevRun.config.model.trim() || jevRun.connection?.model || "Unknown model"),
    provider: jevRun.connection?.provider ?? "Decision connection",
    answer: answer.noul >= 0.5 ? "yes" : "no",
    confidence: Math.max(answer.noul, 1 - answer.noul)
  }, userId ?? undefined);
}
function tryRegisterInterceptor() {
  if (interceptorRegistered)
    return;
  if (!permissionHas("interceptor"))
    return;
  spindle.registerInterceptor(handleInterceptor, INTERCEPTOR_PRIORITY);
  interceptorRegistered = true;
  spindle.log.info("LumiWorld interceptor registered.");
}
async function runControllerTest(userId, patch) {
  const baseSettings = await loadSettings(userId);
  const settings = normalizeSettings({ ...baseSettings, ...patch });
  const startedAt = Date.now();
  if (!permissionHas("generation")) {
    const error = "Generation permission is not granted.";
    await recordRun(makeRunBase("test_error", startedAt, { channel: "director", generationType: "test", error }), userId, settings);
    send({ type: "test_result", ok: false, error }, userId ?? undefined);
    return;
  }
  const connection = await getConnection(settings.connectionId, userId);
  const target = resolveControllerTarget(settings, connection);
  if (!target.ok) {
    await recordRun(makeRunBase("test_error", startedAt, { channel: "director", generationType: "test", connectionId: settings.connectionId, error: target.reason }), userId, settings);
    send({ type: "test_result", ok: false, error: target.reason }, userId ?? undefined);
    return;
  }
  try {
    const snapshot = formatPromptForController([
      { role: "system", content: "You are running a short LumiWorld controller smoke test." },
      { role: "user", content: "The player opens an ancient observatory door during a storm. Decide how the world reacts." }
    ], settings.maxInputChars);
    const controllerMessages = buildControllerMessages(settings, snapshot, {
      generationType: "normal",
      chatId: "lumiworld-test",
      connectionId: target.connectionId
    });
    const { directive, durationMs } = await callController(userId, settings, target, controllerMessages);
    await recordRun(makeRunBase("test_success", startedAt, {
      channel: "director",
      generationType: "test",
      durationMs,
      connectionId: target.connectionId,
      connectionName: target.connectionName,
      model: target.model,
      directivePreview: makeDirectivePreview(directive)
    }), userId, settings);
    send({
      type: "test_result",
      ok: true,
      directive,
      durationMs,
      model: target.model,
      connectionName: target.connectionName
    }, userId ?? undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordRun(makeRunBase(error instanceof ControllerTimeoutError ? "timeout" : "test_error", startedAt, {
      channel: "director",
      generationType: "test",
      connectionId: target.connectionId,
      connectionName: target.connectionName,
      model: target.model,
      error: message
    }), userId, settings);
    send({ type: "test_result", ok: false, error: message }, userId ?? undefined);
  }
}
tryRegisterInterceptor();
permissionsApi()?.onChanged?.(({ permission, granted }) => {
  if (permission === "interceptor" && granted)
    tryRegisterInterceptor();
  pushState(lastFrontendUserId);
});
spindle.on?.("DECISION_CONNECTION_CHANGED", (_payload, eventUserId) => {
  if (eventUserId)
    pushState(eventUserId);
});
spindle.on?.("GENERATION_STARTED", (payload, eventUserId) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId)
    return;
  const chatKey = generationChatKey(userId, chatId);
  const previous = activeGenerationIds.get(chatKey);
  if (previous && previous !== generationId) {
    const previousKey = generationCommitKey(userId, chatId, previous);
    const hadPendingState = Boolean(pendingCommits.get(previousKey)?.nextState);
    pendingCommits.delete(previousKey);
    generationSpatialContexts.delete(previousKey);
    const previousRunId = generationRunIds.get(previousKey);
    generationRunIds.delete(previousKey);
    if (previousRunId)
      patchRunTrace(userId, previousRunId, {
        generationOutcome: "superseded",
        worldStateOutcome: hadPendingState ? "discarded" : "not_used"
      });
  }
  activeGenerationIds.set(chatKey, generationId);
  activeUserChats.set(userId, chatId);
});
async function runBackgroundSpatialSync(options) {
  const { userId, chatId, generationId, messageId, swipeId, assistantReply, spatialContext } = options;
  if (!permissionHas("generation"))
    return;
  const settings = await loadSettings(userId);
  if (!settings.worldStateEnabled || !settings.spatialTrackingEnabled || !settings.backgroundSpatialSync)
    return;
  const connection = await getConnection(settings.connectionId, userId);
  const target = resolveControllerTarget(settings, connection);
  if (!target.ok)
    return;
  const lockKey = directorBusyKey(userId, chatId);
  if (!spatialSyncBusy.acquire(lockKey))
    return;
  const controller = new AbortController;
  const timer = setTimeout(() => controller.abort(), BACKGROUND_SPATIAL_SYNC_TIMEOUT_MS);
  try {
    const beforeDoc = await loadWorldStateDocument(storageApi(), chatId, userId, true);
    const messages = buildBackgroundSpatialSyncMessages({
      previousSpatialSummary: projectSpatialState(beforeDoc.state),
      location: beforeDoc.state.location,
      latestPlayerAction: spatialContext?.latestPlayerAction ?? null,
      assistantReply,
      userName: spatialContext?.userName || "User",
      characterName: spatialContext?.characterName || "Character"
    });
    const response = await spindle.generate.raw({
      provider: target.provider,
      model: target.model,
      connection_id: target.connectionId,
      userId,
      messages,
      parameters: { temperature: 0.1 },
      reasoning: { source: "off" },
      signal: controller.signal
    });
    const activeGen = activeGenerationIds.get(generationChatKey(userId, chatId));
    if (activeGen && activeGen !== generationId)
      return;
    const spatialPatch = parseSpatialPatchFromResponse(response);
    if (!spatialPatch)
      return;
    const latestDoc = await loadWorldStateDocument(storageApi(), chatId, userId, true);
    const nextSpace = applySpatialPatch(latestDoc.state.space, spatialPatch, latestDoc.state.turn, Boolean(latestDoc.state.lockedFields.space));
    const nextState = { ...latestDoc.state, space: nextSpace, updatedAt: Date.now() };
    const updatedDoc = messageId ? recordWorldStateCheckpoint(latestDoc, {
      messageId,
      swipeId,
      parentMessageId: spatialContext?.parentMessageId ?? null,
      state: nextState,
      committedAt: Date.now()
    }) : { ...latestDoc, state: nextState };
    await saveWorldStateDocument(storageApi(), chatId, updatedDoc, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: updatedDoc.state,
      checkpointCount: updatedDoc.checkpoints.length
    }, userId);
  } catch (error) {
    spindle.log.warn(`LumiWorld background spatial sync skipped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    clearTimeout(timer);
    spatialSyncBusy.release(lockKey);
  }
}
spindle.on?.("GENERATION_ENDED", (payload, eventUserId) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId)
    return;
  const chatKey = generationChatKey(userId, chatId);
  if (activeGenerationIds.get(chatKey) === generationId)
    activeGenerationIds.delete(chatKey);
  const commitKey = generationCommitKey(userId, chatId, generationId);
  const pending = pendingCommits.get(commitKey);
  pendingCommits.delete(commitKey);
  const spatialContext = generationSpatialContexts.get(commitKey) ?? null;
  generationSpatialContexts.delete(commitKey);
  const runId = generationRunIds.get(commitKey);
  generationRunIds.delete(commitKey);
  const event = payload;
  const failed = !!event.error;
  const replyText = typeof event.content === "string" ? event.content : null;
  const messageId = typeof event.messageId === "string" && event.messageId.trim() ? event.messageId.trim() : null;
  const swipeId = Number.isFinite(Number(event.swipeId ?? event.swipe_id)) ? Math.max(0, Math.floor(Number(event.swipeId ?? event.swipe_id))) : 0;
  const hasWorldCommit = Boolean(pending?.nextState && pending?.doc);
  const patch = {
    generationOutcome: failed ? "failed" : "completed",
    generationError: failed ? String(event.error) : null,
    finalReply: replyText,
    messageId,
    worldStateOutcome: hasWorldCommit ? failed ? "discarded" : "saved" : "not_used"
  };
  if (failed) {
    if (runId)
      patchRunTrace(userId, runId, patch);
    return;
  }
  const triggerBackgroundSync = () => {
    if (replyText && replyText.trim()) {
      runBackgroundSpatialSync({
        userId,
        chatId,
        generationId,
        messageId,
        swipeId,
        assistantReply: replyText,
        spatialContext
      });
    }
  };
  if (!pending) {
    if (runId)
      patchRunTrace(userId, runId, patch);
    triggerBackgroundSync();
    return;
  }
  const tasks = [];
  if (hasWorldCommit && pending.doc && pending.nextState) {
    const updatedDoc = messageId ? recordWorldStateCheckpoint(pending.doc, {
      messageId,
      swipeId,
      parentMessageId: pending.parentMessageId,
      state: pending.nextState,
      committedAt: Date.now()
    }) : { ...pending.doc, state: pending.nextState };
    tasks.push(saveWorldStateDocument(storageApi(), pending.chatId, updatedDoc, pending.userId).then(() => {
      send({
        type: "world_state_updated",
        chatId: pending.chatId,
        worldState: updatedDoc.state,
        checkpointCount: updatedDoc.checkpoints.length
      }, pending.userId);
    }));
  }
  if (pending.consumeOneShot || pending.consumeForce || pending.resetCadence || pending.incrementCadence) {
    tasks.push(loadChatNotes(pending.chatId, pending.userId).then(async (notes) => {
      const notePatch = {};
      if (pending.consumeOneShot)
        notePatch.oneShotNote = "";
      if (pending.consumeForce)
        notePatch.forceNextTurn = false;
      if (pending.resetCadence)
        notePatch.turnsSinceDirector = 0;
      else if (pending.incrementCadence)
        notePatch.turnsSinceDirector = notes.turnsSinceDirector + 1;
      const saved = await saveChatNotes(pending.chatId, notePatch, pending.userId);
      send({ type: "chat_notes_updated", chatId: pending.chatId, chatNotes: saved }, pending.userId);
    }));
  }
  Promise.all(tasks).then(() => {
    if (runId)
      return patchRunTrace(userId, runId, patch);
  }).then(() => triggerBackgroundSync()).catch((error) => {
    spindle.log.warn(`LumiWorld could not commit post-generation state: ${error instanceof Error ? error.message : String(error)}`);
    if (runId)
      patchRunTrace(userId, runId, { ...patch, worldStateOutcome: hasWorldCommit ? "save_failed" : "not_used" });
  });
});
spindle.on?.("GENERATION_STOPPED", (payload, eventUserId) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId)
    return;
  const chatKey = generationChatKey(userId, chatId);
  if (activeGenerationIds.get(chatKey) === generationId)
    activeGenerationIds.delete(chatKey);
  const commitKey = generationCommitKey(userId, chatId, generationId);
  const pending = pendingCommits.get(commitKey);
  const hadPendingState = Boolean(pending?.nextState);
  pendingCommits.delete(commitKey);
  generationSpatialContexts.delete(commitKey);
  const runId = generationRunIds.get(commitKey);
  generationRunIds.delete(commitKey);
  if (runId)
    patchRunTrace(userId, runId, {
      generationOutcome: "stopped",
      finalReply: typeof payload.content === "string" ? payload.content : null,
      worldStateOutcome: hadPendingState ? "discarded" : "not_used"
    });
});
spindle.on?.("MESSAGE_SWIPED", (payload, eventUserId) => {
  const userId = eventUserId || lastFrontendUserId;
  const chatId = extractChatId(payload);
  if (!userId || !chatId || !payload || typeof payload !== "object")
    return;
  const event = payload;
  const messageId = typeof event.message?.id === "string" ? event.message.id.trim() : "";
  const action = event.action;
  if (!messageId || !action || !["added", "updated", "deleted", "navigated"].includes(action))
    return;
  const swipeId = Number.isFinite(Number(event.swipeId)) ? Math.max(0, Math.floor(Number(event.swipeId))) : 0;
  const activeSwipeId = Number.isFinite(Number(event.message?.swipe_id)) ? Math.max(0, Math.floor(Number(event.message?.swipe_id))) : swipeId;
  loadWorldStateDocument(storageApi(), chatId, userId, true).then(async (doc) => {
    const synced = syncWorldStateForSwipe(doc, messageId, swipeId, action, activeSwipeId);
    if (synced === doc)
      return;
    await saveWorldStateDocument(storageApi(), chatId, synced, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: synced.state,
      checkpointCount: synced.checkpoints.length
    }, userId);
  }).catch(() => {});
});
spindle.on?.("MESSAGE_DELETED", (payload, eventUserId) => {
  const userId = eventUserId || lastFrontendUserId;
  const chatId = extractChatId(payload);
  if (!userId || !chatId || !payload || typeof payload !== "object")
    return;
  const obj = payload;
  const ids = [];
  for (const key of ["messageId", "message_id"]) {
    if (typeof obj[key] === "string" && obj[key].trim())
      ids.push(obj[key].trim());
  }
  if (obj.message && typeof obj.message === "object" && typeof obj.message.id === "string") {
    ids.push(String(obj.message.id).trim());
  }
  for (const key of ["messageIds", "message_ids"]) {
    if (Array.isArray(obj[key])) {
      for (const id of obj[key]) {
        if (typeof id === "string" && id.trim())
          ids.push(id.trim());
      }
    }
  }
  if (ids.length === 0)
    return;
  loadWorldStateDocument(storageApi(), chatId, userId, true).then(async (doc) => {
    const rolled = rollbackWorldStateForDeletedMessages(doc, ids);
    if (rolled === doc)
      return;
    await saveWorldStateDocument(storageApi(), chatId, rolled, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: rolled.state,
      checkpointCount: rolled.checkpoints.length
    }, userId);
  }).catch(() => {});
});
spindle.on?.("CHAT_FORKED", (payload, eventUserId) => {
  const userId = eventUserId || lastFrontendUserId;
  if (!userId || !payload || typeof payload !== "object")
    return;
  const obj = payload;
  const sourceChatId = typeof obj.sourceChatId === "string" ? obj.sourceChatId.trim() : "";
  const forkedChatId = typeof obj.forkedChatId === "string" ? obj.forkedChatId.trim() : "";
  const forkedAtMessageId = typeof obj.forkedAtMessageId === "string" ? obj.forkedAtMessageId.trim() : null;
  if (!sourceChatId || !forkedChatId)
    return;
  Promise.all([
    loadWorldStateDocument(storageApi(), sourceChatId, userId, true),
    loadChatNotes(sourceChatId, userId)
  ]).then(async ([sourceDoc, sourceNotes]) => {
    const forkedDoc = forkWorldStateDocument(sourceDoc, forkedAtMessageId);
    await saveWorldStateDocument(storageApi(), forkedChatId, forkedDoc, userId);
    if (sourceNotes.chatNotes.trim()) {
      await saveChatNotes(forkedChatId, {
        chatNotes: sourceNotes.chatNotes,
        oneShotNote: "",
        forceNextTurn: false,
        turnsSinceDirector: 0
      }, userId);
    }
  }).catch((error) => {
    spindle.log.warn(`LumiWorld could not copy forked chat state: ${error instanceof Error ? error.message : String(error)}`);
  });
});
spindle.on?.("CHAT_SWITCHED", (payload, eventUserId) => {
  const userId = eventUserId || lastFrontendUserId;
  if (!userId)
    return;
  const chatId = extractChatId(payload);
  activeUserChats.set(userId, chatId);
  rememberChatUser(chatId, userId);
  pushState(userId, chatId);
});
spindle.on?.("USER_LOGGED_OUT", (payload, eventUserId) => {
  const loggedOutUserId = extractContextUserId(payload) ?? (typeof eventUserId === "string" && eventUserId.trim() ? eventUserId.trim() : null);
  if (!loggedOutUserId)
    return;
  if (lastFrontendUserId === loggedOutUserId)
    lastFrontendUserId = null;
});
function registerCommands() {
  const commands = spindle.commands;
  if (!commands || typeof commands.register !== "function")
    return;
  try {
    commands.register([
      {
        id: "lumiworld.oneshot_note",
        label: "LumiWorld: Steer next reply (one-shot note)",
        description: "Add private guidance for LumiWorld's next Director note in this chat; clears automatically after the reply lands.",
        keywords: ["lumiworld", "director", "note", "steer", "one-shot"],
        scope: "chat"
      },
      {
        id: "lumiworld.force_next",
        label: "LumiWorld: Direct next reply (force run)",
        description: "Toggle forcing the Director on the very next reply in this chat, bypassing cadence and Jev smart skipping.",
        keywords: ["lumiworld", "director", "force", "next", "cadence"],
        scope: "chat"
      },
      {
        id: "lumiworld.toggle_director",
        label: "LumiWorld: Toggle Director on/off",
        description: "Enable or disable automatic LumiWorld Director notes.",
        keywords: ["lumiworld", "director", "toggle", "enable", "disable"],
        scope: "global"
      },
      {
        id: "lumiworld.reset_world_state",
        label: "LumiWorld: Reset scene state for this chat",
        description: "Clear the saved World State ledger and checkpoints for the active chat.",
        keywords: ["lumiworld", "world", "scene", "state", "reset"],
        scope: "chat"
      }
    ]);
    commands.onInvoked?.(async (commandId, ctx = {}) => {
      const chatId = extractChatId(ctx) ?? (lastFrontendUserId ? activeUserChats.get(lastFrontendUserId) ?? null : null);
      const userId = resolveUserId(chatId, extractContextUserId(ctx));
      if (!userId)
        return;
      const toast = spindle.toast;
      const promptApi = spindle.prompt;
      const modalApi = spindle.modal;
      if (commandId === "lumiworld.toggle_director") {
        const current = await loadSettings(userId);
        const next = await saveSettings({ enabled: !current.enabled }, userId);
        await pushState(userId, chatId);
        toast?.info?.(`LumiWorld Director ${next.enabled ? "enabled" : "disabled"}.`, { title: "LumiWorld", userId });
        return;
      }
      if (!chatId) {
        toast?.warning?.("Open a chat first to use this LumiWorld command.", { title: "LumiWorld", userId });
        return;
      }
      if (commandId === "lumiworld.oneshot_note") {
        const current = await loadChatNotes(chatId, userId);
        const result = await promptApi?.input?.({
          title: "LumiWorld One-Shot Note",
          message: "Private guidance for the next reply in this chat. Clears automatically once the reply lands.",
          placeholder: "e.g. Have the lights flicker and bring the captain to the door.",
          defaultValue: current.oneShotNote,
          submitLabel: "Save note",
          multiline: true,
          userId
        });
        if (!result || result.cancelled)
          return;
        const saved = await saveChatNotes(chatId, { oneShotNote: result.value ?? "" }, userId);
        send({ type: "chat_notes_updated", chatId, chatNotes: saved }, userId);
        toast?.success?.(saved.oneShotNote ? "One-shot note queued for next reply." : "One-shot note cleared.", { title: "LumiWorld", userId });
        return;
      }
      if (commandId === "lumiworld.force_next") {
        const current = await loadChatNotes(chatId, userId);
        const saved = await saveChatNotes(chatId, { forceNextTurn: !current.forceNextTurn }, userId);
        send({ type: "chat_notes_updated", chatId, chatNotes: saved }, userId);
        toast?.info?.(saved.forceNextTurn ? "Director will run on the next reply." : "Force next reply cancelled.", { title: "LumiWorld", userId });
        return;
      }
      if (commandId === "lumiworld.reset_world_state") {
        const confirm = modalApi?.confirm ? await modalApi.confirm({
          title: "Reset Scene State",
          message: "Clear LumiWorld's saved location, tension, danger, cast, threads, hooks, pressures, relationships, and checkpoints for this chat?",
          variant: "danger",
          confirmLabel: "Reset",
          userId
        }) : { confirmed: true };
        if (!confirm?.confirmed)
          return;
        const fresh = defaultWorldStateDocument();
        await saveWorldStateDocument(storageApi(), chatId, fresh, userId);
        send({ type: "world_state_updated", chatId, worldState: fresh.state, checkpointCount: 0 }, userId);
        toast?.success?.("Scene state reset for this chat.", { title: "LumiWorld", userId });
      }
    });
  } catch (error) {
    spindle.log.warn(`LumiWorld could not register commands: ${error instanceof Error ? error.message : String(error)}`);
  }
}
registerCommands();
permissionsApi()?.onDenied?.(({ permission, operation }) => {
  spindle.log.warn(`LumiWorld permission denied for ${operation}: ${permission}`);
});
spindle.onFrontendMessage(async (raw, userId) => {
  lastFrontendUserId = userId;
  const message = raw;
  if ("chatId" in message) {
    const incomingChatId = typeof message.chatId === "string" && message.chatId.trim() ? message.chatId.trim() : null;
    if (message.chatId !== undefined)
      activeUserChats.set(userId, incomingChatId);
    rememberChatUser(incomingChatId, userId);
  }
  try {
    await ensureFolders(userId);
    switch (message.type) {
      case "ready":
      case "refresh_state":
        await pushState(userId, message.chatId !== undefined ? message.chatId ?? null : undefined);
        break;
      case "save_settings":
        try {
          const settings = await saveSettings(message.settings, userId);
          send({ type: "settings_saved", revision: message.revision, settings }, userId);
          await pushState(userId);
        } catch (error) {
          send({
            type: "settings_save_error",
            revision: message.revision,
            message: error instanceof Error ? error.message : String(error)
          }, userId);
        }
        break;
      case "save_chat_notes": {
        const saved = await saveChatNotes(message.chatId, message.patch, userId);
        send({ type: "chat_notes_updated", chatId: message.chatId, chatNotes: saved }, userId);
        break;
      }
      case "force_next_turn": {
        const saved = await saveChatNotes(message.chatId, { forceNextTurn: message.enabled }, userId);
        send({ type: "chat_notes_updated", chatId: message.chatId, chatNotes: saved }, userId);
        break;
      }
      case "update_world_state": {
        const doc = await loadWorldStateDocument(storageApi(), message.chatId, userId, true);
        const nextState = applyManualWorldStateEdit(doc.state, message.patch);
        const updatedDoc = { ...doc, state: nextState };
        await saveWorldStateDocument(storageApi(), message.chatId, updatedDoc, userId);
        send({
          type: "world_state_updated",
          chatId: message.chatId,
          worldState: updatedDoc.state,
          checkpointCount: updatedDoc.checkpoints.length
        }, userId);
        break;
      }
      case "reset_world_state": {
        const fresh = defaultWorldStateDocument();
        await saveWorldStateDocument(storageApi(), message.chatId, fresh, userId);
        send({
          type: "world_state_updated",
          chatId: message.chatId,
          worldState: fresh.state,
          checkpointCount: 0
        }, userId);
        break;
      }
      case "apply_jev_preset": {
        const current = await loadSettings(userId);
        const nextJev = applyJevPreset(current.jev, message.presetId);
        const settings = await saveSettings({ jev: nextJev }, userId);
        await pushState(userId);
        send({ type: "settings_saved", revision: 0, settings }, userId);
        break;
      }
      case "test_controller":
        await runControllerTest(userId, message.settings);
        await pushState(userId);
        break;
      case "test_jev":
        await runJevTest(userId, message.settings);
        await pushState(userId);
        break;
      case "get_decision_models":
        await pushDecisionModels(message.connectionId, userId, message.requestId);
        break;
    }
  } catch (error) {
    const description = error instanceof Error ? error.message : "Unknown LumiWorld error.";
    spindle.log.error(`LumiWorld backend error: ${description}`);
    send({ type: "error", message: description }, userId);
  }
});
spindle.log.info("LumiWorld loaded.");
