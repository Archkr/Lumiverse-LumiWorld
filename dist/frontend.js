// src/shared.ts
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

// src/gates.ts
var GATE_CATEGORY_LABELS = {
  director_control: "Director control",
  guardrails: "Guardrails",
  state_accuracy: "State accuracy",
  narrative: "Narrative direction",
  world: "World progression"
};
var GATE_CATEGORY_ORDER = [
  "director_control",
  "guardrails",
  "state_accuracy",
  "narrative",
  "world"
];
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
  choice("environment_conditions", "Environment and conditions", "world", "gate", "Should the environment change during this turn — weather, light, temperature, or the condition of the location?", "Lets the world react physically without the Director decorating every reply with weather.", {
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

// src/world-state.ts
var WORLD_STATE_VERSION = 2;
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
function formatClockMinutes(minutes) {
  const total = Math.max(0, Math.floor(minutes));
  if (total < 60)
    return `${total}m`;
  const days = Math.floor(total / 1440);
  const hours = Math.floor(total % 1440 / 60);
  const mins = total % 60;
  const parts = [];
  if (days > 0)
    parts.push(`${days}d`);
  if (hours > 0)
    parts.push(`${hours}h`);
  if (mins > 0)
    parts.push(`${mins}m`);
  return parts.join(" ");
}

// src/frontend.ts
var VERSION = "0.6.0";
var GUIDE_DEFINITION = {
  title: "LumiWorld Guide",
  markdown: [
    "# LumiWorld v0.6 Guide",
    "",
    "LumiWorld maintains a per-chat **World State** ledger and spatial map, and prepares a private **Director note** before your chat model writes its next reply.",
    "",
    "## Topics",
    "- [World State & Physical Space](world-state.md) — Scene ledger, Visual Zone Map, per-field locks, background spatial sync, timeline checkpoints, and per-chat / one-shot notes.",
    "- [Director Setup & Context](director.md) — Connections, strong-target routing, triggers, cache-friendly placement, cadence, context toggles, and prompt presets.",
    "- [Jev & Decision Models](jev.md) — Native Decision providers, quick presets, confidence floors, verification guardrails, and turn diagnostics.",
    "- [Shortcuts & Troubleshooting](shortcuts.md) — Command Palette actions, Prompt Breakdown inspection, and common tips.",
    "",
    "## Three Views",
    "- **World**: Your live play dashboard — inspect, edit, or lock the scene (location, tension, danger, clock), view the Visual Zone Map, steer the next reply with one-shot or per-chat notes, and review story threads, hooks, pressures, cast, and relationships.",
    "- **Director**: Set up your Director connection, inspect recent Director turns, choose triggers/placement/cadence, manage context & physical-space tracking switches, global notes, and prompt presets.",
    "- **Jev**: Optional fast System-1 adviser — inspect the last turn trace, switch quick presets, and tune verification guardrails and decisions."
  ].join(`
`),
  pages: [
    {
      path: "world-state.md",
      title: "World State & Physical Space",
      markdown: [
        "# World State & Physical Space",
        "",
        "LumiWorld saves a per-chat World State ledger (`chats/<chatId>/world.json`) that works standalone via structured Director `state_patch` output and with Jev enabled.",
        "",
        "## Tracked Scene Fields",
        "- **Location**, **Tension** (`0–5`), **Danger** (`0–5`), and **In-world Clock** (`+15m`, `+1h`, `+1d`, reset).",
        "- **Present Cast**, **Story Threads**, **Open Hooks**, **Offscreen Pressures**, and **Relationships** (`-10` to `+10`).",
        "- **Physical Space & Blocking**: room layout/barriers, named zones, prop states, and per-character zone, posture, facing/proximity, and held items.",
        "",
        "## Visual Zone Map & Locks",
        "- Characters and props group visually by zone with one-click zone moves and inline posture editing.",
        "- Lock any field, room layout, or individual character so automatic updates never overwrite manual edits.",
        "- Enable **Sync space after each reply (background)** in Director settings for a lightweight async reconciliation pass after each assistant reply with zero wait time added to generation.",
        "",
        "## Timeline Checkpoints & Notes",
        "- Commits are staged during interception and saved with `(messageId, swipeId)` checkpoints only after a reply succeeds.",
        "- Swipes, message deletions, and chat forks automatically keep the ledger synced.",
        "- **One-shot notes** steer the next reply (bypassing cadence and Jev skips) and clear automatically once it lands; **Chat notes** stay isolated to the current chat.",
        "",
        "[Back to overview](index.md)"
      ].join(`
`)
    },
    {
      path: "director.md",
      title: "Director Setup & Context",
      markdown: [
        "# Director Setup & Context",
        "",
        "## Connections & Routing",
        "- Choose a saved Lumiverse LLM connection (organized by your Lumiverse folders when available) and an optional model override.",
        "- Configure an optional **Strong Director** target for Jev's **Model routing** gate when a turn warrants a stronger model.",
        "",
        "## Placement & Cadence",
        "- **Before last user message (default)**: keeps prefix KV caches warm and improves adherence.",
        "- **After chat history**, **At chat history depth**, and **Top of prompt (Legacy)** are also available, along with **System** or **User** role selection.",
        "- Set **Run cadence** above `1` to run every N turns unless forced or steered with a one-shot note.",
        "",
        "## Context Sources",
        "- **Character** & **User persona**: active card description/personality and persona details.",
        "- **Activated World Info**: parallel-fetched lore entries active for the current turn.",
        "- **Long-term chat memories**: semantically recalled earlier conversation chunks when Lumiverse chat vectorization is enabled.",
        "- **Scene state ledger**: feeds the current World State back into the Director.",
        "",
        "## Prompt Presets",
        "- Create named system/user template presets under **Advanced settings → Prompt templates** while keeping **Built-in default** read-only.",
        "",
        "[Back to overview](index.md)"
      ].join(`
`)
    },
    {
      path: "jev.md",
      title: "Jev & Decision Models",
      markdown: [
        "# Jev & Decision Models",
        "",
        "Jev uses Lumiverse's native **Decision connections** (`decisions-v1`). Built-in providers include **OpenRouter**, **NanoGPT**, **TypeSafe**, and **Inception** (Mercury Decide).",
        "",
        "## Quick Presets",
        "- **Core**: balanced default guardrails and smart triggering.",
        "- **Lite**: minimal gating for lower latency.",
        "- **Strict**: tighter continuity, agency, and boundary verification.",
        "- **Storyteller**: enables narrative pacing, hooks, callbacks, and world progression guidance.",
        "",
        "## How a Turn Runs",
        "1. **Pre-Director batch**: smart trigger, context filtering, compaction, model routing, and narrative guidance in one request.",
        "2. **Director draft**: writes the private note and optional `state_patch` / `spatial_patch`.",
        "3. **Verification batch**: checks player agency, continuity, duplicates, intent, and boundaries; triggers at most one bounded repair + recheck if needed.",
        "",
        "Inspect **Last recorded Jev turn** to review exact answers, probabilities, confidence floors, tokens, and fallbacks.",
        "",
        "[Back to overview](index.md)"
      ].join(`
`)
    },
    {
      path: "shortcuts.md",
      title: "Shortcuts & Troubleshooting",
      markdown: [
        "# Shortcuts & Troubleshooting",
        "",
        "## Command Palette (`Cmd/Ctrl+K`)",
        "- **LumiWorld: Steer next reply (one-shot note)** — queue private guidance for the next reply.",
        "- **LumiWorld: Direct next reply (force run)** — bypass cadence and Jev smart skipping on the next reply.",
        "- **LumiWorld: Toggle Director on/off** — enable or disable automatic Director notes globally.",
        "- **LumiWorld: Reset scene state for this chat** — clear the active chat's World State and checkpoints.",
        "",
        "## Inspecting Output",
        "- Open Lumiverse's **Prompt Breakdown** after a reply and look for **LumiWorld Director** at its inserted index.",
        "- Prompt previews and dry runs automatically skip both the Director and Jev.",
        "",
        "## Troubleshooting",
        "- If a connection or permission warning appears at the top of the drawer, grant the listed permission in **Settings → Extensions**.",
        "- If a Director call times out, fails, or is cancelled, Lumiverse continues the normal reply without blocking.",
        "",
        "[Back to overview](index.md)"
      ].join(`
`)
    }
  ]
};
var ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5.5"/><path d="M7.35 9.06A10.2 3.3 0 1 0 16.65 9.06" transform="rotate(-28 12 12)"/><path d="M5.8 2.9c.25 1.35.95 2.05 2.3 2.3-1.35.25-2.05.95-2.3 2.3-.25-1.35-.95-2.05-2.3-2.3 1.35-.25 2.05-.95 2.3-2.3Z" fill="currentColor" stroke="none"/><circle cx="18.4" cy="17.6" r="1.05" fill="currentColor" stroke="none"/></svg>`;
var LABELS = {
  normal: "New reply",
  continue: "Continue",
  regenerate: "Regenerate",
  swipe: "Swipe",
  impersonate: "Impersonate"
};
var CSS = `
.lw-root { box-sizing:border-box; container:director / inline-size; width:100%; min-width:0; padding:8px 6px 0; color:var(--lumiverse-text); font:13px/1.5 var(--lumiverse-font-family,system-ui,sans-serif); }
.lw-root *, .lw-root *::before, .lw-root *::after { box-sizing:border-box; }
.lw-root [hidden] { display:none; }
.lw-shell { width:100%; max-width:720px; min-width:0; margin:0 auto; }
.lw-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:4px 0 18px; }
.lw-brand { display:flex; align-items:center; gap:12px; min-width:0; }
.lw-icon { display:grid; place-items:center; width:40px; height:40px; flex:none; border-radius:12px; color:var(--lumiverse-primary-text); background:var(--lumiverse-primary-soft); }
.lw-icon svg { width:25px; height:25px; }
.lw-title { margin:0; font-size:22px; line-height:1.2; font-weight:650; letter-spacing:-.5px; }
.lw-title-row { display:flex; align-items:center; gap:8px; }
.lw-tabs { position:sticky; top:0; z-index:2; display:flex; gap:2px; margin:2px 0 16px; padding:3px; border:1px solid var(--lumiverse-border); border-radius:10px; background:var(--lumiverse-surface-raised); }
html[data-glass] .lw-tabs { backdrop-filter:blur(var(--lcs-glass-blur,8px)) saturate(var(--lcs-liquid-saturation,1)) var(--lcs-liquid-filter, ); -webkit-backdrop-filter:blur(var(--lcs-glass-blur,8px)) saturate(var(--lcs-liquid-saturation,1)) var(--lcs-liquid-filter, ); }
.lw-tab { position:relative; flex:1 1 0; display:flex; align-items:center; justify-content:center; min-width:0; min-height:34px; padding:6px 10px; border:0; border-radius:7px; color:var(--lumiverse-text-muted); background:transparent; font:inherit; font-size:12.5px; font-weight:600; cursor:pointer; transition:background .15s,color .15s; }
.lw-tab-content { display:inline-flex; align-items:center; gap:7px; min-width:0; max-width:100%; }
.lw-tab-label { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lw-tab-dot { flex:none; width:6px; height:6px; border-radius:50%; }
.lw-tab:hover { color:var(--lumiverse-text); background:var(--lumiverse-fill-hover); }
.lw-tab[aria-selected="true"] { color:var(--lumiverse-primary-text); background:var(--lumiverse-primary-soft); box-shadow:inset 0 0 0 1px var(--lumiverse-primary-muted); }
.lw-tab:focus-visible { outline:2px solid var(--lumiverse-primary); outline-offset:2px; }

.lw-view-head { display:grid; gap:6px; margin:0 0 16px; }
.lw-view-title { margin:0; font-size:15px; font-weight:650; letter-spacing:-.2px; }
.lw-view-intro { margin:0; color:var(--lumiverse-text-muted); font-size:12px; line-height:1.55; }
.lw-panel-view { display:grid; gap:0; grid-template-columns:minmax(0,1fr); min-width:0; }
.lw-panel-view[hidden] { display:none; }
.lw-status { display:flex; align-items:center; gap:6px; margin-top:4px; color:var(--lumiverse-text-muted); font-size:12px; }
.lw-status::before { content:""; width:6px; height:6px; border-radius:50%; background:var(--lumiverse-text-muted); }
.lw-status[data-tone="success"]::before { background:var(--lumiverse-success); }
.lw-status[data-tone="warning"]::before { background:var(--lumiverse-warning); }
.lw-header > .lw-row .lw-row-copy { display:none; }
.lw-intro { margin:0 0 18px; color:var(--lumiverse-text-muted); font-size:12px; line-height:1.6; }
.lw-setup { display:grid; gap:14px; padding:16px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius-lg,12px); background:var(--lumiverse-surface-raised); }
.lw-section { padding:20px 0; border-bottom:1px solid var(--lumiverse-border); }
.lw-section-title { margin:0 0 10px; color:var(--lumiverse-text-muted); font-size:11px; font-weight:650; letter-spacing:.08em; text-transform:uppercase; }
.lw-row { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:38px; }
.lw-row-copy { min-width:0; }
.lw-row-title { font-weight:500; }
.lw-row > .lw-control { flex:none; }
.lw-hint { margin:0; color:var(--lumiverse-text-muted); font-size:12px; line-height:1.5; }
.lw-field { display:grid; gap:6px; min-width:0; }
.lw-field > :first-child { font-size:12px; font-weight:550; }
.lw-fields { display:grid; gap:14px; grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr)); }
.lw-control { min-width:0; }
.lw-input, .lw-textarea, .lw-select { width:100%; min-height:38px; padding:9px 11px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius,8px); background:var(--lumiverse-input-bg); color:var(--lumiverse-text); font:inherit; }
.lw-input::placeholder, .lw-textarea::placeholder { color:var(--lumiverse-text-muted); opacity:1; }
.lw-input:disabled { cursor:not-allowed; }
.lw-template[readonly] { opacity:.75; cursor:default; }
.lw-textarea { min-height:90px; resize:vertical; }
.lw-template { min-height:200px; font:12px/1.6 var(--lumiverse-font-mono,monospace); }
.lw-actions { display:flex; flex-direction:column; align-items:stretch; gap:8px; }
.lw-preset-actions { display:flex; flex-wrap:wrap; gap:8px; margin:8px 0 14px; }
.lw-preset-actions .lw-button { flex:1 1 140px; }
.lw-test-hint { text-align:center; font-size:11px; }
.lw-button { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:38px; padding:8px 12px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius,8px); color:var(--lumiverse-text); background:var(--lumiverse-fill-subtle); font:inherit; font-weight:600; cursor:pointer; }
.lw-button:hover:not(:disabled) { background:var(--lumiverse-fill-hover); }
.lw-button-primary { border-color:var(--lumiverse-primary-muted); background:var(--lumiverse-primary-soft); color:var(--lumiverse-primary-text); }
.lw-button-primary:hover:not(:disabled) { background:var(--lumiverse-primary-020); border-color:var(--lumiverse-primary); }
.lw-button:disabled { color:var(--lumiverse-text-muted); border-color:var(--lumiverse-border); background:var(--lumiverse-fill-subtle); cursor:not-allowed; }
.lw-button svg { width:15px; height:15px; flex:none; }
.lw-save { display:flex; align-items:center; gap:5px; font-size:11px; }
.lw-save::before { content:"✓"; }
.lw-save[data-tone="error"] { color:var(--lumiverse-danger); }
.lw-save[data-tone="error"]::before { content:"!"; }
.lw-save[data-tone="warning"]::before { content:"·"; }
.lw-notice { margin-bottom:14px; padding:11px 12px; border:1px solid var(--lumiverse-border); border-left:3px solid var(--lumiverse-primary); border-radius:8px; background:var(--lumiverse-fill-subtle); overflow-wrap:anywhere; font-size:12px; }
.lw-notice[data-tone="error"] { border-left-color:var(--lumiverse-danger); }
.lw-notice[data-tone="warning"] { border-left-color:var(--lumiverse-warning); }
.lw-notice[data-tone="success"] { border-left-color:var(--lumiverse-success); }
.lw-options { display:flex; flex-wrap:wrap; gap:7px; margin:0; padding:0; border:0; min-width:0; }
.lw-option { position:relative; display:flex; align-items:center; cursor:pointer; }
.lw-option input { position:absolute; width:1px; height:1px; opacity:0; }
.lw-option span { display:flex; align-items:center; gap:6px; min-height:34px; padding:6px 10px; border:1px solid var(--lumiverse-border); border-radius:7px; color:var(--lumiverse-text-muted); font-size:12px; transition:background .15s,border-color .15s; }
.lw-option span::before { content:""; width:11px; height:11px; border:1px solid var(--lumiverse-text-muted); border-radius:3px; }
.lw-option input:checked + span { border-color:var(--lumiverse-primary-muted); color:var(--lumiverse-primary-text); background:var(--lumiverse-primary-soft); }
.lw-option input:checked + span::before { content:"✓"; display:grid; place-items:center; border:0; font-size:12px; font-weight:750; }
.lw-option:hover span { border-color:var(--lumiverse-primary); background:var(--lumiverse-primary-light); }
.lw-option input:focus-visible + span { outline:2px solid var(--lumiverse-primary); outline-offset:3px; }
.lw-context { display:grid; gap:2px; }
.lw-context .lw-hint { margin-top:8px; }
.lw-details { border-bottom:1px solid var(--lumiverse-border); }
.lw-details > summary { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:16px 0; list-style:none; cursor:pointer; font-size:13px; font-weight:550; }
.lw-details > summary::-webkit-details-marker { display:none; }
.lw-details > summary::after { content:""; width:7px; height:7px; margin:0 4px 0 8px; flex:none; border-right:1.5px solid var(--lumiverse-text-muted); border-bottom:1.5px solid var(--lumiverse-text-muted); transform:rotate(45deg) translateY(-2px); }
.lw-details[open] > summary::after { transform:rotate(225deg) translate(-2px,-1px); }
.lw-summary-copy { display:grid; gap:2px; }
.lw-summary-copy .lw-hint { font-size:11px; font-weight:400; }
.lw-details-body { display:grid; gap:16px; padding:0 0 18px; }
.lw-details .lw-details { border:0; border-top:1px solid var(--lumiverse-border); }
.lw-details .lw-details-body .lw-details-body { padding-bottom:0; }
.lw-card-details { margin:0 0 12px; padding:0 13px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius-lg,12px); background:var(--lumiverse-surface-raised); }
.lw-card-details > summary { padding:12px 0; font-weight:600; }
.lw-card-details > .lw-details-body { gap:11px; padding:0 0 13px; }
.lw-sub-details { margin-top:4px; border:0; border-top:1px solid var(--lumiverse-border); }
.lw-sub-details > summary { padding:11px 0 4px; font-size:12px; color:var(--lumiverse-text-muted); }
.lw-sub-details > .lw-details-body { gap:10px; padding:8px 0 2px; }
.lw-status-slot { display:inline-flex; align-items:center; margin-left:auto; }
.lw-footer { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding:16px 0 8px; color:var(--lumiverse-text-muted); font-size:11px; }
.lw-footer .lw-button { min-height:28px; padding:3px 8px; font-size:11px; }
.lw-footer-status { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.lw-loading { padding:16px 0; color:var(--lumiverse-text-muted); }
.lw-root :is(button,input,select,textarea,summary):focus-visible { outline:2px solid var(--lumiverse-primary); outline-offset:3px; }
/* --- Pills ---------------------------------------------------------- */
.lw-badge { display:inline-flex; align-items:center; gap:5px; min-height:20px; padding:1px 8px; border:1px solid var(--lumiverse-border); border-radius:999px; color:var(--lumiverse-text-muted); background:var(--lumiverse-fill-subtle); font-size:10.5px; font-weight:550; letter-spacing:.01em; white-space:nowrap; }
.lw-badge[data-tone="success"] { border-color:var(--lumiverse-success); color:var(--lumiverse-success); }
.lw-badge[data-tone="warning"] { border-color:var(--lumiverse-warning); color:var(--lumiverse-warning); }
.lw-badge[data-tone="error"] { border-color:var(--lumiverse-danger); color:var(--lumiverse-danger); }
.lw-badge[data-tone="primary"] { border-color:var(--lumiverse-primary-muted); color:var(--lumiverse-primary-text); background:var(--lumiverse-primary-soft); }
.lw-dot { width:6px; height:6px; flex:none; border-radius:50%; background:var(--lumiverse-text-muted); }
.lw-badge[data-tone="success"] .lw-dot { background:var(--lumiverse-success); }
.lw-badge[data-tone="warning"] .lw-dot { background:var(--lumiverse-warning); }
.lw-badge[data-tone="error"] .lw-dot { background:var(--lumiverse-danger); }
.lw-badge[data-tone="primary"] .lw-dot { background:var(--lumiverse-primary); }

/* --- Jev panel ------------------------------------------------------ */
.lw-panel { display:grid; gap:14px; margin:0 0 16px; padding:14px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius-lg,12px); background:var(--lumiverse-surface-raised); }
.lw-panel[data-active="true"] { border-color:var(--lumiverse-primary-muted); }
.lw-panel-soon { color:var(--lumiverse-text-muted); font-size:12px; line-height:1.55; }
.lw-stack { display:grid; gap:12px; }
.lw-control-card { display:grid; gap:12px; padding:12px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius,8px); background:var(--lumiverse-fill-subtle); }
.lw-control-head { display:flex; align-items:center; justify-content:space-between; gap:10px; }
.lw-control-title { font-size:12px; font-weight:600; }

/* --- Gates ---------------------------------------------------------- */
.lw-gate-body { display:grid; gap:6px; }
.lw-cat-head { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:14px; }
.lw-cat-head:first-child { margin-top:0; }
.lw-cat-title { display:flex; align-items:baseline; gap:7px; font-size:11px; font-weight:650; letter-spacing:.07em; text-transform:uppercase; color:var(--lumiverse-text-muted); }
.lw-cat-head .lw-button { min-height:24px; padding:1px 8px; font-size:10.5px; font-weight:600; }
.lw-gate { display:grid; gap:0; margin-bottom:2px; border:1px solid transparent; border-radius:9px; }
.lw-gate[data-on="true"] { border-color:var(--lumiverse-border); background:var(--lumiverse-fill-subtle); }
.lw-gate[data-open="true"] { border-color:var(--lumiverse-primary-muted); background:var(--lumiverse-surface-raised); }
.lw-gate[data-custom="true"][data-on="true"] { box-shadow:inset 3px 0 0 var(--lumiverse-primary); }
.lw-gate-row { display:grid; grid-template-columns:auto minmax(0,1fr) auto auto; align-items:center; gap:10px; padding:7px 10px; }
.lw-gate-copy { display:grid; gap:1px; min-width:0; }
.lw-gate-name { font-size:12.5px; font-weight:550; }
.lw-gate[data-on="false"] .lw-gate-name { color:var(--lumiverse-text-muted); font-weight:450; }
.lw-gate-meta { color:var(--lumiverse-text-muted); font-size:10.5px; }
.lw-gate-meta code { font-family:var(--lumiverse-font-mono,monospace); font-size:10.5px; }
.lw-gate-caret { display:grid; place-items:center; width:22px; height:22px; padding:0; border:1px solid var(--lumiverse-border); border-radius:6px; color:var(--lumiverse-text-muted); background:var(--lumiverse-fill-subtle); font:inherit; font-size:10px; cursor:pointer; }
.lw-gate-caret:hover { color:var(--lumiverse-text); background:var(--lumiverse-fill-hover); }
.lw-gate-caret:focus-visible { outline:2px solid var(--lumiverse-primary); outline-offset:2px; }
.lw-gate-sheet { display:grid; gap:10px; padding:2px 14px 13px; }
.lw-sheet-label { display:flex; align-items:baseline; justify-content:space-between; gap:10px; font-size:11px; font-weight:600; letter-spacing:.03em; text-transform:uppercase; color:var(--lumiverse-text-muted); }
.lw-sheet-copy { color:var(--lumiverse-text-muted); font-size:11.5px; line-height:1.5; }

/* --- Diagnostics ---------------------------------------------------- */
.lw-diag { display:grid; gap:12px; }
.lw-diag-outcome { padding:10px 12px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); font-size:12px; line-height:1.5; }
.lw-diag-time { color:var(--lumiverse-text-muted); font-size:11px; }
.lw-diag-strip { display:flex; flex-wrap:wrap; gap:5px; }
.lw-diag-unused { border-top:1px solid var(--lumiverse-border); padding-top:10px; }
.lw-diag-unused > summary { color:var(--lumiverse-text-muted); cursor:pointer; font-size:12px; font-weight:600; }
.lw-diag-unused > .lw-hint { margin:8px 0; }

/* --- v0.6 World, Notes, Presets, Run History & Live Phase ----------- */
.lw-chat-card { display:grid; gap:12px; grid-template-columns:minmax(0,1fr); min-width:0; margin:0 0 16px; padding:14px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius-lg,12px); background:var(--lumiverse-surface-raised); }
.lw-chat-card-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.lw-scene-strip { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:8px 10px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); font-size:11.5px; }
.lw-scene-strip-badges { display:flex; align-items:center; flex-wrap:wrap; gap:5px; }
.lw-force-btn { min-height:28px; padding:3px 10px; font-size:11.5px; }
.lw-force-btn[data-active="true"] { border-color:var(--lumiverse-primary); background:var(--lumiverse-primary-soft); color:var(--lumiverse-primary-text); }
.lw-preset-pills { display:flex; flex-wrap:wrap; gap:6px; margin:4px 0 8px; }
.lw-preset-pills .lw-button { min-height:28px; padding:4px 10px; font-size:11.5px; }
.lw-world-card { display:grid; gap:10px; grid-template-columns:minmax(0,1fr); min-width:0; margin:0 0 12px; padding:13px; border:1px solid var(--lumiverse-border); border-radius:var(--lumiverse-radius-lg,12px); background:var(--lumiverse-surface-raised); }
.lw-world-head { display:flex; align-items:center; justify-content:space-between; gap:8px; min-width:0; flex-wrap:wrap; }
.lw-lock-btn { min-height:24px; padding:2px 8px; border:1px solid var(--lumiverse-border); border-radius:999px; background:var(--lumiverse-fill-subtle); color:var(--lumiverse-text-muted); font:inherit; font-size:10.5px; font-weight:600; cursor:pointer; }
.lw-lock-btn[data-locked="true"] { border-color:var(--lumiverse-warning); color:var(--lumiverse-warning); }
.lw-stepper { display:inline-flex; align-items:center; gap:6px; }
.lw-stepper .lw-button { min-height:28px; min-width:28px; padding:2px 8px; font-size:13px; }
.lw-stepper-val { min-width:34px; text-align:center; font-weight:650; font-size:13px; }
.lw-world-meters { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr)); }
.lw-meter-box { display:grid; gap:6px; padding:9px 10px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); }
.lw-chip-list { display:flex; flex-wrap:wrap; gap:6px; min-width:0; }
.lw-chip { display:inline-flex; align-items:center; gap:5px; max-width:100%; min-width:0; padding:3px 8px; border:1px solid var(--lumiverse-border); border-radius:999px; background:var(--lumiverse-fill-subtle); font-size:12px; }
.lw-chip > span { min-width:0; overflow-wrap:anywhere; }
.lw-chip button { flex:none; border:0; background:transparent; color:var(--lumiverse-text-muted); cursor:pointer; padding:0 2px; font:inherit; line-height:1; }
.lw-chip button:hover { color:var(--lumiverse-danger); }
.lw-inline-add { display:flex; gap:6px; align-items:center; min-width:0; }
.lw-inline-add .lw-input { flex:1 1 auto; min-width:0; min-height:32px; padding:6px 9px; font-size:12px; }
.lw-inline-add .lw-button { flex:none; min-height:32px; padding:4px 10px; font-size:12px; }
.lw-item-list { display:grid; gap:6px; }
.lw-item-row { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 9px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); font-size:12px; }
.lw-item-row[data-muted="true"] { opacity:.65; }
.lw-item-label { min-width:0; flex:1 1 auto; overflow-wrap:anywhere; }
.lw-item-actions { display:flex; align-items:center; gap:5px; flex:none; }
.lw-item-actions .lw-select { min-height:26px; padding:2px 6px; font-size:11px; width:auto; }
.lw-item-actions .lw-button { min-height:26px; padding:2px 7px; font-size:11px; }
.lw-run-list { display:grid; gap:8px; }
.lw-run-card { display:grid; gap:6px; padding:10px 11px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); font-size:12px; }
.lw-run-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.lw-run-preview { margin:0; color:var(--lumiverse-text); font-size:12px; line-height:1.45; overflow-wrap:anywhere; }
.lw-phase-pill { display:inline-flex; align-items:center; gap:7px; margin:4px 8px; padding:4px 10px; border:1px solid var(--lumiverse-primary-muted); border-radius:999px; background:var(--lumiverse-primary-soft); color:var(--lumiverse-primary-text); font:11.5px/1.3 var(--lumiverse-font-family,system-ui,sans-serif); font-weight:600; }
html[data-glass] .lw-phase-pill { backdrop-filter:blur(var(--lcs-glass-blur,8px)) saturate(var(--lcs-liquid-saturation,1)) var(--lcs-liquid-filter, ); -webkit-backdrop-filter:blur(var(--lcs-glass-blur,8px)) saturate(var(--lcs-liquid-saturation,1)) var(--lcs-liquid-filter, ); }
.lw-phase-pill-dot { width:6px; height:6px; border-radius:50%; background:var(--lumiverse-primary); animation:lw-pulse 1.2s ease-in-out infinite; }
@keyframes lw-pulse { 0%,100%{opacity:1;} 50%{opacity:.35;} }

/* --- Visual Zone Map & Physical Space Blocking ---------------------- */
.lw-space-map { display:grid; gap:10px; width:100%; min-width:0; grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr)); }
.lw-zone-tile { display:grid; gap:8px; align-content:start; grid-template-columns:minmax(0,1fr); min-width:0; padding:10px; border:1px solid var(--lumiverse-border); border-radius:10px; background:var(--lumiverse-fill-subtle); }
.lw-zone-tile[data-unassigned="true"] { border-style:dashed; }
.lw-zone-head { display:flex; align-items:flex-start; justify-content:space-between; gap:6px; min-width:0; }
.lw-zone-title { display:inline-flex; align-items:center; gap:6px; min-width:0; overflow-wrap:anywhere; font-size:11.5px; font-weight:650; letter-spacing:.03em; text-transform:uppercase; color:var(--lumiverse-primary-text); }
.lw-zone-head .lw-button { flex:none; min-height:22px; padding:1px 6px; font-size:10.5px; }
.lw-actor-card { display:grid; gap:5px; grid-template-columns:minmax(0,1fr); min-width:0; padding:8px 9px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-surface-raised); font-size:12px; }
.lw-actor-head { display:flex; align-items:center; justify-content:space-between; gap:6px; min-width:0; }
.lw-actor-id { display:inline-flex; align-items:center; gap:6px; min-width:0; }
.lw-avatar { display:grid; place-items:center; width:22px; height:22px; flex:none; border-radius:999px; background:var(--lumiverse-primary-soft); color:var(--lumiverse-primary-text); font-size:10.5px; font-weight:700; }
.lw-actor-name { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lw-actor-meta { display:grid; gap:2px; min-width:0; overflow-wrap:anywhere; font-size:11.5px; color:var(--lumiverse-text-muted); line-height:1.4; }
.lw-actor-meta strong { color:var(--lumiverse-text); font-weight:550; }
.lw-actor-bar { display:flex; align-items:center; gap:5px; flex-wrap:wrap; min-width:0; margin-top:2px; }
.lw-actor-bar .lw-select { min-height:24px; min-width:0; max-width:100%; padding:2px 6px; font-size:11px; flex:1 1 110px; }
.lw-actor-bar .lw-button { min-height:24px; padding:2px 7px; font-size:10.5px; }
.lw-actor-edit { display:grid; gap:6px; grid-template-columns:minmax(0,1fr); min-width:0; padding-top:4px; border-top:1px solid var(--lumiverse-border); }
.lw-actor-edit .lw-input { min-height:30px; padding:5px 8px; font-size:11.5px; }
.lw-prop-list { display:flex; flex-wrap:wrap; gap:5px; min-width:0; padding-top:4px; border-top:1px dashed var(--lumiverse-border); }
.lw-space-subform { display:grid; gap:7px; padding:9px 10px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); }
.lw-space-subform .lw-input, .lw-space-subform .lw-select { min-height:32px; padding:6px 8px; font-size:12px; }
.lw-diag-unused .lw-diag-list { margin-top:8px; }
.lw-diag-list { display:grid; gap:4px; max-height:360px; overflow:auto; }
.lw-diag-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; gap:4px 10px; padding:8px 10px; border:1px solid var(--lumiverse-border); border-radius:8px; background:var(--lumiverse-fill-subtle); }
.lw-diag-row[data-flag="true"] { border-left:3px solid var(--lumiverse-warning); }
.lw-diag-row[data-on="false"] { opacity:.65; }
.lw-diag-head { display:flex; align-items:baseline; flex-wrap:wrap; gap:8px; min-width:0; }
.lw-diag-name { font-size:12px; font-weight:600; }
.lw-diag-value { flex:none; padding:1px 7px; border:1px solid var(--lumiverse-border); border-radius:6px; background:var(--lumiverse-input-bg); font-family:var(--lumiverse-font-mono,monospace); font-size:10.5px; }
.lw-diag-row[data-flag="true"] .lw-diag-value { border-color:var(--lumiverse-warning); color:var(--lumiverse-warning); }
.lw-diag-meta { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:6px; }
.lw-diag-note { grid-column:1 / -1; color:var(--lumiverse-text-muted); font-size:11px; line-height:1.45; }
.lw-diag-toolbar { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; }
.lw-diag-toolbar .lw-button { min-height:28px; padding:4px 9px; font-size:11px; }
.lw-diag-step { display:grid; gap:8px; padding:10px; border:1px solid var(--lumiverse-border); border-radius:9px; background:var(--lumiverse-fill-subtle); }
.lw-diag-step:not([open]) > :not(summary), .lw-diag-raw:not([open]) > :not(summary), .lw-diag-evidence:not([open]) > :not(summary) { display:none; }
.lw-diag-step > summary { display:flex; align-items:center; justify-content:space-between; gap:8px; list-style:none; cursor:pointer; font-size:12px; font-weight:650; }
.lw-diag-step > summary::-webkit-details-marker { display:none; }
.lw-diag-step-title { min-width:0; }
.lw-diag-step-meta { color:var(--lumiverse-text-muted); font-size:10.5px; font-weight:450; text-align:right; }
.lw-diag-step .lw-diag-list { max-height:420px; }
.lw-diag-raw { border-top:1px solid var(--lumiverse-border); padding-top:7px; }
.lw-diag-raw > summary, .lw-diag-evidence > summary { color:var(--lumiverse-text-muted); cursor:pointer; font-size:11px; }
.lw-diag-raw pre, .lw-diag-evidence pre { max-height:300px; margin:7px 0 0; padding:9px; overflow:auto; border-radius:6px; background:var(--lumiverse-input-bg); color:var(--lumiverse-text); font:10.5px/1.5 var(--lumiverse-font-mono,monospace); white-space:pre-wrap; overflow-wrap:anywhere; }
.lw-diag-evidence { grid-column:1 / -1; }
.lw-diag-step .lw-diag-row { background:var(--lumiverse-surface-raised); }
.lw-diag-copy-status { color:var(--lumiverse-text-muted); font-size:11px; }
.lw-gate-reset { justify-self:start; }

@container director (max-width:300px) { .lw-setup { padding:12px; } .lw-option span { padding:6px 8px; } .lw-icon { width:34px; height:34px; } }
@media (prefers-reduced-motion:reduce) { .lw-root * { scroll-behavior:auto!important; transition:none!important; } }
`;
var GATE_FALLBACK_LABELS = {
  run: "Run the Director ungated",
  skip: "Skip the Director",
  accept: "Accept the draft",
  retry: "Regenerate once",
  patch: "Rewrite the part that infringes",
  soften: "Soften the directive",
  drop: "Drop the claim",
  hold: "Hold the beat",
  none: "Record only",
  ignore: "Ignore the answer"
};
function normalizeFrontendSettings(value) {
  return normalizeSettings(value);
}

class SettingsSaveQueue {
  revision = 0;
  savedRevision = 0;
  inFlightRevision = null;
  markDirty() {
    return ++this.revision;
  }
  begin() {
    if (this.inFlightRevision !== null || !this.isDirty)
      return null;
    this.inFlightRevision = this.revision;
    return this.inFlightRevision;
  }
  acknowledge(revision) {
    if (this.inFlightRevision !== revision)
      return this.isDirty;
    this.savedRevision = Math.max(this.savedRevision, revision);
    this.inFlightRevision = null;
    return this.isDirty;
  }
  fail(revision) {
    if (this.inFlightRevision === revision)
      this.inFlightRevision = null;
    return this.isDirty;
  }
  reset() {
    this.revision = 0;
    this.savedRevision = 0;
    this.inFlightRevision = null;
  }
  get isInFlight() {
    return this.inFlightRevision !== null;
  }
  get isDirty() {
    return this.revision > this.savedRevision;
  }
}
function buildOrganizedConnectionOptions(connections, organization, options = {}) {
  const byId = new Map;
  for (const connection of connections)
    byId.set(connection.id, connection);
  const toOption = (connection, group) => ({
    value: connection.id,
    label: connection.name || connection.id,
    sublabel: [
      connection.provider,
      connection.model,
      options.includeDefaultBadge && connection.isDefault ? "default" : null,
      connection.hasApiKey ? null : "No API key"
    ].filter(Boolean).join(" · "),
    group
  });
  const result = [];
  const placed = new Set;
  if (organization && Array.isArray(organization.folders) && organization.folders.length > 0) {
    const hasNamedFolders = organization.folders.some((folder) => typeof folder.name === "string" && folder.name.trim().length > 0);
    if (!hasNamedFolders && Array.isArray(organization.recentConnectionIds) && organization.recentConnectionIds.length > 0) {
      for (const recentId of organization.recentConnectionIds.slice(0, 4)) {
        const connection = byId.get(recentId);
        if (!connection || placed.has(recentId))
          continue;
        placed.add(recentId);
        result.push(toOption(connection, "Recently used"));
      }
    }
    for (const folder of organization.folders) {
      const folderGroup = hasNamedFolders ? typeof folder.name === "string" && folder.name.trim() ? folder.name.trim() : "Uncategorized" : null;
      for (const id of folder.connectionIds) {
        const connection = byId.get(id);
        if (!connection || placed.has(id))
          continue;
        placed.add(id);
        result.push(toOption(connection, folderGroup ?? (connection.provider || "Connections")));
      }
    }
  }
  for (const connection of connections) {
    if (placed.has(connection.id))
      continue;
    placed.add(connection.id);
    result.push(toOption(connection, connection.provider || "Connections"));
  }
  if (options.selectedId && !placed.has(options.selectedId)) {
    result.unshift({
      value: options.selectedId,
      label: options.unavailableLabel || "Saved connection unavailable",
      sublabel: options.selectedId,
      group: "Unavailable"
    });
  }
  return result;
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className)
    node.className = className;
  if (text)
    node.textContent = text;
  return node;
}
function button(label, handler, primary = false) {
  const node = el("button", `lw-button${primary ? " lw-button-primary" : ""}`, label);
  node.type = "button";
  node.addEventListener("click", handler);
  return node;
}
function textInput(value, placeholder, ariaLabel, onInput) {
  const input = el("input", "lw-input");
  input.type = "text";
  input.value = value;
  input.placeholder = placeholder;
  input.setAttribute("aria-label", ariaLabel);
  input.addEventListener("input", () => onInput(input.value));
  return input;
}
function collapsible(options, build) {
  const details = el("details", `lw-details${options.className ? ` ${options.className}` : ""}`);
  details.open = options.expanded;
  details.addEventListener("toggle", () => options.onToggle(details.open));
  const summary = el("summary");
  const copy = el("span", "lw-summary-copy");
  copy.append(el("span", undefined, options.title));
  summary.append(copy);
  if (options.badge) {
    const badge = el("span", "lw-badge", options.badge);
    if (options.badgeTone && options.badgeTone !== "neutral")
      badge.dataset.tone = options.badgeTone;
    summary.append(badge);
  }
  details.append(summary);
  const body = el("div", "lw-details-body");
  build(body);
  details.append(body);
  return details;
}
function pill(text, tone = "neutral") {
  const badge = el("span", "lw-badge");
  if (tone !== "neutral")
    badge.dataset.tone = tone;
  badge.append(el("span", "lw-dot"), el("span", undefined, text));
  return badge;
}
function activeChat(ctx) {
  try {
    return ctx.getActiveChat();
  } catch {
    return { chatId: null, characterId: null };
  }
}
function setup(ctx) {
  const cleanups = [];
  const handles = [];
  const queue = new SettingsSaveQueue;
  let pending = [];
  let state = null;
  let draft = normalizeFrontendSettings(DEFAULT_SETTINGS);
  let saveState = "saved";
  let notice = null;
  let noticeTimer = null;
  let saveTimer = null;
  let testPending = false;
  let jevTestPending = false;
  let decisionModels = [];
  let decisionModelError = null;
  let decisionModelsPending = false;
  let decisionCatalogSignature = null;
  let nextDecisionCatalogRequestId = 0;
  let pendingDecisionCatalogRequestId = null;
  let llmOrgSnapshot = null;
  let decisionOrgSnapshot = null;
  let advancedOpen = false;
  let templatesOpen = false;
  let pendingPresetDeleteId = null;
  let notesOpen = false;
  let runsOpen = false;
  let strongDirectorOpen = null;
  let pendingWorldReset = false;
  let editingActorId = null;
  let addActorOpen = false;
  let addPropOpen = false;
  const worldSectionOpen = new Map;
  let jevConnectionOpen = null;
  let jevAdvancedOpen = false;
  let gatesOpen = false;
  let chatNotesSaveTimer = null;
  let chatNotesDraft = { ...DEFAULT_CHAT_NOTES };
  let livePhase = null;
  let livePhasePillEl = null;
  const openGates = new Set;
  let activeTab = "world";
  let headerElement = null;
  let headerTitle = null;
  let headerToggleSlot = null;
  let headerToggleHandle = null;
  let headerMountedTab = null;
  let headerMountedEnabled = null;
  let diagnosticsOpen = null;
  let nextFieldId = 0;
  cleanups.push(ctx.dom.addStyle(CSS));
  const drawer = ctx.ui.registerDrawerTab({
    id: "lumi-world",
    title: "LumiWorld",
    shortName: "World",
    headerTitle: "LumiWorld",
    description: "Private Director notes and per-chat World State for chat replies",
    keywords: ["lumiworld", "world", "director", "scene", "jev", "prompt"],
    guide: GUIDE_DEFINITION,
    iconSvg: ICON
  });
  cleanups.push(() => drawer.destroy());
  const drawerWindow = drawer.root.ownerDocument.defaultView;
  let scrollRestoreFrame = null;
  let pendingScrollPositions = null;
  function cancelScrollRestore() {
    if (scrollRestoreFrame !== null)
      drawerWindow?.cancelAnimationFrame(scrollRestoreFrame);
    scrollRestoreFrame = null;
    pendingScrollPositions = null;
  }
  function preserveDrawerScroll(update) {
    const positions = [];
    for (let element = drawer.root;element; element = element.parentElement) {
      positions.push(pendingScrollPositions?.find((position) => position.element === element) ?? { element, top: element.scrollTop, left: element.scrollLeft });
    }
    const restore = () => {
      for (const { element, top, left } of positions) {
        if (!element.isConnected)
          continue;
        element.scrollTop = top;
        element.scrollLeft = left;
      }
    };
    try {
      update();
    } finally {
      restore();
      cancelScrollRestore();
      if (drawerWindow?.requestAnimationFrame) {
        pendingScrollPositions = positions;
        scrollRestoreFrame = drawerWindow.requestAnimationFrame(() => {
          scrollRestoreFrame = null;
          pendingScrollPositions = null;
          restore();
        });
      }
    }
  }
  for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) {
    drawer.root.ownerDocument.addEventListener(type, cancelScrollRestore, { capture: true, passive: true });
    cleanups.push(() => drawer.root.ownerDocument.removeEventListener(type, cancelScrollRestore, true));
  }
  cleanups.push(cancelScrollRestore);
  function send(message) {
    ctx.sendToBackend({ ...activeChat(ctx), ...message });
  }
  function destroyHandles() {
    if (headerToggleHandle) {
      const index = handles.indexOf(headerToggleHandle);
      if (index !== -1)
        handles.splice(index, 1);
      headerToggleHandle = null;
    }
    while (handles.length)
      try {
        handles.pop()?.destroy();
      } catch {}
  }
  function queueMount(mount, fallback) {
    pending.push({ mount, fallback });
  }
  function flushMounts() {
    while (pending.length) {
      const task = pending.shift();
      try {
        handles.push(task.mount());
      } catch (error) {
        console.warn("[LumiWorld] Shared control unavailable.", error);
        task.fallback();
      }
    }
  }
  function liveBadgeLabel() {
    if (!livePhase || livePhase.stage === "idle")
      return null;
    switch (livePhase.stage) {
      case "gating":
        return "Gate";
      case "directing":
        return "Dir";
      case "verifying":
        return "Check";
      case "repairing":
        return "Fix";
      default:
        return null;
    }
  }
  function updateLivePhaseUI() {
    const phaseText = livePhase && livePhase.stage !== "idle" ? `LumiWorld · ${livePhase.detail || livePhase.stage}` : null;
    if (phaseText && draft.showLivePhasePill && typeof ctx.ui?.mount === "function") {
      try {
        if (!livePhasePillEl || !livePhasePillEl.isConnected) {
          const mountPoint = ctx.ui.mount("chat_composer_above");
          if (mountPoint) {
            livePhasePillEl = el("div", "lw-phase-pill");
            livePhasePillEl.dataset.lwPhasePill = "";
            livePhasePillEl.setAttribute("role", "status");
            livePhasePillEl.setAttribute("aria-live", "polite");
            mountPoint.appendChild(livePhasePillEl);
          }
        }
        if (livePhasePillEl) {
          livePhasePillEl.replaceChildren(el("span", "lw-phase-pill-dot"), el("span", undefined, phaseText));
        }
      } catch {}
    } else if (livePhasePillEl) {
      try {
        livePhasePillEl.remove();
      } catch {}
      livePhasePillEl = null;
    }
    updateHeaderStatus();
    drawer.setBadge(saveState === "error" ? "Error" : saveState === "saving" ? "Saving" : liveBadgeLabel());
  }
  function currentChatId() {
    return activeChat(ctx).chatId ?? state?.activeChatId ?? null;
  }
  function scheduleChatNotesSave(chatId, patch, delay = 400) {
    chatNotesDraft = { ...chatNotesDraft, ...patch };
    if (chatNotesSaveTimer)
      clearTimeout(chatNotesSaveTimer);
    chatNotesSaveTimer = setTimeout(() => {
      chatNotesSaveTimer = null;
      send({ type: "save_chat_notes", chatId, patch: { chatNotes: chatNotesDraft.chatNotes, oneShotNote: chatNotesDraft.oneShotNote } });
    }, delay);
  }
  function sendWorldEdit(chatId, patch) {
    send({ type: "update_world_state", chatId, patch });
  }
  function updateSaveStatus() {
    preserveDrawerScroll(() => {
      const badge = drawer.root.querySelector("[data-lw-save-status]");
      if (badge) {
        badge.textContent = saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "All changes saved";
        badge.dataset.tone = saveState === "error" ? "error" : saveState === "saving" ? "warning" : "success";
      }
      const retry = drawer.root.querySelector("[data-lw-retry]");
      if (retry)
        retry.hidden = saveState !== "error";
      drawer.setBadge(saveState === "error" ? "Error" : saveState === "saving" ? "Saving" : liveBadgeLabel());
    });
  }
  function updateDirectorStatus() {
    const badge = drawer.root.querySelector("[data-lw-director-status]");
    if (!badge)
      return;
    const ready = draft.enabled && !!state?.permissions.interceptor && canTest() && draft.generationTypes.length > 0;
    badge.textContent = !draft.enabled ? "Disabled" : ready ? "Ready for replies" : "Setup needed";
    badge.dataset.tone = ready ? "success" : draft.enabled ? "warning" : "neutral";
  }
  function showNotice(next, ttl = 1e4) {
    if (noticeTimer)
      clearTimeout(noticeTimer);
    notice = next;
    noticeTimer = next && ttl > 0 ? setTimeout(() => {
      notice = null;
      renderNotice();
    }, ttl) : null;
    renderNotice();
  }
  function renderNotice() {
    const target = drawer.root.querySelector("[data-lw-notice]");
    if (!target)
      return;
    target.replaceChildren();
    target.hidden = !notice;
    if (!notice)
      return;
    const banner = el("div", "lw-notice", notice.text);
    banner.dataset.tone = notice.tone;
    banner.setAttribute("role", notice.tone === "error" ? "alert" : "status");
    target.appendChild(banner);
  }
  function scheduleSave(delay = 450) {
    if (saveTimer)
      clearTimeout(saveTimer);
    saveState = "saving";
    updateSaveStatus();
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const revision = queue.begin();
      if (revision !== null)
        send({ type: "save_settings", revision, settings: draft });
    }, delay);
  }
  function mutate(patch, rerender = false) {
    const previous = normalizeFrontendSettings(draft);
    draft = normalizeFrontendSettings({ ...draft, ...patch });
    if (JSON.stringify(previous) === JSON.stringify(draft)) {
      if (rerender)
        render();
      return;
    }
    queue.markDirty();
    scheduleSave();
    const notesHint = drawer.root.querySelector("[data-lw-notes-hint]");
    if (notesHint)
      notesHint.textContent = draft.additionalNotes.trim() ? "Your extra guidance" : "Optional guidance for the next reply";
    if (rerender)
      render();
    else {
      updateTestButton();
      updateDirectorStatus();
      updateWarnings();
    }
  }
  function field(label, control, hint) {
    const wrapper = el("div", "lw-field");
    const id = `lw-field-${++nextFieldId}`;
    const isInput = control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement;
    const labelNode = el(isInput ? "label" : "div", undefined, label);
    labelNode.id = `${id}-label`;
    if (isInput) {
      control.id = id;
      labelNode.htmlFor = id;
    } else {
      control.setAttribute("role", "group");
      control.setAttribute("aria-labelledby", labelNode.id);
    }
    wrapper.append(labelNode, control);
    if (hint)
      wrapper.appendChild(el("div", "lw-hint", hint));
    return wrapper;
  }
  function switchField(label, checked, onChange, hint) {
    const row = el("div", "lw-row");
    const copy = el("div", "lw-row-copy");
    copy.append(el("div", "lw-row-title", label));
    if (hint)
      copy.append(el("div", "lw-hint", hint));
    const slot = el("div", "lw-control");
    const fallback = () => {
      const input = el("input");
      input.type = "checkbox";
      input.checked = checked;
      input.setAttribute("aria-label", label);
      input.addEventListener("change", () => onChange(input.checked));
      slot.replaceChildren(input);
    };
    if (ctx.components?.mountSwitch)
      queueMount(() => ctx.components.mountSwitch(slot, { checked, size: "md", ariaLabel: label, onChange }), fallback);
    else
      fallback();
    row.append(copy, slot);
    return row;
  }
  function connectionField(strong = false) {
    const slot = el("div", "lw-control");
    const connectionId = strong ? draft.strongConnectionId : draft.connectionId;
    const options = buildOrganizedConnectionOptions(state?.connections ?? [], llmOrgSnapshot, {
      selectedId: connectionId,
      unavailableLabel: "Saved connection unavailable"
    });
    const change = (value) => strong ? mutate({ strongConnectionId: value || null, strongModelOverride: "" }, true) : mutate({ connectionId: value || null, modelOverride: "" }, true);
    const placeholder = strong ? "Same as default connection" : "Select connection…";
    const fallback = () => {
      const select = el("select", "lw-select");
      select.setAttribute("aria-label", strong ? "Strong Director connection" : "Director connection");
      select.appendChild(new Option(placeholder, ""));
      for (const option of options)
        select.appendChild(new Option(option.label, option.value));
      select.value = connectionId ?? "";
      select.addEventListener("change", () => change(select.value));
      slot.replaceChildren(select);
    };
    if (ctx.components?.mountSelect)
      queueMount(() => ctx.components.mountSelect(slot, {
        value: connectionId ?? "",
        options,
        placeholder,
        searchPlaceholder: "Search connections…",
        emptyMessage: state?.connectionError || "No LLM connections found.",
        clearable: true,
        clearLabel: strong ? "Same as default connection" : "No connection",
        ariaLabel: strong ? "Strong Director connection" : "Director connection",
        onChange: change
      }), fallback);
    else
      fallback();
    return field(strong ? "Strong connection" : "Connection", slot);
  }
  function modelField(strong = false) {
    const slot = el("div", "lw-control");
    const selected = state?.connections.find((item) => item.id === (strong ? draft.strongConnectionId || draft.connectionId : draft.connectionId));
    const value = strong ? draft.strongModelOverride : draft.modelOverride;
    const placeholder = strong && !draft.strongConnectionId ? draft.modelOverride || selected?.model : selected?.model;
    const change = (next) => strong ? mutate({ strongModelOverride: next }) : mutate({ modelOverride: next });
    const fallback = () => {
      const input = el("input", "lw-input");
      input.type = "text";
      input.placeholder = placeholder || "Model ID";
      input.value = value;
      input.disabled = !selected;
      input.setAttribute("aria-label", strong ? "Strong Director model" : "Director model");
      input.addEventListener("input", () => change(input.value));
      slot.replaceChildren(input);
    };
    if (selected && ctx.components?.mountModelCombobox)
      queueMount(() => ctx.components.mountModelCombobox(slot, {
        value,
        connection: { kind: "llm", id: selected.id },
        appearance: "standard",
        placeholder: placeholder || "Model ID",
        browseHint: placeholder ? `Current default: ${placeholder}` : "Choose a model for this connection.",
        onChange: change
      }), fallback);
    else
      fallback();
    const hint = strong ? !selected ? "Select the default Director connection first." : draft.strongConnectionId ? "Leave blank to use this connection’s default model." : "Leave blank to use the default Director model above." : selected?.model ? "Leave blank to use the connection’s default." : selected ? "Choose a model for this connection." : "Select a connection to choose a model.";
    return field(strong ? "Strong model" : "Model", slot, hint);
  }
  function numberField(label, key, value, min, max, step, hint) {
    const slot = el("div", "lw-control");
    const fallback = () => {
      const input = el("input", "lw-input");
      input.type = "number";
      input.value = String(value);
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.setAttribute("aria-label", label);
      input.addEventListener("change", () => {
        if (input.value !== "")
          mutate({ [key]: Number(input.value) });
      });
      slot.replaceChildren(input);
    };
    if (ctx.components?.mountNumberStepper)
      queueMount(() => ctx.components.mountNumberStepper(slot, {
        value,
        min,
        max,
        step,
        onChange: (next) => {
          if (next !== null)
            mutate({ [key]: next });
        }
      }), fallback);
    else
      fallback();
    return field(label, slot, hint);
  }
  function textAreaField(label, key, value, hint) {
    const input = el("textarea", `lw-textarea${key === "additionalNotes" ? "" : " lw-template"}`);
    input.value = value;
    if (key === "additionalNotes")
      input.placeholder = "What should the Director keep in mind?";
    else
      input.readOnly = draft.activePromptPresetId === BUILTIN_PROMPT_PRESET_ID;
    input.spellcheck = key === "additionalNotes";
    input.addEventListener("input", () => key === "additionalNotes" ? mutate({ additionalNotes: input.value }) : editPromptPreset(key, input.value));
    return field(label, input, hint);
  }
  function editPromptPreset(key, value) {
    if (draft.activePromptPresetId === BUILTIN_PROMPT_PRESET_ID)
      return;
    mutate({ promptPresets: draft.promptPresets.map((preset) => preset.id === draft.activePromptPresetId ? { ...preset, [key]: value } : preset) });
  }
  function createPromptPreset() {
    if (draft.promptPresets.length >= 20)
      return;
    const names = new Set(draft.promptPresets.map((preset2) => preset2.name));
    let number = 1;
    while (names.has(`Preset ${number}`))
      number++;
    const preset = {
      id: `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: `Preset ${number}`,
      systemTemplate: draft.systemTemplate,
      userTemplate: draft.userTemplate
    };
    pendingPresetDeleteId = null;
    mutate({ promptPresets: [...draft.promptPresets, preset], activePromptPresetId: preset.id }, true);
  }
  function choosePromptPreset(id) {
    pendingPresetDeleteId = null;
    mutate({ activePromptPresetId: id }, true);
  }
  function deletePromptPreset(id) {
    if (pendingPresetDeleteId !== id) {
      pendingPresetDeleteId = id;
      render();
      return;
    }
    pendingPresetDeleteId = null;
    mutate({
      promptPresets: draft.promptPresets.filter((preset) => preset.id !== id),
      activePromptPresetId: BUILTIN_PROMPT_PRESET_ID
    }, true);
  }
  function selectedConnection() {
    return state?.connections.find((item) => item.id === draft.connectionId) ?? null;
  }
  function selectedDecisionConnection() {
    const connections = state?.decisionConnections ?? [];
    return draft.jev.connectionId === null ? connections.find((connection) => connection.isDefault) ?? null : connections.find((connection) => connection.id === draft.jev.connectionId) ?? null;
  }
  function decisionSetupProblem() {
    if (!state?.decisionsAvailable)
      return "Update Lumiverse to use Decision models.";
    if (!state.permissions.decisions)
      return "Grant LumiWorld the decisions permission in Lumiverse.";
    if (state.decisionConnectionError)
      return state.decisionConnectionError;
    const connection = selectedDecisionConnection();
    if (!connection)
      return draft.jev.connectionId ? "The saved Decision connection is unavailable. Choose a connection or the account default." : "Set a default Decision connection in Lumiverse, or choose one here.";
    if (!connection.hasApiKey)
      return "Add an API key to this Decision connection in Lumiverse.";
    const model = draft.jev.model.trim() || connection.model;
    if (!model)
      return "Set a model on this Decision connection, or enter a model override.";
    if (decisionModels.some((entry) => entry.id === model && entry.protocol === "unsupported")) {
      return "This model uses an unsupported Decision protocol. Choose a supported model.";
    }
    return null;
  }
  function canTestJev() {
    return decisionSetupProblem() === null;
  }
  function requestDecisionModels(force = false) {
    if (!draft.jev.enabled || !state)
      return;
    const connection = selectedDecisionConnection();
    const signature = JSON.stringify([draft.jev.connectionId, connection, state.decisionConnectionError, state.decisionsAvailable, state.permissions.decisions]);
    if (!force && signature === decisionCatalogSignature)
      return;
    decisionCatalogSignature = signature;
    decisionModels = [];
    decisionModelError = null;
    decisionModelsPending = state.decisionsAvailable && state.permissions.decisions && !!connection && !state.decisionConnectionError;
    pendingDecisionCatalogRequestId = decisionModelsPending ? ++nextDecisionCatalogRequestId : null;
    if (pendingDecisionCatalogRequestId !== null) {
      send({ type: "get_decision_models", connectionId: draft.jev.connectionId, requestId: pendingDecisionCatalogRequestId });
    }
  }
  function updateDecisionModels() {
    const input = drawer.root.querySelector('[aria-label="Jev model"]');
    if (input)
      input.placeholder = selectedDecisionConnection()?.model || "Connection’s saved model";
    const list = drawer.root.querySelector("[data-lw-decision-models]");
    if (list) {
      list.replaceChildren();
      for (const model of decisionModels.filter((entry) => entry.protocol !== "unsupported")) {
        const option = el("option");
        option.value = model.id;
        option.label = `${model.label}${model.protocol === "unverified" ? " (unverified)" : ""}`;
        list.append(option);
      }
    }
    const hint = drawer.root.querySelector("[data-lw-decision-model-hint]");
    if (hint)
      hint.textContent = decisionModelsPending ? "Loading Decision models…" : decisionModelError ? `Model discovery failed: ${decisionModelError} You can still enter a model ID manually.` : "Choose a discovered model or enter an exact model ID. Blank uses the connection’s saved model.";
    updateJevTestButton();
  }
  function decisionConnectionField() {
    const slot = el("div", "lw-control");
    const selected = selectedDecisionConnection();
    const defaultLabel = `Account default${draft.jev.connectionId === null && selected ? ` · ${selected.name || selected.id}` : ""}`;
    const organizedOptions = buildOrganizedConnectionOptions(state?.decisionConnections ?? [], decisionOrgSnapshot, {
      selectedId: draft.jev.connectionId,
      unavailableLabel: "Saved connection unavailable",
      includeDefaultBadge: true
    });
    const change = (value) => {
      mutateJev({ connectionId: value || null, model: "" }, true);
    };
    const fallback = () => {
      const byId = new Map((state?.decisionConnections ?? []).map((connection) => [connection.id, connection]));
      const fallbackOptions = [
        { value: "", label: defaultLabel },
        ...organizedOptions.map((option) => {
          const connection = byId.get(option.value);
          return {
            value: option.value,
            label: connection ? `${connection.name || connection.id} · ${connection.provider}${connection.isDefault ? " · default" : ""}` : `${option.label}${option.sublabel ? ` · ${option.sublabel}` : ""}`
          };
        })
      ];
      const select = el("select", "lw-select");
      for (const option of fallbackOptions)
        select.appendChild(new Option(option.label, option.value));
      select.value = draft.jev.connectionId ?? "";
      select.setAttribute("aria-label", "Decision connection");
      select.addEventListener("change", () => change(select.value));
      slot.replaceChildren(select);
    };
    if (ctx.components?.mountSelect) {
      queueMount(() => ctx.components.mountSelect(slot, {
        value: draft.jev.connectionId ?? "",
        options: organizedOptions,
        placeholder: defaultLabel,
        searchPlaceholder: "Search Decision connections…",
        emptyMessage: state?.decisionConnectionError || "No Decision connections found.",
        clearable: true,
        clearLabel: defaultLabel,
        ariaLabel: "Decision connection",
        onChange: change
      }), fallback);
    } else {
      fallback();
    }
    return field("Decision connection", slot, "Manage providers and API keys in Lumiverse’s Decision connections.");
  }
  function decisionModelField() {
    const control = el("div", "lw-control");
    const input = textInput(draft.jev.model, selectedDecisionConnection()?.model || "Connection’s saved model", "Jev model", (value) => {
      mutateJev({ model: value });
      updateJevTestButton();
    });
    const list = el("datalist");
    list.id = "lw-decision-model-options";
    list.dataset.lwDecisionModels = "";
    input.setAttribute("list", list.id);
    const hint = el("div", "lw-hint");
    hint.dataset.lwDecisionModelHint = "";
    control.append(input, list, hint);
    return field("Model override (optional)", control);
  }
  function selectControl(value, options, ariaLabel, onChange) {
    const slot = el("div", "lw-control");
    const select = el("select", "lw-select");
    for (const option of options)
      select.appendChild(new Option(option.label, option.value));
    select.value = value;
    select.setAttribute("aria-label", ariaLabel);
    select.addEventListener("change", () => onChange(select.value));
    slot.appendChild(select);
    return slot;
  }
  function numberInput(value, min, max, step, ariaLabel, onChange) {
    const input = el("input", "lw-input");
    input.type = "number";
    input.value = String(value);
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.setAttribute("aria-label", ariaLabel);
    input.addEventListener("change", () => {
      if (input.value === "")
        return;
      const parsed = Number(input.value);
      if (Number.isFinite(parsed))
        onChange(Math.min(max, Math.max(min, parsed)));
    });
    return input;
  }
  function mutateJev(patch, rerender = false) {
    mutate({ jev: { ...draft.jev, ...patch } }, rerender);
  }
  function mutateGate(gateId, patch) {
    const current = draft.jev.gatePolicy[gateId] ?? {};
    mutateJev({ gatePolicy: { ...draft.jev.gatePolicy, [gateId]: { ...current, ...patch } } });
  }
  function resetGate(gateId) {
    if (!(gateId in draft.jev.gatePolicy))
      return;
    const next = { ...draft.jev.gatePolicy };
    delete next[gateId];
    mutateJev({ gatePolicy: next }, true);
  }
  function effectivePolicy(definition) {
    return resolveGatePolicy(definition, draft.jev);
  }
  function testJev() {
    if (jevTestPending || !canTestJev())
      return;
    jevTestPending = true;
    showNotice({ tone: "info", text: "Testing Jev…" }, 0);
    updateJevTestButton();
    send({ type: "test_jev", settings: draft });
  }
  function jevStatusLabel() {
    if (!draft.jev.enabled)
      return "Off";
    if (!state?.decisionsAvailable)
      return "Update Lumiverse";
    if (!state.permissions.decisions)
      return "Needs permission";
    return canTestJev() ? "Ready" : "Setup needed";
  }
  function updateJevStatus() {
    const target = drawer.root.querySelector("[data-lw-jev-status]");
    if (target)
      target.replaceChildren(pill(jevStatusLabel(), !draft.jev.enabled ? "neutral" : canTestJev() ? "success" : "warning"));
  }
  function updateJevTestButton() {
    updateJevStatus();
    updateHeaderStatus();
    const marker = tabMarker("jev");
    const dot = drawer.root.querySelector("#lw-tab-jev .lw-tab-dot");
    if (dot && marker) {
      dot.title = marker.label;
      dot.style.background = marker.tone === "warning" ? "var(--lumiverse-warning)" : marker.tone === "success" ? "var(--lumiverse-success)" : "var(--lumiverse-text-muted)";
    }
    const refresh = drawer.root.querySelector("[data-lw-refresh-decision-models]");
    if (refresh)
      refresh.disabled = !state?.decisionsAvailable || !state.permissions.decisions || !selectedDecisionConnection() || decisionModelsPending;
    const node = drawer.root.querySelector("[data-lw-jev-test]");
    if (node) {
      node.disabled = jevTestPending || !canTestJev();
      node.setAttribute("aria-busy", String(jevTestPending));
      node.textContent = jevTestPending ? "Testing Jev…" : "Test Jev";
    }
    const hint = drawer.root.querySelector("[data-lw-jev-hint]");
    if (hint)
      hint.textContent = decisionSetupProblem() || "Uses your Decision connection for one tiny yes/no question; your chat is not sent.";
  }
  function jevPresetsCard() {
    const card = el("section", "lw-world-card");
    card.setAttribute("aria-label", "Jev quick presets");
    card.append(el("h2", "lw-section-title", "Quick presets"));
    const presetPills = el("div", "lw-preset-pills");
    for (const preset of JEV_GATE_PRESETS) {
      const btn = button(preset.label, () => {
        const nextJev = applyJevPreset(draft.jev, preset.id);
        mutate({ jev: nextJev }, true);
        showNotice({ tone: "success", text: `Applied Jev preset: ${preset.label}.` }, 4500);
      });
      btn.dataset.lwJevPreset = preset.id;
      btn.title = preset.description;
      presetPills.append(btn);
    }
    card.append(presetPills, el("p", "lw-hint", "Apply a starting profile, then fine-tune any decision below."));
    return card;
  }
  function jevConnectionSection() {
    requestDecisionModels();
    const expanded = jevConnectionOpen ?? !canTestJev();
    const details = el("details", "lw-details lw-card-details");
    details.open = expanded;
    details.addEventListener("toggle", () => {
      jevConnectionOpen = details.open;
    });
    const summary = el("summary");
    const copy = el("span", "lw-summary-copy");
    copy.append(el("span", undefined, "Connection & context"), el("span", "lw-hint", "Decision provider, model, and state inputs"));
    const statusSlot = el("span", "lw-status-slot");
    statusSlot.dataset.lwJevStatus = "";
    summary.append(copy, statusSlot);
    details.append(summary);
    const body = el("div", "lw-details-body");
    const core = el("div", "lw-stack");
    core.setAttribute("aria-label", "Jev connection");
    core.append(decisionConnectionField());
    const fields = el("div", "lw-fields");
    fields.append(decisionModelField());
    core.append(fields);
    const discovery = el("div", "lw-actions");
    const refresh = button("Refresh models", () => {
      requestDecisionModels(true);
      updateDecisionModels();
    });
    refresh.dataset.lwRefreshDecisionModels = "";
    discovery.append(refresh);
    core.append(discovery);
    const actions = el("div", "lw-actions");
    const test = button("Test Jev", testJev, true);
    test.dataset.lwJevTest = "";
    const hint = el("div", "lw-hint lw-test-hint");
    hint.dataset.lwJevHint = "";
    actions.append(test, hint);
    core.append(actions);
    body.append(core);
    const context = el("div", "lw-stack");
    context.setAttribute("aria-label", "Jev context");
    context.append(el("h2", "lw-section-title", "Include in Jev state"));
    context.append(el("p", "lw-hint", "Choose what Jev sees when deciding. These switches are independent of the Director's context switches."));
    const contextRows = el("div", "lw-context");
    contextRows.append(switchField("Character", draft.jev.includeCharacter, (includeCharacter) => mutateJev({ includeCharacter })), switchField("User persona", draft.jev.includeUserPersona, (includeUserPersona) => mutateJev({ includeUserPersona })), switchField("Activated World Info", draft.jev.includeWorldInfoEntries, (includeWorldInfoEntries) => mutateJev({ includeWorldInfoEntries })), switchField("Long-term chat memories", draft.jev.includeChatMemories, (includeChatMemories) => mutateJev({ includeChatMemories })));
    context.append(contextRows);
    body.append(context);
    details.append(body);
    return details;
  }
  function jevAdvancedSection() {
    const advanced = el("details", "lw-details lw-card-details");
    advanced.open = jevAdvancedOpen;
    advanced.addEventListener("toggle", () => {
      jevAdvancedOpen = advanced.open;
    });
    const summary = el("summary");
    const summaryCopy = el("span", "lw-summary-copy");
    summaryCopy.append(el("span", undefined, "Advanced settings"), el("span", "lw-hint", "Request shape & confidence floor"));
    summary.append(summaryCopy);
    advanced.append(summary);
    const advancedBody = el("div", "lw-details-body");
    const advancedFields = el("div", "lw-fields");
    advancedFields.append(field("State cap (chars)", numberInput(draft.jev.maxStateChars, 2000, 32000, 1000, "Jev state cap", (value) => mutateJev({ maxStateChars: value })), "Caps the text sent to the Decision model."), field("History messages", numberInput(draft.jev.historyMessageLimit, 0, 24, 1, "Jev history messages", (value) => mutateJev({ historyMessageLimit: value }))), field("Timeout (ms)", numberInput(draft.jev.timeoutMs, 1000, 30000, 500, "Jev timeout", (value) => mutateJev({ timeoutMs: value }))), field("Confidence floor", numberInput(draft.jev.minConfidence, 0, 1, 0.05, "Confidence floor", (value) => mutateJev({ minConfidence: value })), "Applies to every gate. Decisions below it use their fallback."));
    advancedBody.append(advancedFields);
    advancedBody.append(el("div", "lw-hint", "The state is a redacted projection: recent turns plus the context sources you enabled, never your full transcript."));
    advanced.append(advancedBody);
    return advanced;
  }
  function gatesSection() {
    const definitions = GATE_CATALOG;
    const enabled = definitions.filter((definition) => effectivePolicy(definition).enabled).length;
    const customised = definitions.filter((definition) => (definition.id in draft.jev.gatePolicy)).length;
    return collapsible({
      title: "Decisions",
      badge: `${enabled}/${definitions.length}`,
      expanded: gatesOpen,
      onToggle: (open) => {
        gatesOpen = open;
      },
      className: "lw-gates lw-card-details"
    }, (body) => {
      body.classList.add("lw-gate-body");
      body.append(el("p", "lw-hint", "Enabled decisions travel in one batched request per phase, so adding more costs no round trips. A decision that cannot answer uses its own fallback."));
      for (const category of GATE_CATEGORY_ORDER) {
        const group = definitions.filter((definition) => definition.category === category);
        if (group.length === 0)
          continue;
        const on = group.filter((definition) => effectivePolicy(definition).enabled).length;
        const head = el("div", "lw-cat-head");
        const title = el("span", "lw-cat-title");
        title.append(el("span", undefined, GATE_CATEGORY_LABELS[category]), el("span", "lw-cat-count", `${on}/${group.length}`));
        const all = button(on === group.length ? "Disable all" : "Enable all", () => {
          const next = { ...draft.jev.gatePolicy };
          for (const definition of group)
            next[definition.id] = { ...next[definition.id], enabled: on !== group.length };
          mutateJev({ gatePolicy: next }, true);
        });
        all.title = on === group.length ? `Turn off every ${GATE_CATEGORY_LABELS[category]} decision` : `Turn on every ${GATE_CATEGORY_LABELS[category]} decision`;
        head.append(title, all);
        body.append(head);
        for (const definition of group)
          body.append(gateCard(definition));
      }
      if (customised > 0) {
        const footer = el("div", "lw-cat-head");
        const cleared = button(`Reset ${customised} changed decision${customised === 1 ? "" : "s"} to defaults`, () => {
          mutateJev({ gatePolicy: {} }, true);
        });
        cleared.className = "lw-button lw-button-primary";
        footer.append(cleared);
        body.append(footer);
      }
    });
  }
  function gateCard(definition) {
    const policy = effectivePolicy(definition);
    const isOpen = openGates.has(definition.id);
    const isCustom = definition.id in draft.jev.gatePolicy;
    const card = el("div", "lw-gate");
    card.dataset.lwGate = definition.id;
    card.dataset.on = String(policy.enabled);
    card.dataset.open = String(isOpen);
    card.dataset.custom = String(isCustom);
    const switchSlot = el("div", "lw-control");
    const switchFallback = () => {
      const input = el("input");
      input.type = "checkbox";
      input.checked = policy.enabled;
      input.setAttribute("aria-label", definition.label);
      input.addEventListener("change", () => mutateGate(definition.id, { enabled: input.checked }));
      switchSlot.replaceChildren(input);
    };
    if (typeof ctx.components?.mountSwitch === "function") {
      queueMount(() => ctx.components.mountSwitch(switchSlot, {
        checked: policy.enabled,
        size: "sm",
        ariaLabel: definition.label,
        onChange: (checked) => mutateGate(definition.id, { enabled: checked })
      }), switchFallback);
    } else
      switchFallback();
    const copy = el("div", "lw-gate-copy");
    const meta = el("div", "lw-gate-meta");
    const shape = definition.codeOnly ? definition.appliesWhen ?? "Evaluated in code" : `${definition.primitiveLabel} · ${definition.phase === "gate" ? "before the Director" : "verifies the draft"}`;
    meta.append(el("span", undefined, shape));
    if (isCustom)
      meta.append(document.createTextNode(" · "), el("code", undefined, "custom"));
    copy.append(el("div", "lw-gate-name", definition.label), meta);
    const caret = el("button", "lw-gate-caret", isOpen ? "▾" : "▸");
    caret.type = "button";
    caret.setAttribute("aria-expanded", String(isOpen));
    caret.setAttribute("aria-label", `${isOpen ? "Hide" : "Show"} ${definition.label} settings`);
    caret.addEventListener("click", () => {
      if (isOpen)
        openGates.delete(definition.id);
      else
        openGates.add(definition.id);
      mutate({}, true);
    });
    const row = el("div", "lw-gate-row");
    row.append(switchSlot, copy, caret);
    card.append(row);
    if (isOpen)
      card.append(gateSheet(definition, policy, isCustom));
    return card;
  }
  function gateSheet(definition, policy, isCustom) {
    const sheet = el("div", "lw-gate-sheet");
    if (definition.codeOnly) {
      sheet.append(el("div", "lw-sheet-copy", definition.rationale));
      if (isCustom)
        sheet.append(gateReset(definition));
      return sheet;
    }
    sheet.append(el("div", "lw-sheet-copy", definition.rationale));
    if (definition.id === "model_route") {
      sheet.append(el("div", "lw-hint", "Set the default and optional strong Director models on the Director tab. Without a strong target, both choices use the default model."));
    }
    const floorHead = el("div", "lw-sheet-label");
    const value = el("button", "lw-diag-value", policy.threshold.toFixed(2));
    const effectiveFloor = el("div", "lw-hint");
    const updateEffectiveFloor = (threshold) => {
      effectiveFloor.textContent = `Effective floor: ${Math.max(threshold, draft.jev.minConfidence).toFixed(2)} (the higher of this decision's floor and the global floor).`;
    };
    const updateThreshold = (next) => {
      mutateGate(definition.id, { threshold: next });
      value.textContent = next.toFixed(2);
      updateEffectiveFloor(next);
    };
    updateEffectiveFloor(policy.threshold);
    value.type = "button";
    value.title = "Click to type an exact floor";
    let editing = false;
    value.addEventListener("click", () => {
      if (editing)
        return;
      editing = true;
      const input = numberInput(effectivePolicy(definition).threshold, 0, 1, 0.05, `${definition.label} threshold`, updateThreshold);
      input.className = "lw-input";
      value.replaceWith(input);
      input.focus();
      input.select();
    });
    floorHead.append(el("span", undefined, "Confidence floor"), value);
    sheet.append(floorHead);
    const track = el("div", "lw-control");
    const sliderFallback = () => {
      track.replaceChildren(numberInput(policy.threshold, 0, 1, 0.05, `${definition.label} threshold`, updateThreshold));
    };
    if (typeof ctx.components?.mountRangeSlider === "function") {
      queueMount(() => ctx.components.mountRangeSlider(track, {
        min: 0,
        max: 1,
        step: 0.05,
        value: policy.threshold,
        onCommit: updateThreshold
      }), sliderFallback);
    } else
      sliderFallback();
    const guidanceGate = definition.phase === "gate" && !["smart_trigger", "context_filter", "model_route"].includes(definition.id);
    sheet.append(track);
    sheet.append(effectiveFloor);
    sheet.append(el("div", "lw-hint", guidanceGate ? "Answers below this are left out of the Director's guidance." : "Answers below this are escalated: the decision is not acted on and its fallback applies instead."));
    if (guidanceGate) {
      sheet.append(el("div", "lw-hint", "The Director still runs without this decision."));
    } else if (supportedGateFallbacks(definition).length) {
      const fallbackHead = el("div", "lw-sheet-label");
      fallbackHead.append(el("span", undefined, "When the answer is missing or inconclusive"));
      const verifying = definition.phase === "verify";
      sheet.append(fallbackHead, selectControl(policy.fallback, supportedGateFallbacks(definition).map((value2) => ({
        value: value2,
        label: verifying && value2 === "skip" ? "Withhold the note" : GATE_FALLBACK_LABELS[value2]
      })), `${definition.label} fallback`, (next) => mutateGate(definition.id, { fallback: next })));
      if (verifying)
        sheet.append(el("div", "lw-hint", "Accept or ignore allows an inconclusive note through without saving derived scene state. Repair actions get one rewrite and recheck; if still unresolved, the note is withheld. A confident violation always requires repair. If the entire Jev request fails, the initial note continues unverified; a failed recheck withholds it."));
    } else {
      sheet.append(el("div", "lw-hint", definition.id === "context_filter" ? "If this decision cannot answer, the Director keeps its available context." : definition.id === "model_route" ? "If this decision cannot answer, the Director uses its normal model." : "If this decision cannot answer, its answer is ignored."));
    }
    if (isCustom)
      sheet.append(gateReset(definition));
    return sheet;
  }
  function gateReset(definition) {
    const reset = button("Reset to default", () => resetGate(definition.id));
    reset.className = "lw-button lw-gate-reset";
    return reset;
  }
  function latestTurnRun() {
    return (state?.runs ?? []).find((run) => run.channel === "director" && run.generationType !== "test" && !run.status.startsWith("test_") && !(run.status === "timeout" && !run.generationType && !run.trace)) ?? null;
  }
  function diagnosticsSection() {
    const run = latestTurnRun();
    const generationOutcome = run?.trace?.generationOutcome;
    const badge = !run ? undefined : run.trace?.directiveDisposition === "withheld" ? "note withheld" : run.trace?.verificationVerdict === "unverified" && run.status === "success" ? "unverified" : generationOutcome === "failed" || generationOutcome === "stopped" || generationOutcome === "superseded" ? generationOutcome : run.status === "success" ? run.jev?.status === "degraded" ? "degraded" : run.jev?.fallbackCount ? "partial" : "completed" : run.status;
    return collapsible({
      title: "Last turn",
      badge,
      badgeTone: run?.trace?.directiveDisposition === "withheld" || generationOutcome === "failed" || generationOutcome === "stopped" || generationOutcome === "superseded" ? "error" : run?.status === "success" ? run.jev?.status === "degraded" || run.jev?.fallbackCount ? "warning" : "success" : run?.status === "error" || run?.status === "timeout" ? "error" : "warning",
      expanded: diagnosticsOpen ?? Boolean(run),
      onToggle: (open) => {
        diagnosticsOpen = open;
      },
      className: "lw-card-details"
    }, (body) => {
      if (run)
        body.append(diagnosticsPanel(run));
      else
        body.append(el("p", "lw-hint", "Generate a reply to see the full turn trace here."));
    });
  }
  function rawTraceSection(title, value) {
    if (value == null)
      return null;
    const details = el("details", "lw-diag-raw");
    details.append(el("summary", undefined, title));
    let display = value;
    try {
      display = JSON.stringify(JSON.parse(value), null, 2);
    } catch {}
    details.append(el("pre", undefined, display));
    return details;
  }
  function traceStep(title, meta, open = false) {
    const details = el("details", "lw-diag-step");
    details.open = open;
    const summary = el("summary");
    summary.append(el("span", "lw-diag-step-title", title), el("span", "lw-diag-step-meta", meta));
    details.append(summary);
    return details;
  }
  function phaseStep(phase, skipped, open) {
    const title = phase.stage === "before_director" ? "1 · Before Director" : phase.stage === "verify_draft" ? "3 · Check draft" : "5 · Check revision";
    const flags = phase.gates.filter((gate) => gate.usedFallback).length;
    const meta = [
      `${phase.gates.length} decisions`,
      `${phase.requestCount} request${phase.requestCount === 1 ? "" : "s"}`,
      flags ? `${flags} fallback` : null,
      phase.error ? "error" : null
    ].filter(Boolean).join(" · ");
    const step = traceStep(title, meta, open);
    const metrics = el("div", "lw-diag-strip");
    metrics.append(el("span", "lw-badge", `${phase.durationMs}ms`));
    if (phase.resolvedModel)
      metrics.append(el("span", "lw-badge", phase.resolvedModel));
    if (phase.inputTokens !== null)
      metrics.append(el("span", "lw-badge", `${phase.inputTokens} in / ${phase.outputTokens ?? 0} out`));
    metrics.append(el("span", "lw-badge", `${phase.stateChars} state chars`));
    if (phase.stateCompacted)
      metrics.append(el("span", "lw-badge", "state compacted"));
    if (phase.costUsd !== null)
      metrics.append(el("span", "lw-badge", `$${phase.costUsd.toFixed(6)}`));
    step.append(metrics);
    if (phase.error)
      step.append(el("div", "lw-notice", phase.error));
    if (phase.requestCount === 0 && !phase.error)
      step.append(el("p", "lw-hint", "No request was needed for this pass."));
    if (skipped && phase.stage === "before_director" && phase.gates.length > 1) {
      step.append(el("p", "lw-hint", "Other answers arrived in the same request but did not affect this reply."));
    }
    const list = el("div", "lw-diag-list");
    for (const gate of phase.gates) {
      list.append(gateResultRow(gate, false, skipped && phase.stage === "before_director" && gate.gateId !== "smart_trigger"));
    }
    step.append(list);
    const request = rawTraceSection(phase.requestCount ? "Full Jev request" : "Prepared Jev payload", phase.requestJson);
    const response = rawTraceSection("Raw Jev response attempts", phase.responseJson);
    if (request)
      step.append(request);
    if (response)
      step.append(response);
    return step;
  }
  function copyReport(run) {
    const expanded = JSON.parse(JSON.stringify(run));
    const expand = (holder, field2, target) => {
      const raw = holder[field2];
      if (typeof raw !== "string")
        return;
      try {
        holder[target] = JSON.parse(raw);
      } catch {
        holder[target] = raw;
      }
      delete holder[field2];
    };
    if (expanded.trace) {
      expand(expanded.trace, "settingsJson", "settings");
      expand(expanded.trace, "incomingMessagesJson", "incomingMessages");
      expand(expanded.trace, "directorMessagesJson", "directorMessages");
      expand(expanded.trace, "initialResponseJson", "initialResponse");
      expand(expanded.trace, "worldStateBeforeJson", "worldStateBefore");
      expand(expanded.trace, "worldStateAfterJson", "worldStateAfter");
    }
    for (const phase of expanded.jev?.phases ?? []) {
      expand(phase, "requestJson", "request");
      expand(phase, "responseJson", "responseAttempts");
    }
    if (expanded.jev?.revision) {
      expand(expanded.jev.revision, "promptJson", "prompt");
      expand(expanded.jev.revision, "responseJson", "response");
    }
    return JSON.stringify({ format: "LumiWorld full turn trace", run: expanded }, null, 2);
  }
  async function copyTurn(button2, status, run) {
    try {
      const report = copyReport(run);
      if (navigator.clipboard?.writeText)
        await navigator.clipboard.writeText(report);
      else {
        const input = el("textarea");
        input.value = report;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        let copied = false;
        try {
          copied = document.execCommand("copy");
        } finally {
          input.remove();
        }
        if (!copied)
          throw new Error("Clipboard unavailable");
      }
      status.textContent = "Copied";
      button2.textContent = "Copied";
    } catch {
      status.textContent = "Could not copy. Check clipboard access.";
    }
  }
  function diagnosticsPanel(run) {
    const diagnostics = run.jev ?? null;
    const skippedByJev = diagnostics?.status === "skipped";
    const wrap = el("div", "lw-diag");
    const generationOutcome = run.trace?.generationOutcome;
    const outcome = run.trace?.directiveDisposition === "withheld" ? "LumiWorld withheld the Director note. The main reply used its original prompt." : generationOutcome === "failed" ? "The visible reply failed after LumiWorld prepared this turn." : generationOutcome === "stopped" ? "The visible reply was stopped after LumiWorld prepared this turn." : generationOutcome === "superseded" ? "A newer generation replaced this turn." : run.trace?.dryRun && run.status === "success" ? "Preview prepared a Director note; no live reply was changed." : run.status === "success" ? "Director note added to the main prompt." : skippedByJev ? "Jev chose not to run the Director. No LumiWorld note was added to the main prompt." : run.status === "timeout" ? "The Director timed out. No LumiWorld note was added." : run.status === "error" ? "The Director failed. No LumiWorld note was added." : "No LumiWorld note was added to the main prompt.";
    wrap.append(el("div", "lw-diag-outcome", outcome));
    const toolbar = el("div", "lw-diag-toolbar");
    if (run.timestamp >= Date.UTC(2000, 0, 1))
      toolbar.append(el("div", "lw-diag-time", `Recorded ${new Date(run.timestamp).toLocaleString()}`));
    const copy = el("button", "lw-button", "Copy all");
    copy.type = "button";
    const copyStatus = el("span", "lw-diag-copy-status");
    copyStatus.setAttribute("role", "status");
    copy.addEventListener("click", () => {
      copyTurn(copy, copyStatus, run);
    });
    toolbar.append(copy, copyStatus);
    wrap.append(toolbar);
    wrap.append(el("p", "lw-hint", "Copy all includes chat text and private prompts. Review it before sharing."));
    const strip = el("div", "lw-diag-strip");
    if (run.generationType)
      strip.append(el("span", "lw-badge", run.generationType));
    if (run.trace?.dryRun)
      strip.append(el("span", "lw-badge", "preview"));
    if (run.trace?.directiveDisposition)
      strip.append(el("span", "lw-badge", `note ${run.trace.directiveDisposition}`));
    if (run.trace?.verificationVerdict)
      strip.append(el("span", "lw-badge", `verification ${run.trace.verificationVerdict}`));
    if (generationOutcome)
      strip.append(el("span", "lw-badge", `reply ${generationOutcome}`));
    if (run.trace?.worldStateOutcome && run.trace.worldStateOutcome !== "not_used")
      strip.append(el("span", "lw-badge", `scene state ${run.trace.worldStateOutcome}`));
    if (run.connectionName || run.connectionId || run.model)
      strip.append(el("span", "lw-badge", [run.connectionName ?? run.connectionId, run.model].filter(Boolean).join(" · ")));
    if (run.durationMs !== null && run.durationMs !== undefined)
      strip.append(el("span", "lw-badge", `${run.durationMs}ms total`));
    if (run.directorDurationMs !== null && run.directorDurationMs !== undefined)
      strip.append(el("span", "lw-badge", `${run.directorDurationMs}ms Director`));
    if (diagnostics) {
      if (diagnostics.provider)
        strip.append(el("span", "lw-badge", diagnostics.provider));
      if (diagnostics.model && diagnostics.model !== diagnostics.resolvedModel)
        strip.append(el("span", "lw-badge", `requested ${diagnostics.model}`));
      if (diagnostics.resolvedModel)
        strip.append(el("span", "lw-badge", diagnostics.resolvedModel));
      strip.append(el("span", "lw-badge", `${diagnostics.requestCount} Jev request${diagnostics.requestCount === 1 ? "" : "s"}`));
      strip.append(el("span", "lw-badge", `${diagnostics.gateCount} recorded decisions`));
      if (diagnostics.fallbackCount)
        strip.append(pill(`${diagnostics.fallbackCount} fallback${skippedByJev ? " · unused answers included" : ""}`, "warning"));
      if (diagnostics.escalatedCount)
        strip.append(el("span", "lw-badge", `${diagnostics.escalatedCount} escalated${skippedByJev ? " · unused answers included" : ""}`));
      if (diagnostics.inputTokens !== null)
        strip.append(el("span", "lw-badge", `${diagnostics.inputTokens} in / ${diagnostics.outputTokens ?? 0} out`));
      if (diagnostics.costUsd !== null)
        strip.append(el("span", "lw-badge", `$${diagnostics.costUsd.toFixed(6)} Jev`));
      if (diagnostics.stateCompacted)
        strip.append(el("span", "lw-badge", "state compacted"));
    } else
      strip.append(el("span", "lw-badge", "Jev not used"));
    wrap.append(strip);
    if (run.error) {
      const notice2 = el("div", "lw-notice", run.error);
      notice2.dataset.tone = "warning";
      wrap.append(notice2);
    }
    if (run.trace?.generationError) {
      const notice2 = el("div", "lw-notice", run.trace.generationError);
      notice2.dataset.tone = "warning";
      wrap.append(notice2);
    }
    if (run.trace?.verificationReason) {
      const notice2 = el("div", "lw-notice", run.trace.verificationReason);
      notice2.dataset.tone = run.trace.verificationVerdict === "clean" ? "success" : "warning";
      wrap.append(notice2);
    }
    if (diagnostics?.error && diagnostics.error !== run.error) {
      const notice2 = el("div", "lw-notice", diagnostics.error);
      notice2.dataset.tone = "warning";
      wrap.append(notice2);
    }
    const incoming = rawTraceSection("Full incoming messages", run.trace?.incomingMessagesJson);
    if (incoming)
      wrap.append(incoming);
    const settings = rawTraceSection("Settings used for this turn", run.trace?.settingsJson);
    if (settings)
      wrap.append(settings);
    const phases = diagnostics?.phases ?? [];
    if (phases.length) {
      const before = phases.find((phase) => phase.stage === "before_director");
      if (before)
        wrap.append(phaseStep(before, skippedByJev, !phases.some((phase) => phase.stage === "verify_revision")));
    } else if (diagnostics?.gates.length) {
      const legacy = traceStep("Jev decisions", `${diagnostics.gates.length} recorded`, true);
      legacy.append(el("p", "lw-hint", "This older turn did not save separate pass details."));
      if (skippedByJev && diagnostics.gates.length > 1)
        legacy.append(el("p", "lw-hint", "Other Jev answers were not used after the skip decision."));
      const list = el("div", "lw-diag-list");
      for (const gate of diagnostics.gates)
        list.append(gateResultRow(gate, gate.gateId === "confidence_escalation" || gate.gateId === "budget_degradation", skippedByJev && gate.gateId !== "smart_trigger"));
      legacy.append(list);
      wrap.append(legacy);
    } else if (diagnostics?.gateCount)
      wrap.append(el("p", "lw-hint", "Decision details were not saved for this turn."));
    if (run.trace?.directorMessagesJson || run.trace?.initialDirective || run.directivePreview) {
      const draft2 = traceStep("2 · Director draft", run.trace?.initialDirective ? "returned" : "no draft");
      if (run.trace?.initialDirective)
        draft2.append(el("div", "lw-diag-outcome", run.trace.initialDirective));
      else if (run.directivePreview)
        draft2.append(el("div", "lw-diag-outcome", run.directivePreview));
      const prompt = rawTraceSection("Full Director prompt", run.trace?.directorMessagesJson);
      const response = rawTraceSection("Raw Director response", run.trace?.initialResponseJson);
      if (prompt)
        draft2.append(prompt);
      if (response)
        draft2.append(response);
      wrap.append(draft2);
    }
    const draftCheck = phases.find((phase) => phase.stage === "verify_draft");
    if (draftCheck)
      wrap.append(phaseStep(draftCheck, false, false));
    if (diagnostics?.revision) {
      const revision = diagnostics.revision;
      const step = traceStep("4 · Director revision", `${revision.action} · ${revision.status} · ${revision.durationMs}ms`, true);
      step.append(el("p", "lw-hint", revision.reason));
      if (revision.error)
        step.append(el("div", "lw-notice", revision.error));
      if (revision.revisedDirective)
        step.append(el("div", "lw-diag-outcome", revision.revisedDirective));
      if (revision.unresolved)
        step.append(el("p", "lw-hint", "The final check did not confidently clear the key guardrails after the one allowed revision."));
      const prompt = rawTraceSection("Full revision prompt", revision.promptJson);
      const response = rawTraceSection("Raw revision response", revision.responseJson);
      if (prompt)
        step.append(prompt);
      if (response)
        step.append(response);
      wrap.append(step);
    }
    const revisionCheck = phases.find((phase) => phase.stage === "verify_revision");
    if (revisionCheck)
      wrap.append(phaseStep(revisionCheck, false, true));
    const final = traceStep("Final outcome", [run.status, generationOutcome ? `reply ${generationOutcome}` : null].filter(Boolean).join(" · "), true);
    if (run.trace?.finalDirective)
      final.append(el("div", "lw-diag-outcome", run.trace.finalDirective));
    else if (run.trace?.directiveDisposition !== "withheld" && run.directivePreview)
      final.append(el("div", "lw-diag-outcome", run.directivePreview));
    if (run.worldInfoActivatedCount !== null && run.worldInfoActivatedCount !== undefined) {
      final.append(el("p", "lw-hint", `World Info: ${run.worldInfoActivatedCount} activated, ${run.worldInfoFetchedCount ?? 0} fetched, ${run.worldInfoFallbackTaggedCount ?? 0} fallback tagged.`));
    }
    if (run.worldInfoFetchError)
      final.append(el("p", "lw-hint", run.worldInfoFetchError));
    const beforeState = rawTraceSection("Scene state before", run.trace?.worldStateBeforeJson);
    const afterState = rawTraceSection("Scene state after Director", run.trace?.worldStateAfterJson);
    if (beforeState)
      final.append(beforeState);
    if (afterState)
      final.append(afterState);
    if (run.trace?.finalReply !== null && run.trace?.finalReply !== undefined) {
      const reply = rawTraceSection(run.trace.generationOutcome === "stopped" ? "Partial visible reply" : "Final visible reply", run.trace.finalReply);
      if (reply)
        final.append(reply);
    } else if (run.trace?.generationOutcome === "pending")
      final.append(el("p", "lw-hint", "Waiting for the visible reply to finish."));
    if (run.trace?.messageId)
      final.append(el("p", "lw-hint", `Saved message: ${run.trace.messageId}`));
    const computed = diagnostics?.gates.filter((gate) => gate.gateId === "confidence_escalation" || gate.gateId === "budget_degradation") ?? [];
    if (computed.length) {
      const list = el("div", "lw-diag-list");
      for (const gate of computed)
        list.append(gateResultRow(gate, true));
      final.append(list);
    }
    wrap.append(final);
    return wrap;
  }
  function gateResultRow(record, informational = false, unused = false) {
    const flagged = !informational && !unused && (record.usedFallback || record.escalated);
    const row = el("div", "lw-diag-row");
    row.dataset.flag = String(flagged);
    row.dataset.on = String(!informational && !unused);
    const head = el("div", "lw-diag-head");
    head.append(el("span", "lw-diag-name", record.label), el("span", "lw-diag-value", describeGateValue(record)));
    const meta = el("div", "lw-diag-meta");
    if (record.confidence !== null) {
      const confidence = el("span", "lw-badge", `${record.confidenceDerived ? "~" : ""}${record.confidence.toFixed(2)}`);
      if (!unused && record.confidence < record.threshold) {
        confidence.dataset.tone = "warning";
        confidence.title = `Below the ${record.threshold.toFixed(2)} floor`;
      }
      meta.append(confidence);
    }
    if (record.usedFallback && !informational && !unused) {
      const guidanceGate = record.phase === "gate" && !["smart_trigger", "context_filter", "model_route"].includes(record.gateId);
      const definition = GATE_CATALOG.find((gate) => gate.id === record.gateId);
      const fallbackLabel = guidanceGate || definition && !supportedGateFallbacks(definition).length ? "Decision ignored" : record.phase === "verify" && record.fallback === "skip" ? "Withhold the note" : GATE_FALLBACK_LABELS[record.fallback];
      const fallback = el("span", "lw-badge", fallbackLabel);
      fallback.dataset.tone = "warning";
      meta.append(fallback);
    } else if (!informational && !unused && directorGuidanceFromGates([record])) {
      meta.append(el("span", "lw-badge", "Sent to Director"));
    }
    row.append(head, meta);
    if (record.note && !unused)
      row.append(el("span", "lw-diag-note", record.note));
    const evidence = el("details", "lw-diag-evidence");
    evidence.append(el("summary", undefined, "Full decision evidence"), el("pre", undefined, JSON.stringify(record, null, 2)));
    row.append(evidence);
    return row;
  }
  function describeGateValue(record) {
    if (record.value === null)
      return "no answer";
    if (typeof record.value === "boolean")
      return record.value ? "yes" : "no";
    return String(record.value);
  }
  function canTest() {
    const connection = selectedConnection();
    return !!(state?.permissions.generation && connection && (draft.modelOverride.trim() || connection.model.trim()));
  }
  function testDirector() {
    if (testPending || !canTest())
      return;
    testPending = true;
    showNotice({ tone: "info", text: "Testing Director…" }, 0);
    updateTestButton();
    send({ type: "test_controller", settings: draft });
  }
  function updateTestButton() {
    const node = drawer.root.querySelector("[data-lw-test]");
    if (node) {
      node.disabled = testPending || !canTest();
      node.setAttribute("aria-busy", String(testPending));
      node.replaceChildren();
      const icon = el("span");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="m7 4 9 6-9 6V4Z"/></svg>`;
      node.append(icon, document.createTextNode(testPending ? "Testing Director…" : "Test Director"));
    }
    const hint = drawer.root.querySelector("[data-lw-test-hint]");
    if (hint) {
      hint.textContent = !selectedConnection() ? "Choose a connection to test the Director." : !state?.permissions.generation ? "Generation permission is required to test." : !canTest() ? "Choose a model to test the Director." : "Uses a sample prompt. Your chat stays unchanged.";
    }
  }
  function renderWarnings(target) {
    if (!state)
      return;
    const missing = [
      !state.permissions.interceptor ? "Interceptor" : null,
      !state.permissions.generation ? "Generation" : null,
      draft.includeCharacter && !state.permissions.characters ? "Characters" : null,
      draft.includeUserPersona && !state.permissions.personas ? "Personas" : null,
      draft.includeWorldInfoEntries && !state.permissions.worldBooks ? "World Books" : null
    ].filter(Boolean);
    if (missing.length) {
      const warning = el("div", "lw-notice", `Grant ${missing.join(", ")} permission${missing.length === 1 ? "" : "s"} in Lumiverse Extensions.`);
      warning.dataset.tone = "warning";
      target.append(warning);
    }
    if (state.connectionError) {
      const warning = el("div", "lw-notice", state.connectionError);
      warning.dataset.tone = "error";
      target.append(warning);
    }
    if (draft.enabled && !draft.generationTypes.length) {
      const warning = el("div", "lw-notice", "No reply types are selected, so the Director will not run.");
      warning.dataset.tone = "warning";
      target.append(warning);
    }
  }
  function updateWarnings() {
    const target = drawer.root.querySelector("[data-lw-warnings]");
    if (!target)
      return;
    target.replaceChildren();
    renderWarnings(target);
    target.hidden = !target.childElementCount;
  }
  function buildHeader() {
    if (headerElement)
      return headerElement;
    const header = el("header", "lw-header");
    const brand = el("div", "lw-brand");
    const icon = el("div", "lw-icon");
    icon.innerHTML = ICON;
    icon.setAttribute("aria-hidden", "true");
    const title = el("div");
    headerTitle = el("h1", "lw-title", "World");
    const status = el("span", "lw-status");
    status.dataset.lwHeaderStatus = "";
    title.append(headerTitle, status);
    brand.append(icon, title);
    headerToggleSlot = el("div", "lw-control");
    header.append(brand, headerToggleSlot);
    headerElement = header;
    refreshHeader();
    return header;
  }
  function refreshHeader() {
    if (!headerTitle || !headerToggleSlot)
      return;
    const jev = activeTab === "jev";
    const world = activeTab === "world";
    headerTitle.textContent = jev ? "Jev" : world ? "World" : "Director";
    const enabled = jev ? draft.jev.enabled : world ? draft.worldStateEnabled : draft.enabled;
    if (headerMountedTab !== activeTab || headerMountedEnabled !== enabled) {
      if (headerToggleHandle) {
        const index = handles.indexOf(headerToggleHandle);
        if (index !== -1)
          handles.splice(index, 1);
        try {
          headerToggleHandle.destroy();
        } catch {}
        headerToggleHandle = null;
      }
      headerToggleSlot.replaceChildren();
      const ariaLabel = jev ? "Enable Jev" : world ? "Enable World State" : "Enable Director";
      const onChange = jev ? (next) => {
        headerMountedEnabled = next;
        mutateJev({ enabled: next }, true);
      } : world ? (next) => {
        headerMountedEnabled = next;
        mutate({ worldStateEnabled: next, jev: { ...draft.jev, worldStateEnabled: next } }, true);
      } : (next) => {
        headerMountedEnabled = next;
        mutate({ enabled: next });
      };
      const slot = headerToggleSlot;
      const fallback = () => {
        const input = el("input");
        input.type = "checkbox";
        input.checked = enabled;
        input.setAttribute("aria-label", ariaLabel);
        input.addEventListener("change", () => onChange(input.checked));
        slot.replaceChildren(input);
      };
      let mounted = false;
      if (typeof ctx.components?.mountSwitch === "function") {
        try {
          headerToggleHandle = ctx.components.mountSwitch(slot, {
            checked: enabled,
            size: "md",
            ariaLabel,
            onChange
          });
          mounted = true;
        } catch {
          headerToggleHandle = null;
        }
      }
      if (!mounted)
        fallback();
      headerMountedTab = activeTab;
      headerMountedEnabled = enabled;
    }
    updateHeaderStatus();
  }
  function refreshIntro() {
    const intro = drawer.root.querySelector("[data-lw-intro]");
    if (!intro)
      return;
    intro.textContent = activeTab === "jev" ? "Gate the Director with cheap structured decisions, and inspect what it decided." : activeTab === "world" ? "Live scene state, spatial map, and per-chat Director steering." : "Configure the Director connection, context, placement, and turn history.";
  }
  function updateHeaderStatus() {
    const badge = drawer.root.querySelector("[data-lw-header-status]");
    if (!badge || !state)
      return;
    if (livePhase && livePhase.stage !== "idle") {
      badge.textContent = livePhase.detail || `Working (${livePhase.stage})…`;
      badge.dataset.tone = "warning";
      return;
    }
    if (activeTab === "jev") {
      const ready2 = draft.jev.enabled && canTestJev();
      badge.textContent = !draft.jev.enabled ? "Disabled" : jevStatusLabel();
      badge.dataset.tone = !draft.jev.enabled ? "neutral" : ready2 ? "success" : "warning";
      return;
    }
    if (activeTab === "world") {
      if (!draft.worldStateEnabled) {
        badge.textContent = "Disabled";
        badge.dataset.tone = "neutral";
        return;
      }
      if (!draft.enabled) {
        badge.textContent = "Director is off";
        badge.dataset.tone = "warning";
        return;
      }
      const directorReady = !!state.permissions.interceptor && canTest() && draft.generationTypes.length > 0;
      if (!directorReady) {
        badge.textContent = "Director needs setup";
        badge.dataset.tone = "warning";
        return;
      }
      const chatId = currentChatId();
      if (!chatId) {
        badge.textContent = "Open a chat";
        badge.dataset.tone = "neutral";
        return;
      }
      const ws = state.worldState;
      const checkpoints = state.worldCheckpointCount ?? 0;
      badge.textContent = ws && ws.turn > 0 ? `Turn ${ws.turn}${checkpoints ? ` · ${checkpoints} checkpoint${checkpoints === 1 ? "" : "s"}` : ""}` : "Ready · awaiting first turn";
      badge.dataset.tone = "success";
      return;
    }
    const ready = draft.enabled && !!state.permissions.interceptor && canTest() && draft.generationTypes.length > 0;
    badge.textContent = !draft.enabled ? "Disabled" : ready ? "Ready for replies" : "Setup needed";
    badge.dataset.tone = ready ? "success" : draft.enabled ? "warning" : "neutral";
  }
  function viewTabs() {
    const list = el("div", "lw-tabs");
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-label", "LumiWorld views");
    const entries = [
      { id: "world", label: "World", hint: "Live scene state, spatial map, and per-chat Director steering" },
      { id: "director", label: "Director", hint: "Connection, turn history, triggers, context, and templates" },
      { id: "jev", label: "Jev", hint: "Last turn trace, presets, setup, and decisions" }
    ];
    for (const entry of entries) {
      const tab = el("button", "lw-tab");
      tab.type = "button";
      tab.id = `lw-tab-${entry.id}`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(activeTab === entry.id));
      tab.setAttribute("aria-controls", `lw-view-${entry.id}`);
      tab.tabIndex = activeTab === entry.id ? 0 : -1;
      tab.title = entry.hint;
      const content = el("span", "lw-tab-content");
      content.append(el("span", "lw-tab-label", entry.label));
      const marker = tabMarker(entry.id);
      if (marker) {
        const dot = el("span", "lw-tab-dot");
        dot.style.background = marker.tone === "warning" ? "var(--lumiverse-warning)" : marker.tone === "success" ? "var(--lumiverse-success)" : "var(--lumiverse-text-muted)";
        dot.title = marker.label;
        dot.setAttribute("aria-hidden", "true");
        content.append(dot);
      }
      tab.append(content);
      tab.addEventListener("click", () => activateView(entry.id));
      tab.addEventListener("keydown", (event) => {
        const key = event.key;
        if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End")
          return;
        event.preventDefault();
        const index = entries.findIndex((candidate) => candidate.id === activeTab);
        const next = key === "Home" ? 0 : key === "End" ? entries.length - 1 : key === "ArrowRight" ? (index + 1) % entries.length : (index - 1 + entries.length) % entries.length;
        activateView(entries[next].id);
        drawer.root.querySelector(`#lw-tab-${entries[next].id}`)?.focus();
      });
      list.append(tab);
    }
    return list;
  }
  function tabMarker(tab) {
    if (!state)
      return null;
    if (tab === "director") {
      if (!draft.enabled)
        return null;
      if (!state.permissions.interceptor)
        return { tone: "warning", label: "Interceptor permission is not granted" };
      if (!draft.generationTypes.length)
        return { tone: "warning", label: "No reply types are selected" };
      if (!canTest())
        return { tone: "warning", label: "Choose a connection and model" };
      return null;
    }
    if (tab === "world") {
      if (!draft.worldStateEnabled)
        return null;
      if (state.worldState && state.worldState.turn > 0) {
        return { tone: "success", label: `Scene tracked (turn ${state.worldState.turn})` };
      }
      return null;
    }
    if (!draft.jev.enabled)
      return { tone: "off", label: "Jev is off" };
    const problem = decisionSetupProblem();
    return problem ? { tone: "warning", label: problem } : { tone: "success", label: "Jev is active" };
  }
  function activateView(tab) {
    activeTab = tab;
    for (const buttonNode of drawer.root.querySelectorAll('[role="tab"]')) {
      buttonNode.setAttribute("aria-selected", String(buttonNode.id === `lw-tab-${tab}`));
      buttonNode.tabIndex = buttonNode.id === `lw-tab-${tab}` ? 0 : -1;
    }
    for (const view of drawer.root.querySelectorAll("[data-lw-view]")) {
      view.hidden = view.dataset.lwView !== tab;
    }
    activeElementInside(drawer.root)?.blur();
    refreshHeader();
    refreshIntro();
  }
  function activeElementInside(root) {
    const active = document.activeElement;
    return active && root.contains(active) ? active : null;
  }
  function render() {
    preserveDrawerScroll(renderContents);
  }
  function renderContents() {
    destroyHandles();
    pending = [];
    nextFieldId = 0;
    const root = el("div", "lw-root");
    const shell = el("div", "lw-shell");
    root.append(shell);
    shell.append(buildHeader());
    const intro = el("p", "lw-intro");
    intro.dataset.lwIntro = "";
    shell.append(intro);
    const notices = el("div");
    notices.dataset.lwNotice = "";
    const warnings = el("div");
    warnings.dataset.lwWarnings = "";
    shell.append(notices, warnings);
    renderWarnings(warnings);
    warnings.hidden = !warnings.childElementCount;
    if (!state) {
      shell.append(el("div", "lw-loading", "Loading LumiWorld settings…"));
      drawer.root.replaceChildren(root);
      updateDirectorStatus();
      renderNotice();
      return;
    }
    shell.append(viewTabs());
    const worldView = renderWorldView();
    const directorView = renderDirectorView();
    const jevView = renderJevView();
    shell.append(worldView, directorView, jevView);
    const footer = el("footer", "lw-footer");
    footer.append(el("span", undefined, `LumiWorld ${VERSION}`));
    const footerStatus = el("div", "lw-footer-status");
    const saveStatus = el("span", "lw-save");
    saveStatus.dataset.lwSaveStatus = "";
    saveStatus.setAttribute("role", "status");
    const retry = button("Retry save", () => scheduleSave(0));
    retry.dataset.lwRetry = "";
    footerStatus.append(saveStatus, retry);
    footer.append(footerStatus);
    shell.append(footer);
    drawer.root.replaceChildren(root);
    flushMounts();
    activateView(activeTab);
    updateDirectorStatus();
    updateSaveStatus();
    updateTestButton();
    updateDecisionModels();
    renderNotice();
  }
  function renderDirectorView() {
    const view = el("div", "lw-panel-view");
    view.dataset.lwView = "director";
    view.setAttribute("role", "tabpanel");
    view.setAttribute("aria-labelledby", "lw-tab-director");
    const core = el("section", "lw-setup");
    core.setAttribute("aria-label", "Director connection");
    core.append(el("h2", "lw-section-title", "Default Director · cheap route"));
    const fields = el("div", "lw-fields");
    fields.append(connectionField(), modelField());
    core.append(fields);
    const actions = el("div", "lw-actions");
    const test = button("Test Director", testDirector, true);
    test.dataset.lwTest = "";
    const testHint = el("div", "lw-hint lw-test-hint");
    testHint.dataset.lwTestHint = "";
    testHint.id = "lw-test-hint";
    test.setAttribute("aria-describedby", testHint.id);
    actions.append(test, testHint);
    core.append(actions);
    const hasStrongTarget = Boolean(draft.strongConnectionId || draft.strongModelOverride.trim());
    const strong = el("details", "lw-details lw-sub-details");
    strong.setAttribute("aria-label", "Strong Director target");
    strong.open = strongDirectorOpen ?? hasStrongTarget;
    strong.addEventListener("toggle", () => {
      strongDirectorOpen = strong.open;
    });
    const strongSummary = el("summary");
    const strongCopy = el("span", "lw-summary-copy");
    strongCopy.append(el("span", undefined, "Strong Director · optional"), el("span", "lw-hint", hasStrongTarget ? "Configured for Jev model routing" : "Used only when Jev model routing chooses strong"));
    strongSummary.append(strongCopy);
    strong.append(strongSummary);
    const strongBody = el("div", "lw-details-body");
    strongBody.append(el("p", "lw-hint", "Leave both fields blank to use the default Director model."));
    const strongFields = el("div", "lw-fields");
    strongFields.append(connectionField(true), modelField(true));
    strongBody.append(strongFields);
    strong.append(strongBody);
    core.append(strong);
    view.append(core);
    const runsWrap = el("div");
    runsWrap.style.marginTop = "14px";
    runsWrap.append(renderDirectorRunsSection());
    view.append(runsWrap);
    const delivery = el("section", "lw-section");
    delivery.append(el("h2", "lw-section-title", "Triggers, placement & cadence"));
    const options = el("fieldset", "lw-options");
    options.append(el("legend", "lw-section-title", "Run before"));
    for (const type of VISIBLE_GENERATION_TYPES) {
      const label = el("label", "lw-option");
      const input = el("input");
      input.type = "checkbox";
      input.checked = draft.generationTypes.includes(type);
      input.addEventListener("change", () => mutate({ generationTypes: input.checked ? [...draft.generationTypes, type] : draft.generationTypes.filter((item) => item !== type) }));
      label.append(input, el("span", undefined, LABELS[type]));
      options.append(label);
    }
    delivery.append(options);
    const deliveryFields = el("div", "lw-fields");
    deliveryFields.style.marginTop = "14px";
    deliveryFields.append(field("Injection placement", selectControl(draft.injectionPosition, [
      { value: "before_last_user", label: "Before last user message (Cache-friendly)" },
      { value: "after_chat_history", label: "After chat history" },
      { value: "depth", label: "At chat history depth" },
      { value: "top", label: "Top of prompt (Legacy)" }
    ], "Injection placement", (value) => mutate({ injectionPosition: value }, true)), "Keeps prefix prompt caches warm and improves recency adherence."), field("Injection role", selectControl(draft.injectionRole, [
      { value: "system", label: "System" },
      { value: "user", label: "User" }
    ], "Injection role", (value) => mutate({ injectionRole: value }))));
    if (draft.injectionPosition === "depth") {
      deliveryFields.append(numberField("Injection depth", "injectionDepth", draft.injectionDepth, 0, 12, 1, "Messages back from the end of chat history (0 = after the last message, 1 = before the last message)."));
    }
    deliveryFields.append(numberField("Run cadence (every N turns)", "cadenceEveryNTurns", draft.cadenceEveryNTurns, 1, 10, 1, "1 runs every eligible turn; higher skips intermediate turns unless forced or steered with a one-shot note."));
    delivery.append(deliveryFields);
    const pillSwitchWrap = el("div", "lw-context");
    pillSwitchWrap.style.marginTop = "10px";
    pillSwitchWrap.append(switchField("Show live progress pill in chat", draft.showLivePhasePill, (showLivePhasePill) => {
      mutate({ showLivePhasePill });
      updateLivePhaseUI();
    }, "Displays a compact status pill above the composer while LumiWorld is running."));
    delivery.append(pillSwitchWrap);
    view.append(delivery);
    const context = el("section", "lw-section");
    context.append(el("h2", "lw-section-title", "Context & World tracking"));
    const contextRows = el("div", "lw-context");
    contextRows.append(switchField("Character", draft.includeCharacter, (includeCharacter) => mutate({ includeCharacter })), switchField("User persona", draft.includeUserPersona, (includeUserPersona) => mutate({ includeUserPersona })), switchField("Activated World Info", draft.includeWorldInfoEntries, (includeWorldInfoEntries) => mutate({ includeWorldInfoEntries })), switchField("Long-term chat memories", draft.includeChatMemories, (includeChatMemories) => mutate({ includeChatMemories }), "Includes semantically recalled past conversation chunks when Lumiverse chat vectorization is enabled."), switchField("Scene state ledger", draft.injectWorldStateToDirector, (injectWorldStateToDirector) => mutate({ injectWorldStateToDirector }), "Send this chat’s saved World State summary to the Director."), switchField("Track physical space & postures", draft.spatialTrackingEnabled, (spatialTrackingEnabled) => mutate({ spatialTrackingEnabled }, true), "Reconciles room zones, character positions, postures, facing, and props during each Director turn (0 extra LLM calls)."), switchField("Bundle spatial continuity in Director block", draft.injectSpatialInDirectorBlock, (injectSpatialInDirectorBlock) => mutate({ injectSpatialInDirectorBlock }), "Appends the reconciled [Physical Space & Blocking] anchor inside [LumiWorld Director] for the main chat model."), switchField("Sync space after each reply (background)", draft.backgroundSpatialSync, (backgroundSpatialSync) => mutate({ backgroundSpatialSync }), "Optional lightweight async pass after each reply so the Zone Map updates immediately, even on skipped turns."));
    context.append(contextRows);
    view.append(context);
    const notes = el("details", "lw-details");
    notes.open = notesOpen;
    notes.addEventListener("toggle", () => {
      notesOpen = notes.open;
    });
    const notesSummary = el("summary");
    const notesCopy = el("span", "lw-summary-copy");
    const notesHint = el("span", "lw-hint", draft.additionalNotes.trim() ? "Shared across all chats" : "Optional global guidance for every chat");
    notesHint.dataset.lwNotesHint = "";
    notesCopy.append(el("span", undefined, "Global Director notes"), notesHint);
    notesSummary.append(notesCopy);
    notes.append(notesSummary);
    const notesBody = el("div", "lw-details-body");
    notesBody.append(textAreaField("Private guidance (all chats)", "additionalNotes", draft.additionalNotes));
    notes.append(notesBody);
    view.append(notes);
    const advanced = el("details", "lw-details");
    advanced.open = advancedOpen;
    advanced.addEventListener("toggle", () => {
      advancedOpen = advanced.open;
    });
    const advancedSummary = el("summary");
    const advancedCopy = el("span", "lw-summary-copy");
    advancedCopy.append(el("span", undefined, "Advanced settings"), el("span", "lw-hint", "Request settings & prompt templates"));
    advancedSummary.append(advancedCopy);
    advanced.append(advancedSummary);
    const advancedBody = el("div", "lw-details-body");
    const parameters = el("div", "lw-fields");
    parameters.append(numberField("Temperature", "temperature", draft.temperature, 0, 2, 0.05), numberField("Timeout (ms)", "timeoutMs", draft.timeoutMs, 1000, 300000, 1000, "Lumiverse limits interceptors to five minutes."), numberField("History messages", "historyMessageLimit", draft.historyMessageLimit, 0, Number.MAX_SAFE_INTEGER, 1), numberField("Prompt cap (chars)", "maxInputChars", draft.maxInputChars, 4000, 500000, 1000), numberField("Run log limit", "runLogLimit", draft.runLogLimit, 0, 50, 1));
    advancedBody.append(parameters);
    advanced.append(advancedBody);
    view.append(advanced);
    const templates = el("details", "lw-details");
    templates.open = templatesOpen;
    templates.addEventListener("toggle", () => {
      templatesOpen = templates.open;
    });
    templates.append(el("summary", undefined, "Prompt templates"));
    const templateBody = el("div", "lw-details-body");
    const activePreset = draft.promptPresets.find((preset) => preset.id === draft.activePromptPresetId);
    templateBody.append(field("Active preset", selectControl(draft.activePromptPresetId, [
      { value: BUILTIN_PROMPT_PRESET_ID, label: "Built-in default" },
      ...draft.promptPresets.map((preset) => ({ value: preset.id, label: preset.name }))
    ], "Prompt preset", choosePromptPreset)));
    const presetActions = el("div", "lw-preset-actions");
    const create = button("New preset from current", createPromptPreset);
    create.disabled = draft.promptPresets.length >= 20;
    presetActions.append(create);
    if (activePreset) {
      presetActions.append(button("Use built-in defaults", () => choosePromptPreset(BUILTIN_PROMPT_PRESET_ID)));
      presetActions.append(button(pendingPresetDeleteId === activePreset.id ? "Confirm delete preset" : "Delete preset", () => deletePromptPreset(activePreset.id)));
    }
    templateBody.append(presetActions);
    if (activePreset) {
      const name = textInput(activePreset.name, "Name this preset", "Preset name", () => {});
      name.maxLength = 80;
      name.addEventListener("change", () => {
        const next = name.value.trim();
        if (!next) {
          name.value = activePreset.name;
          return;
        }
        mutate({ promptPresets: draft.promptPresets.map((preset) => preset.id === activePreset.id ? { ...preset, name: next } : preset) }, true);
      });
      templateBody.append(field("Preset name", name));
    } else {
      templateBody.append(el("p", "lw-hint", "The built-in templates are always available. Create a preset to edit a copy."));
    }
    templateBody.append(textAreaField("System template", "systemTemplate", draft.systemTemplate), textAreaField("User template", "userTemplate", draft.userTemplate));
    templates.append(templateBody);
    advancedBody.append(templates);
    return view;
  }
  function renderDirectorRunsSection() {
    const runs = (state?.runs ?? []).filter((run) => run.channel !== "world_agent");
    return collapsible({
      title: "Recent Director turns",
      badge: runs.length ? `${runs.length}` : undefined,
      expanded: runsOpen,
      onToggle: (next) => {
        runsOpen = next;
      },
      className: "lw-card-details"
    }, (body) => {
      if (!runs.length) {
        body.append(el("p", "lw-hint", "Generate a reply (or run Test Director) to inspect recent Director notes, latency, and injection placement here."));
        return;
      }
      const list = el("div", "lw-run-list");
      for (const run of runs.slice(0, 12)) {
        const card = el("div", "lw-run-card");
        const head = el("div", "lw-run-head");
        const left = el("div", "lw-diag-strip");
        const tone = run.status === "success" || run.status === "test_success" ? "success" : run.status === "skipped" ? "neutral" : "error";
        left.append(pill(run.status.replace("_", " "), tone));
        if (run.generationType)
          left.append(el("span", "lw-badge", run.generationType));
        if (run.model)
          left.append(el("span", "lw-badge", run.model));
        if (run.durationMs != null)
          left.append(el("span", "lw-badge", `${Math.round(run.durationMs)}ms`));
        if (run.injectionPosition) {
          left.append(el("span", "lw-badge", `${run.injectionPosition}${run.injectionIndex != null ? ` @#${run.injectionIndex}` : ""}`));
        }
        const time = el("span", "lw-diag-time", new Date(run.timestamp).toLocaleTimeString());
        head.append(left, time);
        card.append(head);
        const text = run.trace?.finalDirective ?? run.directivePreview ?? run.error ?? "No directive produced.";
        card.append(el("p", "lw-run-preview", text));
        if (run.trace?.finalDirective || run.directivePreview) {
          const actions = el("div", "lw-item-actions");
          const copyBtn = button("Copy note", () => {
            const note = run.trace?.finalDirective ?? run.directivePreview ?? "";
            try {
              navigator.clipboard?.writeText(note);
              showNotice({ tone: "success", text: "Copied Director note." }, 2500);
            } catch {
              showNotice({ tone: "warning", text: "Clipboard unavailable in this environment." }, 3000);
            }
          });
          actions.append(copyBtn);
          card.append(actions);
        }
        list.append(card);
      }
      body.append(list);
    });
  }
  function renderWorldView() {
    const view = el("div", "lw-panel-view");
    view.dataset.lwView = "world";
    view.setAttribute("role", "tabpanel");
    view.setAttribute("aria-labelledby", "lw-tab-world");
    const chatId = currentChatId();
    if (!chatId) {
      const empty = el("section", "lw-world-card");
      empty.append(el("h2", "lw-section-title", "No active chat"), el("p", "lw-hint", "World State is tracked per chat and synced across swipes, deletions, and chat forks. Open a chat to view or edit its scene ledger."));
      view.append(empty);
      return view;
    }
    const ws = state?.worldState ?? defaultWorldState();
    const lockBtn = (fieldKey, label) => {
      const locked = Boolean(ws.lockedFields?.[fieldKey]);
      const btn = el("button", "lw-lock-btn", locked ? "Locked" : "Lock");
      btn.type = "button";
      btn.dataset.locked = String(locked);
      btn.dataset.lwLock = fieldKey;
      btn.setAttribute("aria-pressed", String(locked));
      btn.setAttribute("aria-label", `${locked ? "Unlock" : "Lock"} ${label}`);
      btn.title = locked ? "Manual lock active: automatic updates will not overwrite this field." : "Lock this field against automatic updates.";
      btn.addEventListener("click", () => sendWorldEdit(chatId, { toggleLock: { field: fieldKey, locked: !locked } }));
      return btn;
    };
    const overview = el("section", "lw-world-card");
    const locHead = el("div", "lw-world-head");
    locHead.append(el("h2", "lw-section-title", "Location"), lockBtn("location", "location"));
    const locInput = textInput(ws.location ?? "", "Where is the scene taking place?", "Scene location", () => {});
    locInput.dataset.lwWorldLocation = "";
    locInput.addEventListener("change", () => sendWorldEdit(chatId, { location: locInput.value.trim() || null }));
    overview.append(locHead, locInput);
    const meters = el("div", "lw-world-meters");
    const meterBox = (title, fieldKey, value) => {
      const box = el("div", "lw-meter-box");
      const h = el("div", "lw-world-head");
      h.append(el("span", "lw-control-title", title), lockBtn(fieldKey, title.toLowerCase()));
      const step = el("div", "lw-stepper");
      const dec = button("−", () => sendWorldEdit(chatId, { [fieldKey]: Math.max(0, value - 1) }));
      dec.setAttribute("aria-label", `Decrease ${title.toLowerCase()}`);
      dec.disabled = value <= 0;
      const val = el("span", "lw-stepper-val", `${value}/5`);
      val.dataset[`lwWorld${title}`] = String(value);
      const inc = button("+", () => sendWorldEdit(chatId, { [fieldKey]: Math.min(5, value + 1) }));
      inc.setAttribute("aria-label", `Increase ${title.toLowerCase()}`);
      inc.disabled = value >= 5;
      step.append(dec, val, inc);
      box.append(h, step);
      return box;
    };
    meters.append(meterBox("Tension", "tension", ws.tension), meterBox("Danger", "danger", ws.danger));
    overview.append(meters);
    const clockHead = el("div", "lw-world-head");
    clockHead.append(el("span", "lw-control-title", `In-world clock · +${formatClockMinutes(ws.clockMinutes)}`), lockBtn("clockMinutes", "clock"));
    const clockBtns = el("div", "lw-preset-pills");
    clockBtns.append(button("+15m", () => sendWorldEdit(chatId, { clockAdvanceMinutes: 15 })), button("+1h", () => sendWorldEdit(chatId, { clockAdvanceMinutes: 60 })), button("+1d", () => sendWorldEdit(chatId, { clockAdvanceMinutes: 1440 })), button("Zero clock", () => sendWorldEdit(chatId, { clockMinutes: 0 })));
    overview.append(clockHead, clockBtns);
    view.append(overview);
    const space = ws.space ?? defaultPhysicalSpace();
    const spaceCard = el("section", "lw-world-card");
    spaceCard.dataset.lwSpaceSection = "";
    const spaceHead = el("div", "lw-world-head");
    const spaceTitleRow = el("div", "lw-scene-strip-badges");
    spaceTitleRow.append(el("h2", "lw-section-title", `Physical space & blocking (${space.actors.length})`));
    if (!draft.spatialTrackingEnabled) {
      const offBtn = button("Tracking off · Settings", () => activateView("director"));
      offBtn.className = "lw-lock-btn";
      offBtn.title = "Enable physical space tracking in the Director tab.";
      spaceTitleRow.append(offBtn);
    }
    spaceHead.append(spaceTitleRow, lockBtn("space", "physical space layout"));
    spaceCard.append(spaceHead);
    const layoutInput = el("textarea", "lw-textarea");
    layoutInput.value = space.layoutNotes;
    layoutInput.placeholder = "Room layout, distances, exits, barriers (e.g. Oak desk faces doorway across a 12ft rug; window jammed)…";
    layoutInput.setAttribute("aria-label", "Physical layout notes");
    layoutInput.dataset.lwSpaceLayout = "";
    layoutInput.style.minHeight = "56px";
    layoutInput.addEventListener("change", () => sendWorldEdit(chatId, { setLayoutNotes: layoutInput.value.trim() || null }));
    spaceCard.append(field("Layout & barriers", layoutInput));
    const orderedZones = [...space.zones];
    const seenZones = new Set(orderedZones.map((z) => z.toLowerCase()));
    for (const actor of space.actors) {
      if (actor.zone && !seenZones.has(actor.zone.toLowerCase())) {
        orderedZones.push(actor.zone);
        seenZones.add(actor.zone.toLowerCase());
      }
    }
    for (const obj of space.objects) {
      if (obj.zone && !seenZones.has(obj.zone.toLowerCase())) {
        orderedZones.push(obj.zone);
        seenZones.add(obj.zone.toLowerCase());
      }
    }
    const unassignedActors = space.actors.filter((actor) => !actor.zone);
    const unassignedObjects = space.objects.filter((obj) => !obj.zone);
    const renderActorCard = (actor) => {
      const card = el("div", "lw-actor-card");
      card.dataset.lwActor = actor.id;
      const head = el("div", "lw-actor-head");
      const idRow = el("div", "lw-actor-id");
      const initials = actor.name.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase() || "?";
      idRow.append(el("span", "lw-avatar", initials), el("span", "lw-actor-name", actor.name));
      const controls = el("div", "lw-item-actions");
      const aLock = el("button", "lw-lock-btn", actor.locked ? "Locked" : "Lock");
      aLock.type = "button";
      aLock.dataset.locked = String(Boolean(actor.locked));
      aLock.dataset.lwActorLock = actor.id;
      aLock.setAttribute("aria-pressed", String(Boolean(actor.locked)));
      aLock.setAttribute("aria-label", `${actor.locked ? "Unlock" : "Lock"} ${actor.name} position`);
      aLock.addEventListener("click", () => sendWorldEdit(chatId, { toggleActorLock: { id: actor.id, locked: !actor.locked } }));
      const editBtn = button(editingActorId === actor.id ? "Close" : "Edit", () => {
        editingActorId = editingActorId === actor.id ? null : actor.id;
        render();
      });
      editBtn.setAttribute("aria-label", `Edit ${actor.name} posture`);
      const remBtn = button("×", () => sendWorldEdit(chatId, { removeActor: actor.id }));
      remBtn.setAttribute("aria-label", `Remove ${actor.name} position`);
      controls.append(aLock, editBtn, remBtn);
      head.append(idRow, controls);
      card.append(head);
      const meta = el("div", "lw-actor-meta");
      if (actor.posture) {
        const line = el("div");
        line.append(el("strong", undefined, "Posture: "), document.createTextNode(actor.posture));
        meta.append(line);
      }
      if (actor.orientation) {
        const line = el("div");
        line.append(el("strong", undefined, "Facing: "), document.createTextNode(actor.orientation));
        meta.append(line);
      }
      if (actor.holding) {
        const line = el("div");
        line.append(el("strong", undefined, "Holding: "), document.createTextNode(actor.holding));
        meta.append(line);
      }
      if (!meta.childElementCount)
        meta.append(el("div", undefined, "No posture details yet."));
      card.append(meta);
      if (orderedZones.length > 0 && editingActorId !== actor.id) {
        const bar = el("div", "lw-actor-bar");
        const moveSel = el("select", "lw-select");
        moveSel.setAttribute("aria-label", `Move ${actor.name} to zone`);
        moveSel.dataset.lwActorMove = actor.id;
        const noneOpt = el("option", undefined, "Unassigned");
        noneOpt.value = "";
        noneOpt.selected = !actor.zone;
        moveSel.append(noneOpt);
        for (const z of orderedZones) {
          const opt = el("option", undefined, z);
          opt.value = z;
          opt.selected = actor.zone.toLowerCase() === z.toLowerCase();
          moveSel.append(opt);
        }
        moveSel.addEventListener("change", () => sendWorldEdit(chatId, {
          upsertActor: { id: actor.id, name: actor.name, zone: moveSel.value }
        }));
        bar.append(moveSel);
        card.append(bar);
      }
      if (editingActorId === actor.id) {
        const editBox = el("div", "lw-actor-edit");
        const zoneIn = textInput(actor.zone, "Zone (e.g. Oak desk)", `${actor.name} zone`, () => {});
        const postureIn = textInput(actor.posture, "Posture (e.g. sitting, leaning forward)", `${actor.name} posture`, () => {});
        const orientIn = textInput(actor.orientation, "Facing / proximity (e.g. facing door, arm's reach)", `${actor.name} orientation`, () => {});
        const holdIn = textInput(actor.holding, "Holding / contact (e.g. brass lantern)", `${actor.name} holding`, () => {});
        const saveRow = el("div", "lw-actor-bar");
        saveRow.append(button("Save", () => {
          editingActorId = null;
          sendWorldEdit(chatId, {
            upsertActor: {
              id: actor.id,
              name: actor.name,
              zone: zoneIn.value.trim(),
              posture: postureIn.value.trim(),
              orientation: orientIn.value.trim(),
              holding: holdIn.value.trim()
            }
          });
        }, true), button("Cancel", () => {
          editingActorId = null;
          render();
        }));
        editBox.append(zoneIn, postureIn, orientIn, holdIn, saveRow);
        card.append(editBox);
      }
      return card;
    };
    if (orderedZones.length || unassignedActors.length || unassignedObjects.length) {
      const mapGrid = el("div", "lw-space-map");
      mapGrid.dataset.lwSpaceMap = "";
      for (const zone of orderedZones) {
        const key = zone.toLowerCase();
        const tile = el("div", "lw-zone-tile");
        tile.dataset.lwZoneTile = zone;
        const zActors = space.actors.filter((a) => a.zone.toLowerCase() === key);
        const zObjects = space.objects.filter((o) => o.zone.toLowerCase() === key);
        const zHead = el("div", "lw-zone-head");
        zHead.append(el("span", "lw-zone-title", `${zone} (${zActors.length})`));
        const delZone = button("×", () => sendWorldEdit(chatId, { removeZone: zone }));
        delZone.setAttribute("aria-label", `Remove zone ${zone}`);
        zHead.append(delZone);
        tile.append(zHead);
        if (zActors.length) {
          for (const actor of zActors)
            tile.append(renderActorCard(actor));
        } else {
          tile.append(el("p", "lw-hint", "Empty zone"));
        }
        if (zObjects.length) {
          const props = el("div", "lw-prop-list");
          for (const obj of zObjects) {
            const chip = el("span", "lw-chip");
            chip.append(el("span", undefined, obj.state ? `${obj.name} · ${obj.state}` : obj.name));
            const rem = el("button", undefined, "×");
            rem.type = "button";
            rem.setAttribute("aria-label", `Remove prop ${obj.name}`);
            rem.addEventListener("click", () => sendWorldEdit(chatId, { removeObject: obj.id }));
            chip.append(rem);
            props.append(chip);
          }
          tile.append(props);
        }
        mapGrid.append(tile);
      }
      if (unassignedActors.length || unassignedObjects.length) {
        const tile = el("div", "lw-zone-tile");
        tile.dataset.unassigned = "true";
        tile.dataset.lwZoneTile = "__unassigned__";
        tile.append(el("span", "lw-zone-title", `Unassigned (${unassignedActors.length})`));
        for (const actor of unassignedActors)
          tile.append(renderActorCard(actor));
        if (unassignedObjects.length) {
          const props = el("div", "lw-prop-list");
          for (const obj of unassignedObjects) {
            const chip = el("span", "lw-chip");
            chip.append(el("span", undefined, obj.state ? `${obj.name} · ${obj.state}` : obj.name));
            const rem = el("button", undefined, "×");
            rem.type = "button";
            rem.setAttribute("aria-label", `Remove prop ${obj.name}`);
            rem.addEventListener("click", () => sendWorldEdit(chatId, { removeObject: obj.id }));
            chip.append(rem);
            props.append(chip);
          }
          tile.append(props);
        }
        mapGrid.append(tile);
      }
      spaceCard.append(mapGrid);
    } else {
      spaceCard.append(el("p", "lw-hint", "No zones or character positions tracked yet. Add zones below or generate a reply to populate the map automatically."));
    }
    const zoneAdd = el("div", "lw-inline-add");
    const zoneInput = textInput("", "Add zone (e.g. Bay window, Bar counter)…", "Add spatial zone", () => {});
    zoneInput.dataset.lwAddZoneInput = "";
    const submitZone = () => {
      const val = zoneInput.value.trim();
      if (!val)
        return;
      zoneInput.value = "";
      sendWorldEdit(chatId, { addZone: val });
    };
    zoneInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitZone();
      }
    });
    zoneAdd.append(zoneInput, button("Add zone", submitZone));
    spaceCard.append(zoneAdd);
    const addBtns = el("div", "lw-preset-pills");
    addBtns.append(button(addActorOpen ? "Hide character form" : "+ Character position", () => {
      addActorOpen = !addActorOpen;
      render();
    }), button(addPropOpen ? "Hide prop form" : "+ Prop / item", () => {
      addPropOpen = !addPropOpen;
      render();
    }));
    spaceCard.append(addBtns);
    if (addActorOpen) {
      const form = el("div", "lw-space-subform");
      const nameIn = textInput("", "Character name (including player)…", "New actor name", () => {});
      const zoneIn = textInput("", "Zone (e.g. Oak desk)", "New actor zone", () => {});
      const postureIn = textInput("", "Posture (e.g. seated, arms crossed)", "New actor posture", () => {});
      const orientIn = textInput("", "Facing / proximity (e.g. facing door)", "New actor orientation", () => {});
      const holdIn = textInput("", "Holding / contact (optional)", "New actor holding", () => {});
      const addActorBtn = button("Add character position", () => {
        const name = nameIn.value.trim();
        if (!name)
          return;
        addActorOpen = false;
        sendWorldEdit(chatId, {
          upsertActor: {
            name,
            zone: zoneIn.value.trim(),
            posture: postureIn.value.trim(),
            orientation: orientIn.value.trim(),
            holding: holdIn.value.trim()
          }
        });
      }, true);
      form.append(nameIn, zoneIn, postureIn, orientIn, holdIn, addActorBtn);
      spaceCard.append(form);
    }
    if (addPropOpen) {
      const form = el("div", "lw-space-subform");
      const nameIn = textInput("", "Prop name (e.g. Brass lantern)", "New prop name", () => {});
      const zoneIn = textInput("", "Zone (e.g. Oak desk)", "New prop zone", () => {});
      const stateIn = textInput("", "State (e.g. lit, locked, shattered)", "New prop state", () => {});
      const addPropBtn = button("Add prop", () => {
        const name = nameIn.value.trim();
        if (!name)
          return;
        addPropOpen = false;
        sendWorldEdit(chatId, {
          upsertObject: { name, zone: zoneIn.value.trim(), state: stateIn.value.trim() }
        });
      }, true);
      form.append(nameIn, zoneIn, stateIn, addPropBtn);
      spaceCard.append(form);
    }
    view.append(spaceCard);
    const chatCard = el("section", "lw-chat-card");
    chatCard.setAttribute("aria-label", "Active chat controls");
    const steerHead = el("div", "lw-chat-card-head");
    steerHead.append(el("h2", "lw-section-title", "Steer this chat"));
    const forceBtn = button(chatNotesDraft.forceNextTurn ? "Forcing next reply ✓" : "Direct next reply", () => {
      const nextForce = !chatNotesDraft.forceNextTurn;
      chatNotesDraft = { ...chatNotesDraft, forceNextTurn: nextForce };
      send({ type: "force_next_turn", chatId, enabled: nextForce });
      render();
    }, chatNotesDraft.forceNextTurn);
    forceBtn.className = "lw-button lw-force-btn";
    forceBtn.dataset.lwForceNext = "";
    forceBtn.dataset.active = String(chatNotesDraft.forceNextTurn);
    forceBtn.title = "Guarantee the Director runs on the very next reply, bypassing cadence and Jev smart skipping.";
    steerHead.append(forceBtn);
    chatCard.append(steerHead);
    const oneShotInput = el("textarea", "lw-textarea");
    oneShotInput.value = chatNotesDraft.oneShotNote;
    oneShotInput.placeholder = "Private steer for the very next reply only (clears automatically after it lands)…";
    oneShotInput.setAttribute("aria-label", "One-shot next-turn guidance");
    oneShotInput.dataset.lwOneShotNote = "";
    oneShotInput.style.minHeight = "56px";
    oneShotInput.addEventListener("input", () => scheduleChatNotesSave(chatId, { oneShotNote: oneShotInput.value }));
    chatCard.append(field(chatNotesDraft.oneShotNote.trim() ? "One-shot note · queued for next reply" : "One-shot note (next reply only)", oneShotInput));
    const chatNotesInput = el("textarea", "lw-textarea");
    chatNotesInput.value = chatNotesDraft.chatNotes;
    chatNotesInput.placeholder = "Standing notes for this story only (isolated per chat)…";
    chatNotesInput.setAttribute("aria-label", "Chat Director notes");
    chatNotesInput.dataset.lwChatNotes = "";
    chatNotesInput.style.minHeight = "62px";
    chatNotesInput.addEventListener("input", () => scheduleChatNotesSave(chatId, { chatNotes: chatNotesInput.value }));
    chatCard.append(field("Chat notes (this story)", chatNotesInput));
    view.append(chatCard);
    const isLedgerExpanded = (key, populated) => worldSectionOpen.get(key) ?? populated;
    view.append(collapsible({
      title: "Present cast",
      badge: `${ws.characters.length}`,
      badgeTone: ws.characters.length ? "primary" : "neutral",
      expanded: isLedgerExpanded("cast", ws.characters.length > 0),
      onToggle: (open) => {
        worldSectionOpen.set("cast", open);
      },
      className: "lw-card-details"
    }, (castCard) => {
      const castHead = el("div", "lw-world-head");
      castHead.append(el("span", "lw-hint", "Characters currently in the scene."), lockBtn("characters", "present cast"));
      castCard.append(castHead);
      if (ws.characters.length) {
        const chips = el("div", "lw-chip-list");
        for (const name of ws.characters) {
          const chip = el("span", "lw-chip");
          chip.append(el("span", undefined, name));
          const rem = el("button", undefined, "×");
          rem.type = "button";
          rem.setAttribute("aria-label", `Remove ${name}`);
          rem.addEventListener("click", () => sendWorldEdit(chatId, { removeCharacter: name }));
          chip.append(rem);
          chips.append(chip);
        }
        castCard.append(chips);
      } else {
        castCard.append(el("p", "lw-hint", "No present NPCs tracked yet."));
      }
      const castAdd = el("div", "lw-inline-add");
      const castInput = textInput("", "Add character name…", "Add character to scene", () => {});
      const submitCast = () => {
        const val = castInput.value.trim();
        if (!val)
          return;
        castInput.value = "";
        sendWorldEdit(chatId, { addCharacter: val });
      };
      castInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitCast();
        }
      });
      castAdd.append(castInput, button("Add", submitCast));
      castCard.append(castAdd);
    }));
    const openThreadCount = ws.threads.filter((t) => t.status === "open").length;
    view.append(collapsible({
      title: "Story threads",
      badge: openThreadCount ? `${openThreadCount} open` : `${ws.threads.length}`,
      badgeTone: openThreadCount ? "primary" : "neutral",
      expanded: isLedgerExpanded("threads", ws.threads.length > 0),
      onToggle: (open) => {
        worldSectionOpen.set("threads", open);
      },
      className: "lw-card-details"
    }, (threadsCard) => {
      if (ws.threads.length) {
        const list = el("div", "lw-item-list");
        for (const thread of ws.threads) {
          const row = el("div", "lw-item-row");
          row.dataset.muted = String(thread.status === "resolved" || thread.status === "abandoned");
          row.append(el("span", "lw-item-label", thread.label));
          const actions = el("div", "lw-item-actions");
          const statusSel = el("select", "lw-select");
          statusSel.setAttribute("aria-label", `Status for ${thread.label}`);
          for (const st of ["open", "dormant", "resolved", "abandoned"]) {
            const opt = el("option", undefined, st);
            opt.value = st;
            opt.selected = thread.status === st;
            statusSel.append(opt);
          }
          statusSel.addEventListener("change", () => sendWorldEdit(chatId, {
            setThreadStatus: { id: thread.id, status: statusSel.value }
          }));
          const del = button("×", () => sendWorldEdit(chatId, { removeThread: thread.id }));
          del.setAttribute("aria-label", `Remove thread ${thread.label}`);
          actions.append(statusSel, del);
          row.append(actions);
          list.append(row);
        }
        threadsCard.append(list);
      } else {
        threadsCard.append(el("p", "lw-hint", "No story threads tracked yet."));
      }
      const threadAdd = el("div", "lw-inline-add");
      const threadInput = textInput("", "Add story thread…", "Add story thread", () => {});
      const submitThread = () => {
        const val = threadInput.value.trim();
        if (!val)
          return;
        threadInput.value = "";
        sendWorldEdit(chatId, { addThread: val });
      };
      threadInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitThread();
        }
      });
      threadAdd.append(threadInput, button("Add", submitThread));
      threadsCard.append(threadAdd);
    }));
    const activeHookCount = ws.hooks.filter((h) => !h.stale).length;
    view.append(collapsible({
      title: "Open hooks",
      badge: `${activeHookCount || ws.hooks.length}`,
      badgeTone: activeHookCount ? "warning" : "neutral",
      expanded: isLedgerExpanded("hooks", ws.hooks.length > 0),
      onToggle: (open) => {
        worldSectionOpen.set("hooks", open);
      },
      className: "lw-card-details"
    }, (hooksCard) => {
      if (ws.hooks.length) {
        const list = el("div", "lw-item-list");
        for (const hook of ws.hooks) {
          const row = el("div", "lw-item-row");
          row.dataset.muted = String(hook.stale);
          row.append(el("span", "lw-item-label", hook.label));
          const actions = el("div", "lw-item-actions");
          actions.append(button(hook.stale ? "Reopen" : "Mark stale", () => sendWorldEdit(chatId, { toggleHookStale: hook.id })), button("×", () => sendWorldEdit(chatId, { removeHook: hook.id })));
          row.append(actions);
          list.append(row);
        }
        hooksCard.append(list);
      } else {
        hooksCard.append(el("p", "lw-hint", "No open hooks tracked yet."));
      }
      const hookAdd = el("div", "lw-inline-add");
      const hookInput = textInput("", "Add open hook…", "Add open hook", () => {});
      const submitHook = () => {
        const val = hookInput.value.trim();
        if (!val)
          return;
        hookInput.value = "";
        sendWorldEdit(chatId, { addHook: val });
      };
      hookInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitHook();
        }
      });
      hookAdd.append(hookInput, button("Add", submitHook));
      hooksCard.append(hookAdd);
    }));
    const activePressureCount = ws.offscreenPressures.filter((p) => p.status === "active").length;
    view.append(collapsible({
      title: "Offscreen pressures",
      badge: `${activePressureCount || ws.offscreenPressures.length}`,
      badgeTone: activePressureCount ? "warning" : "neutral",
      expanded: isLedgerExpanded("pressures", ws.offscreenPressures.length > 0),
      onToggle: (open) => {
        worldSectionOpen.set("pressures", open);
      },
      className: "lw-card-details"
    }, (pressuresCard) => {
      if (ws.offscreenPressures.length) {
        const list = el("div", "lw-item-list");
        for (const pressure of ws.offscreenPressures) {
          const row = el("div", "lw-item-row");
          row.dataset.muted = String(pressure.status === "resolved");
          row.append(el("span", "lw-item-label", pressure.label));
          const actions = el("div", "lw-item-actions");
          const nextStatus = pressure.status === "active" ? "resolved" : "active";
          actions.append(button(pressure.status === "active" ? "Resolve" : "Reactivate", () => sendWorldEdit(chatId, {
            setPressureStatus: { id: pressure.id, status: nextStatus }
          })), button("×", () => sendWorldEdit(chatId, { removePressure: pressure.id })));
          row.append(actions);
          list.append(row);
        }
        pressuresCard.append(list);
      } else {
        pressuresCard.append(el("p", "lw-hint", "No offscreen pressures or ticking clocks tracked yet."));
      }
      const pressureAdd = el("div", "lw-inline-add");
      const pressureInput = textInput("", "Add offscreen pressure or faction move…", "Add offscreen pressure", () => {});
      const submitPressure = () => {
        const val = pressureInput.value.trim();
        if (!val)
          return;
        pressureInput.value = "";
        sendWorldEdit(chatId, { addPressure: val });
      };
      pressureInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitPressure();
        }
      });
      pressureAdd.append(pressureInput, button("Add", submitPressure));
      pressuresCard.append(pressureAdd);
    }));
    view.append(collapsible({
      title: "Relationships",
      badge: `${ws.relationships.length}`,
      badgeTone: ws.relationships.length ? "primary" : "neutral",
      expanded: isLedgerExpanded("relationships", ws.relationships.length > 0),
      onToggle: (open) => {
        worldSectionOpen.set("relationships", open);
      },
      className: "lw-card-details"
    }, (relCard) => {
      if (ws.relationships.length) {
        const list = el("div", "lw-item-list");
        for (const rel of ws.relationships) {
          const row = el("div", "lw-item-row");
          const sign = rel.stance > 0 ? `+${rel.stance}` : String(rel.stance);
          const tone = rel.stance > 0 ? "success" : rel.stance < 0 ? "error" : "neutral";
          const labelWrap = el("div", "lw-scene-strip-badges");
          labelWrap.append(el("span", "lw-item-label", rel.character), pill(sign, tone));
          const actions = el("div", "lw-item-actions");
          actions.append(button("−", () => sendWorldEdit(chatId, { setRelationship: { character: rel.character, stance: rel.stance, delta: -1 } })), button("+", () => sendWorldEdit(chatId, { setRelationship: { character: rel.character, stance: rel.stance, delta: 1 } })), button("×", () => sendWorldEdit(chatId, { removeRelationship: rel.character })));
          row.append(labelWrap, actions);
          list.append(row);
        }
        relCard.append(list);
      } else {
        relCard.append(el("p", "lw-hint", "No character relationship shifts recorded yet."));
      }
      const relAdd = el("div", "lw-inline-add");
      const relInput = textInput("", "Add character name…", "Add relationship character", () => {});
      const submitRel = () => {
        const val = relInput.value.trim();
        if (!val)
          return;
        relInput.value = "";
        sendWorldEdit(chatId, { setRelationship: { character: val, stance: 0 } });
      };
      relInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitRel();
        }
      });
      relAdd.append(relInput, button("Add", submitRel));
      relCard.append(relAdd);
    }));
    const timelineCard = el("section", "lw-world-card");
    const checkpoints = state?.worldCheckpointCount ?? 0;
    timelineCard.append(el("p", "lw-hint", `${checkpoints} timeline checkpoint${checkpoints === 1 ? "" : "s"} saved. World State automatically syncs across swipes, message deletions, and chat forks.`));
    const resetBtn = button(pendingWorldReset ? "Confirm reset scene state" : "Reset scene state", async () => {
      if (typeof ctx.ui?.showConfirm === "function") {
        const res = await ctx.ui.showConfirm({
          title: "Reset Scene State",
          message: "Clear LumiWorld’s saved scene state and timeline checkpoints for this chat?",
          variant: "danger",
          confirmLabel: "Reset"
        });
        if (!res?.confirmed)
          return;
        pendingWorldReset = false;
        send({ type: "reset_world_state", chatId });
        return;
      }
      if (!pendingWorldReset) {
        pendingWorldReset = true;
        render();
        return;
      }
      pendingWorldReset = false;
      send({ type: "reset_world_state", chatId });
    });
    resetBtn.dataset.lwResetWorld = "";
    timelineCard.append(resetBtn);
    view.append(timelineCard);
    return view;
  }
  function renderJevView() {
    const view = el("div", "lw-panel-view");
    view.dataset.lwView = "jev";
    view.setAttribute("role", "tabpanel");
    view.setAttribute("aria-labelledby", "lw-tab-jev");
    if (!draft.jev.enabled) {
      const panel = el("div", "lw-panel");
      panel.dataset.active = "false";
      const card = el("div", "lw-control-card");
      card.append(el("div", "lw-panel-soon", "Jev is off. LumiWorld runs as the Director-only baseline: one Director call per selected reply type, with no extra Decision calls."));
      panel.append(card);
      view.append(panel);
      view.append(diagnosticsSection());
      view.append(gatesSection());
      return view;
    }
    view.append(diagnosticsSection());
    view.append(jevPresetsCard());
    view.append(jevConnectionSection());
    view.append(gatesSection());
    view.append(jevAdvancedSection());
    return view;
  }
  cleanups.push(ctx.onBackendMessage((payload) => {
    const message = payload;
    if (message.type === "state") {
      state = message.state;
      livePhase = message.state.livePhase ?? null;
      if (!chatNotesSaveTimer)
        chatNotesDraft = message.state.chatNotes ? { ...message.state.chatNotes } : { ...DEFAULT_CHAT_NOTES };
      if (!queue.isDirty && !saveTimer)
        draft = normalizeFrontendSettings(message.state.settings);
      requestDecisionModels();
      updateLivePhaseUI();
      if (drawer.root.contains(document.activeElement) && document.activeElement?.matches("input,textarea,select,[role=combobox]")) {
        updateWarnings();
        updateDirectorStatus();
        updateHeaderStatus();
        updateSaveStatus();
        updateTestButton();
        updateDecisionModels();
      } else
        render();
      return;
    }
    if (message.type === "world_state_updated") {
      const liveChatId = activeChat(ctx).chatId;
      if (state && (!liveChatId || liveChatId === message.chatId)) {
        state = {
          ...state,
          activeChatId: message.chatId,
          worldState: message.worldState,
          worldCheckpointCount: message.checkpointCount
        };
        if (!drawer.root.contains(document.activeElement) || !document.activeElement?.matches("input,textarea,select,[role=combobox]")) {
          render();
        } else {
          updateHeaderStatus();
        }
      }
      return;
    }
    if (message.type === "chat_notes_updated") {
      const liveChatId = activeChat(ctx).chatId;
      if (state && (!liveChatId || liveChatId === message.chatId)) {
        state = { ...state, activeChatId: message.chatId, chatNotes: message.chatNotes };
        if (!chatNotesSaveTimer) {
          chatNotesDraft = { ...message.chatNotes };
          if (!drawer.root.contains(document.activeElement) || !document.activeElement?.matches("input,textarea,select,[role=combobox]")) {
            render();
          }
        }
      }
      return;
    }
    if (message.type === "turn_phase") {
      livePhase = message.phase;
      if (state)
        state = { ...state, livePhase: message.phase };
      updateLivePhaseUI();
      return;
    }
    if (message.type === "run_logged") {
      if (state) {
        state = { ...state, runs: [message.run, ...state.runs.filter((run) => run.id !== message.run.id)].sort((left, right) => right.timestamp - left.timestamp).slice(0, state.settings.runLogLimit) };
        if (!drawer.root.contains(document.activeElement) || !document.activeElement?.matches("input,textarea,select,[role=combobox]"))
          render();
      }
      return;
    }
    if (message.type === "settings_saved") {
      const more = queue.acknowledge(message.revision);
      if (more)
        scheduleSave(0);
      else {
        saveState = "saved";
        if (state)
          state = { ...state, settings: message.settings };
        if (notice?.text.startsWith("Settings were not saved:"))
          showNotice(null);
      }
      updateSaveStatus();
      return;
    }
    if (message.type === "settings_save_error") {
      queue.fail(message.revision);
      saveState = "error";
      showNotice({ tone: "error", text: `Settings were not saved: ${message.message}` }, 0);
      updateSaveStatus();
      return;
    }
    if (message.type === "test_result") {
      testPending = false;
      updateTestButton();
      showNotice(message.ok ? { tone: "success", text: `Test succeeded on ${message.connectionName} / ${message.model}: ${message.directive}` } : { tone: "error", text: message.error }, 15000);
      return;
    }
    if (message.type === "decision_models") {
      if (message.connectionId !== draft.jev.connectionId || message.requestId !== pendingDecisionCatalogRequestId || pendingDecisionCatalogRequestId === null || !state?.decisionsAvailable || !state.permissions.decisions)
        return;
      pendingDecisionCatalogRequestId = null;
      decisionModels = message.models;
      decisionModelError = message.error;
      decisionModelsPending = false;
      updateDecisionModels();
      return;
    }
    if (message.type === "jev_test_result") {
      jevTestPending = false;
      updateJevTestButton();
      showNotice(message.ok ? {
        tone: "success",
        text: `Jev answered on ${message.provider} / ${message.model} in ${message.latencyMs}ms (signal: ${message.answer}${message.confidence !== null ? `, confidence ${message.confidence.toFixed(2)}` : ""}).`
      } : { tone: "error", text: message.error }, 15000);
      return;
    }
    if (message.type === "error") {
      testPending = false;
      updateTestButton();
      showNotice({ tone: "error", text: message.message }, 15000);
    }
  }));
  cleanups.push(ctx.events.on("CHAT_CHANGED", (payload) => {
    const id = payload?.chat?.id ?? payload?.chatId;
    const chatId = typeof id === "string" && id.trim() ? id.trim() : activeChat(ctx).chatId;
    send({ type: "refresh_state", chatId });
  }));
  cleanups.push(ctx.events.on("CHAT_SWITCHED", (payload) => {
    pendingWorldReset = false;
    editingActorId = null;
    worldSectionOpen.clear();
    if (chatNotesSaveTimer) {
      clearTimeout(chatNotesSaveTimer);
      chatNotesSaveTimer = null;
    }
    const rawId = payload?.chatId;
    const chatId = rawId === null ? null : typeof rawId === "string" && rawId.trim() ? rawId.trim() : activeChat(ctx).chatId;
    send({ type: "refresh_state", chatId });
  }));
  cleanups.push(ctx.events.on("USER_LOGGED_OUT", () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (chatNotesSaveTimer) {
      clearTimeout(chatNotesSaveTimer);
      chatNotesSaveTimer = null;
    }
    if (noticeTimer) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    queue.reset();
    saveState = "saved";
    notice = null;
    state = null;
    draft = normalizeFrontendSettings(DEFAULT_SETTINGS);
    chatNotesDraft = { ...DEFAULT_CHAT_NOTES };
    testPending = false;
    jevTestPending = false;
    decisionModels = [];
    decisionModelError = null;
    decisionModelsPending = false;
    decisionCatalogSignature = null;
    pendingDecisionCatalogRequestId = null;
    llmOrgSnapshot = null;
    decisionOrgSnapshot = null;
    pendingWorldReset = false;
    editingActorId = null;
    worldSectionOpen.clear();
    livePhase = null;
    if (livePhasePillEl) {
      try {
        livePhasePillEl.remove();
      } catch {}
      livePhasePillEl = null;
    }
    drawer.setBadge(null);
    render();
  }));
  const connectionOrg = ctx.connections?.organization;
  if ((ctx.host?.capabilities?.["connection-organization-v1"] ?? 0) >= 1 && typeof connectionOrg?.watch === "function") {
    const applyOrgSnapshot = (kind, snapshot) => {
      if (kind === "llm") {
        if (llmOrgSnapshot?.revision === snapshot.revision)
          return;
        llmOrgSnapshot = snapshot;
      } else {
        if (decisionOrgSnapshot?.revision === snapshot.revision)
          return;
        decisionOrgSnapshot = snapshot;
      }
      if (state && (!drawer.root.contains(document.activeElement) || !document.activeElement?.matches("input,textarea,select,[role=combobox]"))) {
        render();
      }
    };
    try {
      cleanups.push(connectionOrg.watch({ kind: "llm" }, (snapshot) => applyOrgSnapshot("llm", snapshot), () => {}));
      cleanups.push(connectionOrg.watch({ kind: "decision" }, (snapshot) => applyOrgSnapshot("decision", snapshot), () => {}));
    } catch {}
  }
  send({ type: "ready" });
  render();
  return () => {
    if (saveTimer)
      clearTimeout(saveTimer);
    if (chatNotesSaveTimer)
      clearTimeout(chatNotesSaveTimer);
    if (noticeTimer)
      clearTimeout(noticeTimer);
    if (livePhasePillEl) {
      try {
        livePhasePillEl.remove();
      } catch {}
      livePhasePillEl = null;
    }
    destroyHandles();
    for (const cleanup of cleanups.reverse())
      try {
        cleanup();
      } catch {}
  };
}
export {
  SettingsSaveQueue,
  buildOrganizedConnectionOptions,
  normalizeFrontendSettings,
  setup
};
