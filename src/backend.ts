declare const spindle: import("lumiverse-spindle-types").SpindleAPI;

import type { CharacterDTO, ConnectionProfileDTO, InterceptorResultDTO, LlmMessageDTO, PersonaDTO, DecisionConnectionProfileDTO, SpindleDecisionsAPI } from "lumiverse-spindle-types";
import {
  BREAKDOWN_NAME, CONTROLLER_CONTEXT_LABEL_KEY, DEFAULT_CHAT_NOTES, KeyedOperationLock, DEFAULT_SETTINGS, appendRunLog,
  buildBackgroundSpatialSyncMessages, buildControllerMessages, buildInjectedDirective, chatNotesPath, describeEmptyControllerResponse,
  currentUserContextMessages, formatPromptForController, insertInjectedDirective, latestPlayerChatMessage,
  makeDirectivePreview, makeControllerContextMessage, makeJevDiagnostics, normalizeChatNotes, normalizeRunLog,
  normalizeSettings, parseControllerOutputFromResponse, parseSpatialPatchFromResponse,
  resolveControllerTarget, resolveIdentityMacros, resolveWorldInfoContextMessages,
  selectChatHistoryMessagesForController, selectControllerMessagesForController, shouldInterceptGeneration,
  type ChatNotesState, type DirectorStatePatch, type IdentityMacroValues, type JevGateRecord, type JevPhaseTrace,
  type JevPresetId, type JevSettings, type JevTurnDiagnostics, type LiveTurnPhase, type LiveTurnStage,
  type LumiWorldSettings, type ConnectionLike,
  type ConnectionOption, type ControllerTarget, type LlmMessageLike,
  type RunLogEntry, type TurnTrace, type WorldInfoContextDiagnostics,
} from "./shared";
import {
  GATE_BY_ID, applyJevPreset, assessVerification, countEnabledGates, countJevFlags, contextFilterDecision,
  directorGuidanceFromGates, planGates, questionsFromPlan, resolveGateAnswers, resolveGatePolicy,
  shouldRunDirector, wantsContextCompaction, wantsStrongDirectorModel, withConfidenceGate, withDegradationGate,
} from "./gates";
import { buildJevState, buildJevSmokeRequest, callJev, exceedsJevTokenBudget, type JevQuestions } from "./jev";
import {
  applyManualWorldStateEdit, applySpatialPatch, applyWorldStatePatch, commitWorldState, defaultWorldState, defaultWorldStateDocument,
  forkWorldStateDocument, loadWorldStateDocument, projectSpatialState, projectWorldState, recordWorldStateCheckpoint,
  resolveBaselineForGeneration, rollbackWorldStateForDeletedMessages, saveWorldStateDocument, syncWorldStateForSwipe,
  type WorldState, type WorldStateDocument, type WorldStateManualEdit,
} from "./world-state";
import type { BackendToFrontend, FrontendState, FrontendToBackend, PermissionState } from "./types";

const SETTINGS_PATH = "global/settings.json";
const RUNS_PATH = "global/runs.json";
const INTERCEPTOR_PRIORITY = 150;
/** Lumiverse clamps prompt interceptor work to five minutes. */
const INTERCEPTOR_BUDGET_MS = 300_000;
/** Hard ceiling on Jev wall clock, per phase, independent of the configured timeout. */
const MAX_JEV_PHASE_MS = 15_000;
/** Wall clock reserved for the Director call and for returning the result. */
const DIRECTOR_RESERVE_MS = 20_000;

let lastFrontendUserId: string | null = null;
const chatUserIds = new Map<string, string>();
const activeUserChats = new Map<string, string | null>();
const activeLivePhases = new Map<string, LiveTurnPhase>();
const directorBusy = new KeyedOperationLock();
const spatialSyncBusy = new KeyedOperationLock();
const runLogWrites = new Map<string, Promise<void>>();
let interceptorRegistered = false;
/** GENERATION_STARTED arrives before prompt assembly and supplies the ID when absent from interceptor context. */
const activeGenerationIds = new Map<string, string>();
interface PendingSpatialContext {
  latestPlayerAction: string | null;
  userName: string;
  characterName: string;
  parentMessageId: string | null;
}
const generationSpatialContexts = new Map<string, PendingSpatialContext>();
const BACKGROUND_SPATIAL_SYNC_TIMEOUT_MS = 20_000;
interface PendingGenerationCommit {
  userId: string;
  chatId: string;
  doc: WorldStateDocument | null;
  nextState: WorldState | null;
  parentMessageId: string | null;
  consumeOneShot: boolean;
  consumeForce: boolean;
  resetCadence: boolean;
  incrementCadence: boolean;
}
const pendingCommits = new Map<string, PendingGenerationCommit>();
const generationRunIds = new Map<string, string>();

const COMPACTED_DIRECTOR_HISTORY_LIMIT = 6;

function generationChatKey(userId: string, chatId: string): string {
  return JSON.stringify([userId, chatId]);
}

function generationCommitKey(userId: string, chatId: string, generationId: string): string {
  return JSON.stringify([userId, chatId, generationId]);
}

class ControllerTimeoutError extends Error {
  constructor(timeoutMs: number) {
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
  readonly responseJson: string | null;
  constructor(response: unknown) {
    super(describeEmptyControllerResponse(response));
    this.name = "EmptyControllerDirectiveError";
    this.responseJson = jsonText(response);
  }
}

function storageApi(): any {
  return (spindle as any).userStorage;
}

function connectionsApi(): any {
  return (spindle as any).connections;
}

function chatsApi(): any {
  return (spindle as any).chats;
}

function charactersApi(): any {
  return (spindle as any).characters;
}

function personasApi(): any {
  return (spindle as any).personas;
}

function worldBooksApi(): any {
  return (spindle as any).world_books;
}

function decisionsApi(): SpindleDecisionsAPI | null {
  const host = spindle as any;
  const api = host.decisions;
  return Number(host.host?.capabilities?.["decisions-v1"]) >= 1
    && typeof api?.evaluate === "function" && typeof api?.listConnections === "function"
    && typeof api?.getConnection === "function" ? api : null;
}

function permissionsApi(): any {
  return (spindle as any).permissions;
}

const PERMISSION_IDS: Record<keyof PermissionState, string> = {
  interceptor: "interceptor",
  generation: "generation",
  chats: "chats",
  characters: "characters",
  personas: "personas",
  worldBooks: "world_books",
  decisions: "decisions",
};

function send(message: BackendToFrontend, userId = lastFrontendUserId ?? undefined): void {
  (spindle.sendToFrontend as unknown as (payload: unknown, targetUserId?: string) => void)(message, userId);
}

function permissionHas(permission: keyof PermissionState): boolean {
  const permissions = permissionsApi();
  if (!permissions || typeof permissions.has !== "function") return true;
  try {
    return !!permissions.has(PERMISSION_IDS[permission]);
  } catch {
    return false;
  }
}

function currentPermissions(): PermissionState {
  return {
    interceptor: permissionHas("interceptor"),
    generation: permissionHas("generation"),
    chats: permissionHas("chats"),
    characters: permissionHas("characters"),
    personas: permissionHas("personas"),
    worldBooks: permissionHas("worldBooks"),
    decisions: permissionHas("decisions"),
  };
}

function rememberChatUser(chatId: string | null | undefined, userId: string | null | undefined): void {
  if (!chatId || !userId) return;
  chatUserIds.set(chatId, userId);
}

/**
 * Resolves the user a generation belongs to.
 *
 * The host supplies `context.userId` per generation and it is authoritative: for a
 * globally installed extension, falling back to the most recent frontend user
 * would let a generation run against another user's settings and Jev key.
 */
function resolveUserId(chatId?: string | null, contextUserId?: string | null): string | null {
  if (typeof contextUserId === "string" && contextUserId.trim()) return contextUserId.trim();
  if (chatId) {
    const mapped = chatUserIds.get(chatId);
    if (mapped) return mapped;
  }
  return lastFrontendUserId;
}

function extractContextUserId(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { userId?: unknown; user_id?: unknown }).userId ?? (value as { user_id?: unknown }).user_id;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

/** The host marks prompt previews and tokenize-only assemblies as dry runs. */
function extractDryRun(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const { isDryRun, dryRun, dry_run } = value as { isDryRun?: unknown; dryRun?: unknown; dry_run?: unknown };
  return isDryRun === true || dryRun === true || dry_run === true;
}

function extractChatId(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { chatId?: unknown; chat_id?: unknown }).chatId ?? (value as { chat_id?: unknown }).chat_id;
  return typeof raw === "string" && raw.trim() ? raw : null;
}

function extractGenerationId(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { generationId?: unknown; generation_id?: unknown }).generationId ??
    (value as { generation_id?: unknown }).generation_id;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function extractGenerationType(value: unknown): string {
  if (!value || typeof value !== "object") return "normal";
  const raw = (value as { generationType?: unknown; generation_type?: unknown }).generationType ??
    (value as { generation_type?: unknown }).generation_type;
  return typeof raw === "string" && raw.trim() ? raw : "normal";
}

function extractConnectionId(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const raw = (value as { connectionId?: unknown; connection_id?: unknown }).connectionId ??
    (value as { connection_id?: unknown }).connection_id;
  return typeof raw === "string" ? raw : "";
}

function readContextString(value: unknown, keys: string[]): string | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw === "string" && raw.trim()) return raw.trim();
  }
  return null;
}

function extractPersonaId(value: unknown): string | null {
  return readContextString(value, ["personaId", "persona_id"]);
}

function extractCharacterId(value: unknown): string | null {
  return readContextString(value, ["characterId", "character_id", "targetCharacterId", "target_character_id"]);
}

function extractExcludeMessageId(value: unknown): string | null {
  return readContextString(value, ["excludeMessageId", "exclude_message_id"]);
}

function extractRejectedSwipe(value: unknown): string | null {
  return readContextString(value, ["rejectedSwipe", "rejected_swipe"]);
}

function extractRegenFeedback(value: unknown): string | null {
  return readContextString(value, ["regenFeedback", "regen_feedback"]);
}

function extractSignal(value: unknown): AbortSignal | undefined {
  if (!value || typeof value !== "object") return undefined;
  const sig = (value as { signal?: unknown }).signal;
  return sig && typeof sig === "object" && "aborted" in sig ? (sig as AbortSignal) : undefined;
}

function extractDeadlineAt(value: unknown): number | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { interceptorDeadlineAt?: unknown }).interceptorDeadlineAt;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
}

function emitTurnPhase(userId: string | null, chatId: string | null, stage: LiveTurnStage, detail = ""): void {
  if (!userId) return;
  if (stage === "idle") {
    activeLivePhases.delete(userId);
    send({ type: "turn_phase", phase: null }, userId);
    return;
  }
  const phase: LiveTurnPhase = { chatId, stage, detail, startedAt: Date.now() };
  activeLivePhases.set(userId, phase);
  send({ type: "turn_phase", phase }, userId);
}

async function loadChatNotes(chatId: string | null, userId?: string | null): Promise<ChatNotesState> {
  if (!chatId || !storageApi()?.getJson) return { ...DEFAULT_CHAT_NOTES };
  try {
    const stored = await storageApi().getJson(chatNotesPath(chatId), { fallback: {}, userId: userId ?? undefined });
    return normalizeChatNotes(stored);
  } catch {
    return { ...DEFAULT_CHAT_NOTES };
  }
}

async function saveChatNotes(
  chatId: string,
  patch: Partial<ChatNotesState>,
  userId?: string | null,
): Promise<ChatNotesState> {
  const current = await loadChatNotes(chatId, userId);
  const next = normalizeChatNotes({ ...current, ...patch, updatedAt: Date.now() });
  await storageApi().setJson(chatNotesPath(chatId), next, { indent: 2, userId: userId ?? undefined });
  return next;
}

function directorBusyKey(userId: string | null | undefined, chatId: string | null | undefined): string {
  return `${userId || "user"}:${chatId || "no-chat"}`;
}

function toConnectionOption(connection: ConnectionProfileDTO | any): ConnectionOption {
  return {
    id: String(connection.id || ""),
    name: String(connection.name || "Unnamed connection"),
    provider: String(connection.provider || ""),
    model: String(connection.model || ""),
    isDefault: !!(connection.is_default ?? connection.isDefault),
    hasApiKey: !!(connection.has_api_key ?? connection.hasApiKey),
  };
}

function toConnectionLike(connection: ConnectionProfileDTO | any): ConnectionLike {
  return {
    ...toConnectionOption(connection),
    api_url: typeof connection.api_url === "string" ? connection.api_url : "",
  };
}

async function ensureFolders(userId?: string | null): Promise<void> {
  await storageApi().mkdir("global", userId ?? undefined).catch(() => {});
}

async function loadSettings(userId?: string | null): Promise<LumiWorldSettings> {
  try {
    const stored = await storageApi().getJson(SETTINGS_PATH, {
      fallback: DEFAULT_SETTINGS,
      userId: userId ?? undefined,
    }) as Partial<LumiWorldSettings>;
    return normalizeSettings(stored);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

async function saveSettings(patch: Partial<LumiWorldSettings>, userId?: string | null): Promise<LumiWorldSettings> {
  await ensureFolders(userId);
  const stored = await storageApi().getJson(SETTINGS_PATH, { fallback: {}, userId: userId ?? undefined });
  // Keep legacy World Agent settings on disk so an older installation can recover them.
  const legacy = stored && typeof stored === "object" && !Array.isArray(stored) ? stored as Record<string, unknown> : {};
  const next = normalizeSettings({ ...legacy, ...patch });
  await storageApi().setJson(SETTINGS_PATH, { ...legacy, ...next }, { indent: 2, userId: userId ?? undefined });
  return next;
}

async function loadRuns(userId?: string | null, limit = DEFAULT_SETTINGS.runLogLimit): Promise<RunLogEntry[]> {
  try {
    const stored = await storageApi().getJson(RUNS_PATH, {
      fallback: [],
      userId: userId ?? undefined,
    }) as unknown;
    return normalizeRunLog(stored, limit);
  } catch {
    return [];
  }
}

async function recordRun(entry: RunLogEntry, userId?: string | null, settings?: LumiWorldSettings): Promise<void> {
  const key = userId ?? "global";
  const previous = runLogWrites.get(key) ?? Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    try {
      const resolvedSettings = settings ?? (await loadSettings(userId));
      const stored = await storageApi().getJson(RUNS_PATH, { fallback: [], userId: userId ?? undefined });
      const raw = Array.isArray(stored) ? stored : [];
      const existing = normalizeRunLog(raw, Number.MAX_SAFE_INTEGER);
      // Preserve historical World Agent run records without rewriting their fields.
      const legacy = raw.filter((run): run is Record<string, unknown> =>
        !!run && typeof run === "object" && !Array.isArray(run) && run.channel === "world_agent");
      const priorDirector = existing.filter((run) => run.channel !== "world_agent");
      const director = appendRunLog(
        entry.status.startsWith("test_") || entry.generationType === "test" ? priorDirector : priorDirector.map(stripFullTurnText),
        entry, resolvedSettings.runLogLimit,
      );
      const next = [...director, ...legacy].sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
      await storageApi().setJson(RUNS_PATH, next, { indent: 2, userId: userId ?? undefined });
      send({ type: "run_logged", run: entry }, userId ?? undefined);
    } catch (error) {
      spindle.log.warn(`LumiWorld could not record run: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  runLogWrites.set(key, write);
  await write;
  if (runLogWrites.get(key) === write) runLogWrites.delete(key);
}

async function recordTurnRun(entry: RunLogEntry, userId: string | null, settings: LumiWorldSettings): Promise<void> {
  const trace = entry.trace;
  if (userId && trace?.generationOutcome === "pending" && trace.chatId && trace.generationId
    && activeGenerationIds.get(generationChatKey(userId, trace.chatId)) !== trace.generationId) {
    trace.generationOutcome = "unknown";
    if (trace.worldStateOutcome === "pending") trace.worldStateOutcome = "discarded";
  }
  await recordRun(entry, userId, settings);
  if (userId && trace?.generationOutcome === "pending" && trace.chatId && trace.generationId) {
    generationRunIds.set(generationCommitKey(userId, trace.chatId, trace.generationId), entry.id);
  }
}

async function patchRunTrace(userId: string, runId: string, patch: Partial<TurnTrace>): Promise<void> {
  const previous = runLogWrites.get(userId) ?? Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    try {
      const stored = await storageApi().getJson(RUNS_PATH, { fallback: [], userId });
      if (!Array.isArray(stored)) return;
      const index = stored.findIndex((value) => value && typeof value === "object" && (value as { id?: unknown }).id === runId);
      if (index < 0) return;
      const current = stored[index] as RunLogEntry;
      // A later turn strips full text from older records. Do not recreate it when
      // a late generation event arrives for one of those records.
      if (!current.trace) return;
      const updated = { ...current, trace: { ...current.trace, ...patch } };
      const next = [...stored]; next[index] = updated;
      await storageApi().setJson(RUNS_PATH, next, { indent: 2, userId });
      send({ type: "run_logged", run: updated }, userId);
    } catch (error) {
      spindle.log.warn(`LumiWorld could not update turn trace: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  runLogWrites.set(userId, write);
  await write;
  if (runLogWrites.get(userId) === write) runLogWrites.delete(userId);
}

function stripFullTurnText(run: RunLogEntry): RunLogEntry {
  if (!run.trace && !run.jev?.phases?.length && !run.jev?.revision) return run;
  return {
    ...run,
    trace: null,
    jev: run.jev ? {
      ...run.jev,
      phases: run.jev.phases.map((phase) => ({ ...phase, requestJson: null, responseJson: null })),
      revision: run.jev.revision
        ? { ...run.jev.revision, promptJson: null, revisedDirective: null, responseJson: null }
        : null,
    } : null,
  };
}

function jsonText(value: unknown): string | null {
  try { return JSON.stringify(value); }
  catch { return null; }
}

async function listConnections(userId?: string | null): Promise<{ connections: ConnectionOption[]; error: string | null }> {
  if (!permissionHas("generation")) {
    return {
      connections: [],
      error: "Generation permission is not granted, so LumiWorld cannot list LLM connection profiles.",
    };
  }

  try {
    const rows = await connectionsApi().list(userId ?? undefined);
    const connections = (Array.isArray(rows) ? rows : [])
      .map(toConnectionOption)
      .filter((connection) => connection.id)
      .sort((left, right) => left.name.localeCompare(right.name));
    return { connections, error: null };
  } catch (error) {
    const description = error instanceof Error ? error.message : String(error);
    spindle.log.warn(`LumiWorld could not list connection profiles: ${description}`);
    return {
      connections: [],
      error: `Could not list LLM connection profiles: ${description}`,
    };
  }
}

async function getConnection(connectionId: string | null, userId?: string | null): Promise<ConnectionLike | null> {
  if (!connectionId || !permissionHas("generation")) return null;
  try {
    const connection = await connectionsApi().get(connectionId, userId ?? undefined);
    return connection ? toConnectionLike(connection) : null;
  } catch {
    return null;
  }
}

function section(label: string, value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? `${label}:\n${text}` : null;
}

function personaName(persona: PersonaDTO | null | undefined): string {
  return typeof persona?.name === "string" && persona.name.trim() ? persona.name.trim() : "User";
}

function characterName(character: CharacterDTO | null | undefined): string {
  return typeof character?.name === "string" && character.name.trim() ? character.name.trim() : "Character";
}

function makeIdentity(persona: PersonaDTO | null, character: CharacterDTO | null): IdentityMacroValues {
  return {
    userName: personaName(persona),
    characterName: characterName(character),
  };
}

function identityText(value: unknown, identity: IdentityMacroValues): string | null {
  return typeof value === "string" ? resolveIdentityMacros(value, identity) : null;
}

function formatPersonaContext(persona: PersonaDTO, identity: IdentityMacroValues): string {
  return [
    `Name: ${persona.name}`,
    section("Title", identityText(persona.title, identity)),
    section("Description", identityText(persona.description, identity)),
    persona.is_default ? "Default persona: yes" : null,
    (persona as any).is_narrator === true ? "Narrator persona: yes" : null,
  ].filter(Boolean).join("\n\n");
}

function formatCharacterContext(character: CharacterDTO, identity: IdentityMacroValues): string {
  // These fields describe the character across scenes. The card's scenario,
  // examples, and opening message can depict a different point in the story;
  // the marked chat history is the only source for the current scene.
  return [
    `Name: ${character.name}`,
    section("Description", identityText(character.description, identity)),
    section("Personality", identityText(character.personality, identity)),
  ].filter(Boolean).join("\n\n");
}

async function resolvePersona(context: unknown, userId?: string | null): Promise<PersonaDTO | null> {
  if (!permissionHas("personas")) return null;
  try {
    const personaId = extractPersonaId(context);
    return personaId
      ? await personasApi().get(personaId, userId ?? undefined)
      : await personasApi().getActive(userId ?? undefined);
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve active user persona: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

async function resolveCharacter(
  context: unknown,
  chatId?: string | null,
  userId?: string | null,
): Promise<CharacterDTO | null> {
  if (!permissionHas("characters")) return null;
  try {
    let characterId = extractCharacterId(context);
    if (!characterId && chatId && permissionHas("chats")) {
      const chat = await chatsApi().get(chatId, userId ?? undefined);
      characterId = typeof chat?.character_id === "string" && chat.character_id.trim() ? chat.character_id.trim() : null;
    }
    if (!characterId) return null;
    return await charactersApi().get(characterId, userId ?? undefined);
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve active character: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

async function resolveChatMemories(
  chatId?: string | null,
  userId?: string | null,
): Promise<string | null> {
  if (!chatId || !permissionHas("chats")) return null;
  const api = chatsApi();
  if (!api || typeof api.getMemories !== "function") return null;
  try {
    const result = await api.getMemories(chatId, { userId: userId ?? undefined });
    if (!result || result.enabled === false) return null;
    if (typeof result.formatted === "string" && result.formatted.trim()) {
      return result.formatted.trim();
    }
    if (Array.isArray(result.chunks) && result.chunks.length > 0) {
      const joined = result.chunks
        .map((chunk: { content?: unknown }) => (typeof chunk?.content === "string" ? chunk.content.trim() : ""))
        .filter(Boolean)
        .join("\n\n");
      return joined || null;
    }
    return null;
  } catch (error) {
    spindle.log.warn(`LumiWorld could not resolve long-term chat memories: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

async function resolveControllerContextMessages(
  settings: LumiWorldSettings,
  context: unknown,
  chatId?: string | null,
  userId?: string | null,
  includeCharacter = settings.includeCharacter,
  includePersona = settings.includeUserPersona,
): Promise<{ messages: LlmMessageLike[]; identity: IdentityMacroValues }> {
  const [persona, character] = await Promise.all([
    includePersona ? resolvePersona(context, userId) : Promise.resolve(null),
    includeCharacter ? resolveCharacter(context, chatId, userId) : Promise.resolve(null),
  ]);
  const identity = makeIdentity(persona, character);
  const messages = [
    persona ? makeControllerContextMessage("User Persona", formatPersonaContext(persona, identity)) : null,
    character ? makeControllerContextMessage("Character", formatCharacterContext(character, identity)) : null,
  ].filter((message): message is LlmMessageLike => !!message);
  return { messages, identity };
}

/* ------------------------------------------------------------------ *
 * Jev integration
 * ------------------------------------------------------------------ */

function decisionConnectionOption(profile: DecisionConnectionProfileDTO): ConnectionOption {
  // Only metadata needed by the drawer crosses the frontend boundary.
  return { id: profile.id, name: profile.name, provider: profile.provider, model: profile.model,
    isDefault: profile.is_default, hasApiKey: profile.has_api_key };
}

async function listDecisionConnections(userId?: string | null): Promise<{ connections: ConnectionOption[]; error: string | null }> {
  if (!permissionHas("decisions")) return { connections: [], error: "Grant the decisions permission to use Decision connections." };
  const api = decisionsApi();
  if (!api) return { connections: [], error: "Update Lumiverse to a version that supports Decision connections." };
  if (!userId) return { connections: [], error: "LumiWorld could not resolve the active Lumiverse user." };
  try {
    return { connections: (await api.listConnections({ userId })).map(decisionConnectionOption), error: null };
  } catch (error) {
    return { connections: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** The host owns endpoint selection, credentials, permission checks, and transport. */
interface JevRun {
  enabled: boolean;
  config: JevSettings | null;
  evaluate: SpindleDecisionsAPI["evaluate"] | null;
  connection: ConnectionOption | null;
  userId: string | null;
  error: string | null;
}

async function prepareJev(settings: LumiWorldSettings, userId: string | null): Promise<JevRun> {
  const unavailable = (error: string | null): JevRun => ({ enabled: false, config: null,
    evaluate: null, connection: null, userId, error });
  if (!settings.jev.enabled) return unavailable(null);
  if (!permissionHas("decisions")) return unavailable("The decisions permission is not granted. Grant it in Lumiverse Extensions.");
  const api = decisionsApi();
  if (!api) return unavailable("Update Lumiverse to a version that supports Decision connections.");
  if (!userId) return unavailable("LumiWorld could not resolve the active Lumiverse user for the Decision call.");
  try {
    const selectedId = settings.jev.connectionId;
    const profile = selectedId ? await api.getConnection(selectedId, { userId })
      : (await api.listConnections({ userId })).find((profile) => profile.is_default);
    if (!profile) return unavailable(selectedId
      ? "The selected Decision connection is unavailable. Choose another saved Decision connection."
      : "No default Decision connection is configured. Set one up in Lumiverse or select a saved connection.");
    if (!profile.has_api_key) return unavailable("The Decision connection needs an API key. Add it in Lumiverse Decision connections.");
    if (!settings.jev.model.trim() && !profile.model.trim()) return unavailable("Choose a model in the Decision connection or enter a model override.");
    // Pin the resolved default for the turn so its draft and recheck use one profile.
    return { enabled: true, config: { ...settings.jev, connectionId: profile.id },
      evaluate: api.evaluate.bind(api), connection: decisionConnectionOption(profile), userId, error: null };
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

/** Keep the existing per-phase budget within the host's 30-second deadline. */
function jevPhaseBudgetMs(settings: LumiWorldSettings): number {
  return Math.max(1_000, Math.min(settings.jev.timeoutMs, MAX_JEV_PHASE_MS,
    INTERCEPTOR_BUDGET_MS - DIRECTOR_RESERVE_MS));
}

async function pushDecisionModels(connectionId: string | null, userId: string, requestId?: number): Promise<void> {
  const reply = (models: import("./shared").DecisionModelOption[], error: string | null) =>
    send({ type: "decision_models", connectionId, requestId, models, error }, userId);
  if (!permissionHas("decisions")) return reply([], "Grant the decisions permission to discover models.");
  const api = decisionsApi();
  if (!api) return reply([], "Update Lumiverse to a version that supports Decision connections.");
  try {
    const id = connectionId ?? (await api.listConnections({ userId })).find((profile) => profile.is_default)?.id;
    if (!id) return reply([], "No default Decision connection is configured.");
    const models = await api.getModels(id, { userId });
    reply(models.map(({ id, label, protocol }) => ({ id, label, protocol })), null);
  } catch (error) {
    reply([], error instanceof Error ? error.message : String(error));
  }
}

interface GatePhaseOutcome {
  plan: ReturnType<typeof planGates>;
  records: JevGateRecord[];
  state: unknown;
  stateChars: number;
  stateCompacted: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  resolvedModel: string | null;
  requests: number;
  durationMs: number;
  error: string | null;
  requestJson: string | null;
  responseJson: string | null;
}

interface GatePhaseOptions {
  jevRun: JevRun;
  settings: LumiWorldSettings;
  stateContext: Parameters<typeof import("./jev").buildJevState>[0];
  worldStateContext: string | null;
  turnContext: Parameters<typeof planGates>[2];
  questionOverrides?: Parameters<typeof planGates>[3];
  directive?: string | null;
  diagnostics: JevTurnDiagnostics;
  signal?: AbortSignal;
  deadlineAt?: number | null;
}

/**
 * Runs one batched gate phase.
 *
 * A phase is always exactly one `questions` map, so adding gates never adds a
 * round trip. Failures are returned as data so the caller can degrade to
 * Director-only behavior rather than aborting the generation.
 */
async function runGatePhase(phase: "gate" | "verify", options: GatePhaseOptions): Promise<GatePhaseOutcome> {
  const { jevRun, settings } = options;
  const plan = planGates(phase, settings.jev, options.turnContext, options.questionOverrides ?? {});
  const projection = buildJevState(
    { ...options.stateContext, draftDirective: options.directive ?? options.stateContext.draftDirective },
    options.worldStateContext,
  );
  const questions: JevQuestions = questionsFromPlan(plan) as JevQuestions;
  const requestJson = jsonText({ state: projection.state, questions });
  const empty = (error: string | null): GatePhaseOutcome => ({
    plan, records: resolveGateAnswers(plan, {}, settings.jev.minConfidence), state: projection.state,
    stateChars: projection.chars, stateCompacted: projection.compacted,
    inputTokens: null, outputTokens: null, costUsd: null, resolvedModel: null,
    requests: 0, durationMs: 0, error, requestJson, responseJson: null,
  });

  if (plan.gates.length === 0) return empty(null);
  if (!jevRun.enabled || !jevRun.config || !jevRun.evaluate) return empty(jevRun.error);

  if (exceedsJevTokenBudget(projection.state, questions)) {
    return empty("The assembled Jev state exceeds the model's 32k token allowance.");
  }

  const hostRemaining = options.deadlineAt != null ? Math.max(0, options.deadlineAt - Date.now() - 2_000) : Number.POSITIVE_INFINITY;
  const outcome = await callJev({
    config: jevRun.config,
    state: projection.state,
    questions,
    evaluate: jevRun.evaluate,
    userId: jevRun.userId ?? undefined,
    timeoutMs: settings.jev.timeoutMs,
    budgetMs: Math.min(jevPhaseBudgetMs(settings), hostRemaining),
    signal: options.signal,
  });

  if (!outcome.ok || !outcome.response) {
    return {
      ...empty(outcome.error ?? "Jev request failed."),
      requests: outcome.requests,
      durationMs: outcome.durationMs,
      requestJson: outcome.request?.body ?? requestJson,
      responseJson: jsonText(outcome.attempts),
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
    responseJson: jsonText(outcome.attempts),
  };
}

function summaryOfMessages(messages: LlmMessageLike[], maxChars: number): string | null {
  if (messages.length === 0) return null;
  const prompt = formatPromptForController(messages, maxChars);
  return prompt.prompt.trim() || null;
}

function contextMessageSummary(messages: LlmMessageLike[], label: string): string | null {
  const message = messages.find((entry) => entry[CONTROLLER_CONTEXT_LABEL_KEY] === label);
  if (!message) return null;
  const text = serializeContent(message.content).trim();
  return text || null;
}

function serializeContent(content: LlmMessageLike["content"]): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => (part.type === "text" ? part.text : "")).filter(Boolean).join("\n");
}

/**
 * Merges one phase's outcome into the turn diagnostics.
 *
 * Counts come from the phase's own resolved gate records, so the synthetic
 * cross-cutting records added afterwards cannot inflate them.
 */
function mergeJevDiagnostics(
  current: JevTurnDiagnostics,
  phase: GatePhaseOutcome,
  stage: JevPhaseTrace["stage"],
): JevTurnDiagnostics {
  const flags = countJevFlags(phase.records);
  // A phase that answered cleanly settles the turn to "ok" unless a previous phase
  // already degraded it. A phase that answered nothing keeps the turn degraded.
  const phaseFailed = !!phase.error;
  const status: JevTurnDiagnostics["status"] = current.error || phaseFailed
    ? "degraded"
    : current.status === "degraded" ? "degraded" : "ok";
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
      stage, questionCount: phase.plan.gates.length, requestCount: phase.requests,
      durationMs: phase.durationMs, inputTokens: phase.inputTokens, outputTokens: phase.outputTokens,
      costUsd: phase.costUsd, resolvedModel: phase.resolvedModel,
      stateChars: phase.stateChars, stateCompacted: phase.stateCompacted,
      error: phase.error, gates: phase.records,
      requestJson: phase.requestJson, responseJson: phase.responseJson,
    }],
  };
}

function sumNullable(left: number | null, right: number | null): number | null {
  if (left === null) return right;
  if (right === null) return left;
  return left + right;
}

const CONTROLLER_CONTEXT_LABEL = CONTROLLER_CONTEXT_LABEL_KEY;

/* ------------------------------------------------------------------ *
 * Controller preparation and the Director call
 * ------------------------------------------------------------------ */

interface PreparedController {
  controllerMessages: LlmMessageLike[];
  currentUserMessages: LlmMessageLike[];
  promptSnapshot: ReturnType<typeof formatPromptForController>;
  /** Persona, character, scene state, chat memories, and World Info messages resolved for this turn. */
  contextMessages: LlmMessageLike[];
  worldDoc: WorldStateDocument;
  worldState: WorldState;
  characterName: string | null;
  identity: IdentityMacroValues;
  chatNotes: ChatNotesState;
  rejectedSwipe: string | null;
  regenFeedback: string | null;
  worldInfoContext: Awaited<ReturnType<typeof resolveWorldInfoContextMessages>>;
  worldInfoLoaded: boolean;
  chatMemories: string | null;
  chatMemoriesLoaded: boolean;
  worldInfoDiagnostics: WorldInfoContextDiagnostics;
  turnContext: Parameters<typeof planGates>[2];
  stateContext: Parameters<typeof import("./jev").buildJevState>[0];
}

function combineDirectorNotesForJev(
  settings: LumiWorldSettings,
  chatNotes: ChatNotesState,
  identity: IdentityMacroValues,
): string | null {
  const parts: string[] = [];
  const globalNotes = resolveIdentityMacros(settings.additionalNotes, identity).trim();
  const perChat = resolveIdentityMacros(chatNotes.chatNotes, identity).trim();
  const oneShot = resolveIdentityMacros(chatNotes.oneShotNote, identity).trim();
  if (globalNotes) parts.push(globalNotes);
  if (perChat) parts.push(`Chat notes: ${perChat}`);
  if (oneShot) parts.push(`One-shot next-turn guidance: ${oneShot}`);
  return parts.length ? parts.join("\n\n") : null;
}

async function prepareController(
  settings: LumiWorldSettings,
  messages: LlmMessageDTO[],
  context: unknown,
  chatId: string | null,
  userId: string | null,
  generationType: string,
  /** False for the gate phase: the assembled prompt is not needed yet, and the
   *  World Info lookup is the most expensive part of preparation. */
  preserveWorldInfo = true,
  preloaded?: {
    worldDoc?: WorldStateDocument;
    chatNotes?: ChatNotesState;
    preserveMemories?: boolean;
    chatMemories?: string | null;
    worldInfoContext?: Awaited<ReturnType<typeof resolveWorldInfoContextMessages>>;
  },
): Promise<PreparedController> {
  const preserveMemories = preloaded?.preserveMemories ?? preserveWorldInfo;
  const includeDirectorMemories = preserveMemories && settings.includeChatMemories;
  const includeJevMemories = preserveMemories && settings.jev.enabled && settings.jev.includeChatMemories;
  const shouldFetchMemories = (includeDirectorMemories || includeJevMemories) && preloaded?.chatMemories === undefined;

  const identityPromise = Promise.all([
    resolvePersona(context, userId),
    resolveCharacter(context, chatId, userId),
    shouldFetchMemories ? resolveChatMemories(chatId, userId) : Promise.resolve(preloaded?.chatMemories ?? null),
  ]);
  const worldDoc = preloaded?.worldDoc ?? await loadWorldStateDocument(
    storageApi(), chatId ?? "", userId, settings.worldStateEnabled,
  );
  const chatNotes = preloaded?.chatNotes ?? await loadChatNotes(chatId, userId);
  const worldState = resolveBaselineForGeneration(worldDoc, {
    generationType,
    excludeMessageId: extractExcludeMessageId(context),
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
    includeDirectorMemories && chatMemories ? makeControllerContextMessage("Chat Memories", chatMemories) : null,
  ].filter((message): message is LlmMessageLike => !!message);
  const jevContextMessages = [
    jevIncludesPersona && persona ? makeControllerContextMessage("User Persona", formatPersonaContext(persona, identity)) : null,
    jevIncludesCharacter && character ? makeControllerContextMessage("Character", formatCharacterContext(character, identity)) : null,
  ].filter((message): message is LlmMessageLike => !!message);

  const worldBooks = worldBooksApi();
  const includeDirectorWorldInfo = preserveWorldInfo && settings.includeWorldInfoEntries;
  const includeJevWorldInfo = preserveWorldInfo && settings.jev.enabled && settings.jev.includeWorldInfoEntries;
  const worldInfoLoaded = Boolean(preloaded?.worldInfoContext || includeDirectorWorldInfo || includeJevWorldInfo);
  const worldInfoContext = preloaded?.worldInfoContext ?? await resolveWorldInfoContextMessages({
    // Fetch only when Jev or the Director has opted into activated lore.
    messages: messages as LlmMessageLike[],
    settings: { ...settings, includeWorldInfoEntries: includeDirectorWorldInfo || includeJevWorldInfo },
    context,
    canFetchWorldBooks: permissionHas("worldBooks") && !!worldBooks,
    fetchActivated: chatId && typeof worldBooks?.getActivated === "function"
      ? () => worldBooks.getActivated(chatId, userId ?? undefined) : undefined,
    fetchEntry: typeof worldBooks?.entries?.get === "function"
      ? (entryId: string) => worldBooks.entries.get(entryId, userId ?? undefined) : undefined,
    identity,
  });

  const selected = selectControllerMessagesForController(
    messages as LlmMessageLike[], settings,
    [...contextMessages, ...(includeDirectorWorldInfo ? worldInfoContext.messages : [])],
  );
  const currentUserMessages = currentUserContextMessages(messages as LlmMessageLike[], settings.maxInputChars);
  const currentChars = currentUserMessages.reduce((sum, message) => sum + serializeContent(message.content).length, 0);
  const promptSnapshot = formatPromptForController(selected, Math.max(1000, settings.maxInputChars - currentChars));
  const controllerMessages = buildControllerMessages(settings, promptSnapshot, {
    generationType, chatId: chatId || "", connectionId: extractConnectionId(context),
    user: identity.userName || "User",
    char: identity.characterName || "Character",
    chatNotes: chatNotes.chatNotes,
    oneShotNote: chatNotes.oneShotNote,
    rejectedSwipe,
    regenFeedback,
    worldStateEnabled: settings.worldStateEnabled,
    spatialTrackingEnabled: settings.spatialTrackingEnabled,
    worldLocationMissing: settings.worldStateEnabled && !worldState.location,
  });
  controllerMessages.splice(-1, 0, ...currentUserMessages);
  const latestPlayerAction = latestPlayerChatMessage(messages as LlmMessageLike[]);

  const jevHistory = selectChatHistoryMessagesForController(messages as LlmMessageLike[], settings.jev.historyMessageLimit);
  const combinedJevNotes = combineDirectorNotesForJev(settings, chatNotes, identity);
  return {
    controllerMessages,
    currentUserMessages,
    promptSnapshot,
    contextMessages: [...contextMessages, ...(includeDirectorWorldInfo ? worldInfoContext.messages : [])],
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
      generationType,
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
      worldState: worldState.turn > 0 || hasSpatialState ? worldStateText : null,
    },
  };
}

/**
 * Applies the phase-A context filter (and optional history compaction) to the
 * already-prepared context.
 */
function applyContextFilter(
  base: PreparedController,
  settings: LumiWorldSettings,
  messages: LlmMessageDTO[],
  context: unknown,
  generationType: string,
  decision: ReturnType<typeof contextFilterDecision>,
  compactHistory = false,
): PreparedController {
  if (!decision && !compactHistory) return base;

  const keepLabel: Record<string, boolean> = {
    "User Persona": decision ? decision.keepPersona : true,
    "Character": decision ? decision.keepCharacter : true,
    "Scene State": true,
    "Chat Memories": true,
  };
  const contextMessages = base.contextMessages.filter((message) => {
    const label = typeof message[CONTROLLER_CONTEXT_LABEL_KEY] === "string"
      ? message[CONTROLLER_CONTEXT_LABEL_KEY] as string
      : "";
    if (label in keepLabel) return keepLabel[label]!;
    // Everything else in the context set is World Info.
    return decision ? decision.keepWorldInfo : true;
  });

  const keepHistory = decision ? decision.keepHistory : true;
  const effectiveHistoryLimit = compactHistory
    ? Math.min(settings.historyMessageLimit, COMPACTED_DIRECTOR_HISTORY_LIMIT)
    : settings.historyMessageLimit;
  const history = keepHistory
    ? selectChatHistoryMessagesForController(messages as LlmMessageLike[], effectiveHistoryLimit)
    : [];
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
    worldLocationMissing: settings.worldStateEnabled && !base.worldState.location,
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
      hasWorldInfo: (decision ? decision.keepWorldInfo : true) && base.turnContext.hasWorldInfo,
    },
  };
}

async function buildState(userId?: string | null, explicitChatId?: string | null): Promise<FrontendState> {
  const settings = await loadSettings(userId);
  const activeChatId = explicitChatId !== undefined
    ? explicitChatId
    : (userId ? (activeUserChats.get(userId) ?? null) : null);
  const [connectionState, runs, decisionState, worldDoc, chatNotes] = await Promise.all([
    listConnections(userId),
    loadRuns(userId, Number.MAX_SAFE_INTEGER),
    listDecisionConnections(userId),
    activeChatId ? loadWorldStateDocument(storageApi(), activeChatId, userId, true) : Promise.resolve(null),
    activeChatId ? loadChatNotes(activeChatId, userId) : Promise.resolve(null),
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
    livePhase: userId ? (activeLivePhases.get(userId) ?? null) : null,
  };
}

async function pushState(userId?: string | null, explicitChatId?: string | null): Promise<void> {
  send({ type: "state", state: await buildState(userId, explicitChatId) }, userId ?? undefined);
}

function makeRunBase(status: RunLogEntry["status"], startedAt: number, patch: Partial<RunLogEntry> = {}): RunLogEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    status,
    durationMs: Date.now() - startedAt,
    ...patch,
  };
}

function runLogWorldInfoPatch(diagnostics: WorldInfoContextDiagnostics): Partial<RunLogEntry> {
  return {
    worldInfoActivatedCount: diagnostics.activatedEntryCount,
    worldInfoFetchedCount: diagnostics.fetchedEntryCount,
    worldInfoFallbackTaggedCount: diagnostics.fallbackTaggedEntryCount,
    worldInfoFetchError: diagnostics.fetchError,
  };
}

async function callController(
  userId: string | null,
  settings: LumiWorldSettings,
  target: ControllerTarget,
  messages: LlmMessageLike[],
  options: { signal?: AbortSignal; deadlineAt?: number | null } = {},
): Promise<{
  directive: string;
  threadLabel: string | null;
  statePatch: DirectorStatePatch | null;
  durationMs: number;
  responseJson: string | null;
}> {
  if (!userId) {
    throw new Error("LumiWorld could not resolve the active Lumiverse user for the controller call.");
  }
  if (options.signal?.aborted) {
    throw new ControllerAbortedError();
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  let timedOut = false;
  let parentAborted = false;
  const hostRemaining = options.deadlineAt != null ? Math.max(1_000, options.deadlineAt - Date.now() - 1_500) : settings.timeoutMs;
  const effectiveTimeoutMs = Math.max(1_000, Math.min(settings.timeoutMs, hostRemaining));
  const onParentAbort = () => {
    parentAborted = true;
    controller.abort();
  };
  if (options.signal) options.signal.addEventListener("abort", onParentAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, effectiveTimeoutMs);

  try {
    const response = await (spindle.generate.raw as unknown as (input: unknown) => Promise<any>)({
      provider: target.provider,
      model: target.model,
      connection_id: target.connectionId,
      userId,
      messages,
      parameters: {
        temperature: settings.temperature,
      },
      reasoning: { source: "off" },
      signal: controller.signal,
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
      responseJson: jsonText(response),
    };
  } catch (error) {
    if (parentAborted || options.signal?.aborted) {
      throw new ControllerAbortedError();
    }
    if (timedOut || (error instanceof Error && error.name === "AbortError")) {
      throw new ControllerTimeoutError(effectiveTimeoutMs);
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (options.signal) options.signal.removeEventListener("abort", onParentAbort);
  }
}

/**
 * Chooses the Director target for this turn.
 *
 * `model_route` may promote the turn to an explicitly configured "strong"
 * connection or model; when none is configured the normal target is kept, so the
 * gate degrades safely on a fresh install.
 */
async function resolveTurnTarget(
  settings: LumiWorldSettings,
  records: JevGateRecord[],
  userId: string | null,
): Promise<ControllerTarget | null> {
  const base = resolveControllerTarget(settings, await getConnection(settings.connectionId, userId));
  if (!wantsStrongDirectorModel(records)) return base.ok ? base : null;

  if (settings.strongConnectionId) {
    const strong = await getConnection(settings.strongConnectionId, userId);
    if (strong) {
      const resolved = resolveControllerTarget(
        { ...settings, connectionId: settings.strongConnectionId, modelOverride: settings.strongModelOverride },
        strong,
      );
      if (resolved.ok) return resolved;
    }
  }
  if (settings.strongModelOverride.trim() && base.ok) {
    return { ...base, model: settings.strongModelOverride.trim() };
  }
  return base.ok ? base : null;
}

function applyComputedGates(
  records: JevGateRecord[],
  settings: LumiWorldSettings,
  diagnostics: Pick<JevTurnDiagnostics, "status" | "error">,
): JevGateRecord[] {
  const degradationEnabled = resolveGatePolicy(GATE_BY_ID.get("budget_degradation")!, settings.jev).enabled;
  const confidenceEnabled = resolveGatePolicy(GATE_BY_ID.get("confidence_escalation")!, settings.jev).enabled;
  const withDeg = withDegradationGate(records, diagnostics, degradationEnabled);
  return withConfidenceGate(withDeg, settings.jev.minConfidence, confidenceEnabled);
}

async function handleInterceptor(
  messages: LlmMessageDTO[], context: unknown,
): Promise<LlmMessageDTO[] | InterceptorResultDTO> {
  // Background prompt previews can use the same generation type as a live reply.
  if (extractDryRun(context)) return messages;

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
  if (userId && chatId) activeUserChats.set(userId, chatId);
  const settings = await loadSettings(userId);
  const chatNotes = await loadChatNotes(chatId, userId);
  const forcedByUser = chatNotes.forceNextTurn || Boolean(chatNotes.oneShotNote.trim());
  const latestActionMsg = latestPlayerChatMessage(messages as LlmMessageLike[]);
  const latestPlayerActionText = latestActionMsg ? serializeContent(latestActionMsg.content).trim() || null : null;
  const lastHistoryMsg = messages.filter((m) => (m as LlmMessageLike).__isChatHistory === true || typeof (m as LlmMessageLike).sourceMessageId === "string").at(-1);
  const lastHistoryMsgId = typeof (lastHistoryMsg as LlmMessageLike | undefined)?.sourceMessageId === "string"
    ? ((lastHistoryMsg as LlmMessageLike).sourceMessageId as string)
    : null;
  if (userId && chatId && generationId && settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.backgroundSpatialSync) {
    generationSpatialContexts.set(generationCommitKey(userId, chatId, generationId), {
      latestPlayerAction: latestPlayerActionText,
      userName: "User",
      characterName: "Character",
      parentMessageId: lastHistoryMsgId,
    });
  }
  if (!shouldInterceptGeneration(settings, generationType).intercept) return messages;
  const hasMatchingActiveGen = Boolean(
    userId && chatId && generationId && activeGenerationIds.get(generationChatKey(userId, chatId)) === generationId,
  );
  const turnTrace: TurnTrace = {
    chatId, generationId: generationId ?? null, dryRun: false, settingsJson: jsonText(settings),
    generationOutcome: hasMatchingActiveGen ? "pending" : "unknown",
    generationError: null, messageId: null, finalReply: null, worldStateOutcome: "not_used",
    directiveDisposition: null, verificationVerdict: null, verificationReason: null,
    worldStateBeforeJson: null, worldStateAfterJson: null,
    incomingMessagesJson: jsonText(messages), directorMessagesJson: null,
    initialDirective: null, finalDirective: null, initialResponseJson: null,
  };

  // Turn cadence gating (unless user explicitly forced or provided a one-shot note).
  if (settings.cadenceEveryNTurns > 1 && !forcedByUser && chatNotes.turnsSinceDirector + 1 < settings.cadenceEveryNTurns) {
    if (chatId && userId && hasMatchingActiveGen && generationId) {
      pendingCommits.set(generationCommitKey(userId, chatId, generationId), {
        userId, chatId, doc: null, nextState: null, parentMessageId: null,
        consumeOneShot: false, consumeForce: false, resetCadence: false, incrementCadence: true,
      });
    } else if (chatId) {
      void saveChatNotes(chatId, { turnsSinceDirector: chatNotes.turnsSinceDirector + 1 }, userId).catch(() => {});
    }
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director", generationType,
      error: `Cadence skipped (${chatNotes.turnsSinceDirector + 1}/${settings.cadenceEveryNTurns} turns).`,
      trace: turnTrace,
    }), userId, settings);
    return messages;
  }

  if (!permissionHas("generation")) {
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director", generationType, error: "Generation permission is not granted.", trace: turnTrace,
    }), userId, settings);
    return messages;
  }

  const busyKey = directorBusyKey(userId, chatId);
  if (!directorBusy.acquire(busyKey)) {
    await recordTurnRun(makeRunBase("skipped", startedAt, {
      channel: "director", generationType, error: "Another LumiWorld controller call is already running.", trace: turnTrace,
    }), userId, settings);
    return messages;
  }

  let target: ControllerTarget | null = null;
  let worldState: WorldState = defaultWorldState();
  let worldDoc: WorldStateDocument = defaultWorldStateDocument();
  let worldInfoDiagnostics: WorldInfoContextDiagnostics = {
    activatedEntryCount: 0, fetchedEntryCount: 0,
    fallbackTaggedEntryCount: 0, fetchError: null,
  };
  let prepared: PreparedController | null = null;
  const jevDiagnostics = makeJevDiagnostics({ enabled: settings.jev.enabled });
  let gateRecords: JevGateRecord[] = [];
  let verifyRecords: JevGateRecord[] = [];

  try {
    if (parentSignal?.aborted) throw new ControllerAbortedError();
    const jevRun = await prepareJev(settings, userId);

    /* ---------------- Phase A: one batched gate request ---------------- */
    // Fetch lore/memories in phase A only when Jev's own switches include them.
    // Otherwise the Director fetch can wait until after Jev decides whether to run.
    prepared = await prepareController(
      settings, messages, context, chatId, userId, generationType,
      jevRun.enabled && settings.jev.includeWorldInfoEntries,
      { chatNotes, preserveMemories: jevRun.enabled && settings.jev.includeChatMemories },
    );
    worldDoc = prepared.worldDoc;
    worldState = prepared.worldState;
    if (userId && chatId && generationId && settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.backgroundSpatialSync) {
      generationSpatialContexts.set(generationCommitKey(userId, chatId, generationId), {
        latestPlayerAction: prepared.stateContext.latestPlayerAction ?? latestPlayerActionText,
        userName: prepared.identity.userName || "User",
        characterName: prepared.identity.characterName || "Character",
        parentMessageId: lastHistoryMsgId,
      });
    }
    turnTrace.worldStateBeforeJson = jsonText(worldState);
    worldInfoDiagnostics = prepared.worldInfoDiagnostics;
    if (jevRun.enabled) {
      emitTurnPhase(userId, chatId, "gating", "Evaluating Jev gates…");
      jevDiagnostics.used = true;
      jevDiagnostics.model = settings.jev.model.trim() || jevRun.connection?.model || null;
      jevDiagnostics.provider = jevRun.connection?.provider ?? null;
      const phase = await runGatePhase("gate", {
        jevRun, settings,
        stateContext: prepared.stateContext,
        worldStateContext: worldState.turn > 0 ? projectWorldState(worldState) : null,
        turnContext: prepared.turnContext,
        diagnostics: jevDiagnostics,
        signal: parentSignal,
        deadlineAt,
      });
      if (parentSignal?.aborted) throw new ControllerAbortedError();
      Object.assign(jevDiagnostics, mergeJevDiagnostics(jevDiagnostics, phase, "before_director"));
      gateRecords = phase.records;

      const decision = shouldRunDirector(gateRecords);
      if (!decision.run && !forcedByUser) {
        // Jev answered cleanly and told us to hold: that is a deliberate skip,
        // not a degradation, so the recorded status stays "skipped".
        const skipped = { ...jevDiagnostics, status: "skipped" as const, used: true };
        const records = applyComputedGates(gateRecords, settings, { status: "ok", error: null });
        await recordTurnRun(makeRunBase("skipped", startedAt, {
          channel: "director", generationType,
          error: decision.reason ?? "Jev skipped this turn.",
          ...runLogWorldInfoPatch(worldInfoDiagnostics),
          jev: { ...skipped, gates: records, gateCount: records.length }, trace: turnTrace,
        }), userId, settings);
        return messages;
      }
    } else {
      // Fail open: without a usable Jev connection the Director runs standalone,
      // and the reason is recorded for the diagnostics view.
      jevDiagnostics.status = "degraded";
      jevDiagnostics.error = jevRun.error;
    }

    /* ---------------- Director call ---------------- */
    const proposedFilter = contextFilterDecision(gateRecords);
    // Jev may only discard a Director source it actually saw. Its context
    // switches are independent, so preserve every source hidden from Jev.
    const filterDecision = proposedFilter && {
      ...proposedFilter,
      keepHistory: proposedFilter.keepHistory || settings.jev.historyMessageLimit === 0,
      keepCharacter: proposedFilter.keepCharacter || settings.includeCharacter && !settings.jev.includeCharacter,
      keepPersona: proposedFilter.keepPersona || settings.includeUserPersona && !settings.jev.includeUserPersona,
      keepWorldInfo: proposedFilter.keepWorldInfo || settings.includeWorldInfoEntries && !settings.jev.includeWorldInfoEntries,
    };
    const keepWorldInfo = settings.includeWorldInfoEntries && (!filterDecision || filterDecision.keepWorldInfo);

    // Resolve Director-only lore/memories after filtering; reuse phase-A
    // results when Jev already fetched them so neither is queried twice.
    const needsWorldInfoFetch = keepWorldInfo && !prepared.worldInfoLoaded;
    const needsMemoriesFetch = settings.includeChatMemories && !prepared.chatMemoriesLoaded;
    if (needsWorldInfoFetch || needsMemoriesFetch) {
      const withDeferredContext = await prepareController(
        settings, messages, context, chatId, userId, generationType,
        keepWorldInfo || (jevRun.enabled && settings.jev.includeWorldInfoEntries),
        {
          worldDoc,
          chatNotes,
          preserveMemories: settings.includeChatMemories || (jevRun.enabled && settings.jev.includeChatMemories),
          chatMemories: prepared.chatMemoriesLoaded ? prepared.chatMemories : undefined,
          worldInfoContext: prepared.worldInfoLoaded ? prepared.worldInfoContext : undefined,
        },
      );
      worldInfoDiagnostics = withDeferredContext.worldInfoDiagnostics;
      prepared = withDeferredContext;
    }

    const compactHistory = wantsContextCompaction(gateRecords);
    prepared = applyContextFilter(prepared, settings, messages, context, generationType, filterDecision, compactHistory);
    const gateGuidance = directorGuidanceFromGates(gateRecords);
    if (gateGuidance) prepared.controllerMessages.splice(1, 0, { role: "system", content: gateGuidance });
    turnTrace.directorMessagesJson = jsonText(prepared.controllerMessages);
    target = await resolveTurnTarget(settings, gateRecords, userId);
    if (!target) {
      await recordTurnRun(makeRunBase("skipped", startedAt, {
        channel: "director", generationType, connectionId: settings.connectionId,
        error: "Choose a LumiWorld controller connection first.",
        ...runLogWorldInfoPatch(worldInfoDiagnostics),
        jev: jevDiagnostics.used ? { ...jevDiagnostics, gates: gateRecords } : null,
        trace: turnTrace,
      }), userId, settings);
      return messages;
    }

    emitTurnPhase(userId, chatId, "directing", `Drafting note (${target.model})…`);
    const first = await callController(userId, settings, target, prepared.controllerMessages, { signal: parentSignal, deadlineAt });
    let directive = first.directive;
    let threadLabel = first.threadLabel;
    let statePatch = first.statePatch;
    let withheldReason: string | null = null;
    turnTrace.initialDirective = directive;
    turnTrace.initialResponseJson = first.responseJson;

    /* ---------------- Phase B: one batched verification request ---------------- */
    if (jevRun.enabled) {
      emitTurnPhase(userId, chatId, "verifying", "Verifying Director note…");
      const phase = await runGatePhase("verify", {
        jevRun, settings,
        stateContext: prepared.stateContext,
        worldStateContext: projectWorldState(worldState),
        turnContext: prepared.turnContext,
        directive,
        diagnostics: jevDiagnostics,
        signal: parentSignal,
        deadlineAt,
      });
      if (parentSignal?.aborted) throw new ControllerAbortedError();
      Object.assign(jevDiagnostics, mergeJevDiagnostics(jevDiagnostics, phase, "verify_draft"));
      verifyRecords = phase.records;
      let assessment = assessVerification(verifyRecords, phase.error);
      turnTrace.verificationVerdict = assessment.verdict;
      turnTrace.verificationReason = assessment.reason;
      if (assessment.withhold) withheldReason = assessment.reason ?? "A verification fallback withheld the Director note.";
      if (assessment.repair) {
        emitTurnPhase(userId, chatId, "repairing", `Repairing note (${assessment.repair.action})…`);
        // Exactly one bounded repair attempt. The recheck can explicitly allow
        // an inconclusive note; a further repair request still withholds it.
        const repaired = await regenerateDirective(
          userId, settings, target, prepared, directive, assessment.repair, verifyRecords,
          { signal: parentSignal, deadlineAt },
        );
        jevDiagnostics.revision = {
          action: assessment.repair.action, reason: assessment.repair.reason,
          status: repaired.directive ? "revised" : "failed",
          durationMs: repaired.durationMs, error: repaired.error,
          initialDirectivePreview: makeDirectivePreview(directive) ?? "",
          revisedDirectivePreview: makeDirectivePreview(repaired.directive), unresolved: true,
          promptJson: repaired.promptJson, revisedDirective: repaired.directive,
          responseJson: repaired.responseJson,
        };
        if (repaired.directive) {
          directive = repaired.directive;
          threadLabel = repaired.threadLabel ?? threadLabel;
          statePatch = repaired.statePatch ?? statePatch;
          emitTurnPhase(userId, chatId, "verifying", "Rechecking repaired note…");
          const recheck = await runGatePhase("verify", {
            jevRun, settings,
            stateContext: prepared.stateContext,
            worldStateContext: projectWorldState(worldState),
            turnContext: prepared.turnContext,
            directive,
            diagnostics: jevDiagnostics,
            signal: parentSignal,
            deadlineAt,
          });
          if (parentSignal?.aborted) throw new ControllerAbortedError();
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
      const allRecords = applyComputedGates(
        jevDiagnostics.phases.flatMap((phase) => phase.gates),
        settings,
        { status: jevDiagnostics.status, error: jevDiagnostics.error },
      );
      await recordTurnRun(makeRunBase("skipped", startedAt, {
        channel: "director", generationType, directorDurationMs: first.durationMs,
        connectionId: target.connectionId, connectionName: target.connectionName, model: target.model,
        error: `Director note withheld: ${withheldReason}`, ...runLogWorldInfoPatch(worldInfoDiagnostics),
        jev: { ...jevDiagnostics, gates: allRecords, gateCount: allRecords.length }, trace: turnTrace,
      }), userId, settings);
      return messages;
    }

    /* ---------------- Stage derived state & one-shot note commit ---------------- */
    // The Director owns World State and Physical Space updates: whenever the
    // Director produced a structured patch or thread label (and the note was
    // not withheld), always commit it regardless of Jev's verification verdict.
    // Jev's own supplemental state gates only apply when Jev verified clean.
    // Deferred to GENERATION_ENDED so cancelled, failed, or superseded
    // generations cannot move the world.
    const effectiveStatePatch: DirectorStatePatch | null = statePatch && !settings.spatialTrackingEnabled
      ? (() => {
        const { space: _dropped, ...rest } = statePatch;
        return Object.keys(rest).length ? (rest as DirectorStatePatch) : null;
      })()
      : statePatch;

    const hasDirectorWorldUpdate = Boolean(effectiveStatePatch || threadLabel);
    const jevVerifiedClean = !jevRun.enabled || turnTrace.verificationVerdict === "clean";
    const canCommitWorldState = Boolean(
      settings.worldStateEnabled && chatId && (hasDirectorWorldUpdate || jevVerifiedClean),
    );
    const shouldUpdateNotes = Boolean(
      chatId && (chatNotes.oneShotNote.trim() || chatNotes.forceNextTurn || chatNotes.turnsSinceDirector > 0),
    );
    let committedState: WorldState | null = null;
    if (canCommitWorldState) {
      committedState = commitWorldState(worldState, jevVerifiedClean ? verifyRecords : [], threadLabel, {
        gateRecords: jevVerifiedClean ? gateRecords : [],
        directorPatch: effectiveStatePatch,
        activeCharacterName: prepared.characterName,
        jevUsed: jevRun.enabled && jevVerifiedClean,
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
          incrementCadence: false,
        });
        if (canCommitWorldState) turnTrace.worldStateOutcome = "pending";
      } else if (canCommitWorldState) {
        // A generation that was superseded during Jev work, or one whose start
        // event was unavailable, must never commit under another generation's ID.
        spindle.log.warn("LumiWorld skipped a scene-state commit because its generation could not be matched.");
        turnTrace.worldStateOutcome = "discarded";
      }
    }

    const allRecords = applyComputedGates(
      jevDiagnostics.phases.flatMap((phase) => phase.gates),
      settings,
      { status: jevDiagnostics.status, error: jevDiagnostics.error },
    );
    turnTrace.finalDirective = directive;
    turnTrace.directiveDisposition = "injected";
    const spatialSnapshot = committedState ?? (
      settings.worldStateEnabled && settings.spatialTrackingEnabled && effectiveStatePatch?.space
        ? applyWorldStatePatch(worldState, { spatialPatch: effectiveStatePatch.space }, worldState.turn)
        : worldState
    );
    const spatialBlock = settings.worldStateEnabled && settings.spatialTrackingEnabled && settings.injectSpatialInDirectorBlock
      ? projectSpatialState(spatialSnapshot)
      : null;
    const injected: LlmMessageDTO = { role: settings.injectionRole, content: buildInjectedDirective(directive, spatialBlock) };
    const { messages: nextMessages, insertedIndex } = insertInjectedDirective(messages, injected, settings);
    await recordTurnRun(makeRunBase("success", startedAt, {
      channel: "director", generationType, directorDurationMs: first.durationMs,
      connectionId: target.connectionId, connectionName: target.connectionName, model: target.model,
      directivePreview: makeDirectivePreview(directive),
      injectionPosition: settings.injectionPosition,
      injectionIndex: insertedIndex,
      ...runLogWorldInfoPatch(worldInfoDiagnostics),
      jev: settings.jev.enabled || jevDiagnostics.used
        ? { ...jevDiagnostics, gates: allRecords, gateCount: allRecords.length }
        : null,
      trace: turnTrace,
    }), userId, settings);
    return { messages: nextMessages, breakdown: [{ messageIndex: insertedIndex, name: BREAKDOWN_NAME }] };
  } catch (error) {
    const isAborted = error instanceof ControllerAbortedError || parentSignal?.aborted === true;
    const isTimeout = error instanceof ControllerTimeoutError;
    const isEmptyDirective = error instanceof EmptyControllerDirectiveError;
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof EmptyControllerDirectiveError) turnTrace.initialResponseJson = error.responseJson;
    const recordedGates = jevDiagnostics.used
      ? applyComputedGates(
        jevDiagnostics.phases.flatMap((phase) => phase.gates),
        settings,
        { status: jevDiagnostics.status, error: jevDiagnostics.error },
      )
      : [];
    await recordTurnRun(makeRunBase(isTimeout ? "timeout" : (isEmptyDirective || isAborted) ? "skipped" : "error", startedAt, {
      channel: "director", generationType,
      connectionId: target?.connectionId ?? settings.connectionId,
      connectionName: target?.connectionName, model: target?.model,
      error: message, ...runLogWorldInfoPatch(worldInfoDiagnostics),
      jev: jevDiagnostics.used
        ? { ...jevDiagnostics, gates: recordedGates, gateCount: recordedGates.length }
        : null,
      trace: turnTrace,
    }), userId, settings);
    if (!isAborted) spindle.log.warn(`LumiWorld interceptor skipped injection: ${message}`);
    return messages;
  } finally {
    emitTurnPhase(userId, chatId, "idle");
    directorBusy.release(busyKey);
  }
}

/**
 * Builds the repair prompt and runs the single allowed regeneration.
 *
 * Returns null when the repair itself fails; the caller then withholds the note.
 */
async function regenerateDirective(
  userId: string | null,
  settings: LumiWorldSettings,
  target: ControllerTarget,
  prepared: PreparedController,
  originalDirective: string,
  repair: { action: string; reason: string },
  records: JevGateRecord[],
  options: { signal?: AbortSignal; deadlineAt?: number | null } = {},
): Promise<{
  directive: string | null;
  threadLabel: string | null;
  statePatch: DirectorStatePatch | null;
  durationMs: number;
  error: string | null;
  promptJson: string | null;
  responseJson: string | null;
}> {
  const violated = records
    .filter((record) => ["player_agency", "user_intent_arbitration", "continuity_guard", "duplicate_suppression", "intensity_boundary", "director_verification"].includes(record.gateId)
      && (record.usedFallback || ["violation", "repeats", "near_duplicate", "out_of_range", "follows_world", true].includes(record.value as string | boolean)))
    .map((record) => record.usedFallback
      ? `- ${record.label}: inconclusive; Jev could not confirm this check${record.confidence != null ? ` (confidence ${record.confidence.toFixed(2)})` : ""}`
      : `- ${record.label}: ${String(record.value)}`)
    .join("\n");
  const repairMessages: LlmMessageLike[] = [
    ...prepared.controllerMessages,
    {
      role: "user",
      content: [
        "Revise this complete original Director note:",
        `<draft_directive>\n${originalDirective}\n</draft_directive>`,
        `Repair it with this action: ${repair.action}.`,
        repair.reason,
        violated ? `Blocking or inconclusive checks:\n${violated}` : "",
        "An inconclusive check is not a confirmed violation. Make the scene timing and the player's completed action unambiguous while keeping sound parts of the draft.",
        "Preserve unaffected beats. Preserve the actor, target, objects, and completed outcome in the latest player chat action exactly. Do not redirect a finished action or decide the player's next action.",
        "Return only the corrected directive, preferably as JSON with director_note and an optional specific thread_label. There is no LumiWorld output length limit.",
      ].filter(Boolean).join("\n"),
    },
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
      responseJson: repaired.responseJson,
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
      responseJson: error instanceof EmptyControllerDirectiveError ? error.responseJson : null,
    };
  }
}

/**
 * Drawer smoke test for the Jev connection.
 *
 * Sends one tiny Noul question with a fixed, chat-free state so the test costs
 * almost nothing and never transmits the user's conversation.
 */
async function runJevTest(userId: string | null, patch?: Partial<LumiWorldSettings>): Promise<void> {
  const baseSettings = await loadSettings(userId);
  const settings = normalizeSettings({ ...baseSettings, ...patch });
  const startedAt = Date.now();
  // Testing is available independently of the feature's on/off switch.
  const jevRun = await prepareJev({ ...settings, jev: { ...settings.jev, enabled: true } }, userId);
  if (!jevRun.enabled || !jevRun.config || !jevRun.evaluate) {
    send({ type: "jev_test_result", ok: false, error: jevRun.error ?? "The Decision connection is unavailable." }, userId ?? undefined);
    return;
  }
  const smoke = buildJevSmokeRequest();
  const outcome = await callJev({ config: jevRun.config, state: smoke.state, questions: smoke.questions,
    evaluate: jevRun.evaluate, userId: userId ?? undefined,
    timeoutMs: settings.jev.timeoutMs, budgetMs: MAX_JEV_PHASE_MS });
  if (!outcome.ok || !outcome.response) {
    send({ type: "jev_test_result", ok: false, error: outcome.error ?? "The Decision model did not answer." }, userId ?? undefined);
    return;
  }
  const answer = outcome.response.answers.connectivity;
  if (!answer || answer.type !== "noul") {
    send({ type: "jev_test_result", ok: false, error: "The Decision model did not answer the test question." }, userId ?? undefined);
    return;
  }
  send({ type: "jev_test_result", ok: true, latencyMs: Date.now() - startedAt,
    model: outcome.response.model ?? (jevRun.config.model.trim() || jevRun.connection?.model || "Unknown model"),
    provider: jevRun.connection?.provider ?? "Decision connection",
    answer: answer.noul >= 0.5 ? "yes" : "no", confidence: Math.max(answer.noul, 1 - answer.noul) }, userId ?? undefined);
}

function tryRegisterInterceptor(): void {
  if (interceptorRegistered) return;
  if (!permissionHas("interceptor")) return;
  spindle.registerInterceptor(handleInterceptor, INTERCEPTOR_PRIORITY);
  interceptorRegistered = true;
  spindle.log.info("LumiWorld interceptor registered.");
}

async function runControllerTest(userId: string | null, patch?: Partial<LumiWorldSettings>): Promise<void> {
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
    const snapshot = formatPromptForController(
      [
        { role: "system", content: "You are running a short LumiWorld controller smoke test." },
        { role: "user", content: "The player opens an ancient observatory door during a storm. Decide how the world reacts." },
      ],
      settings.maxInputChars,
    );
    const controllerMessages = buildControllerMessages(settings, snapshot, {
      generationType: "normal",
      chatId: "lumiworld-test",
      connectionId: target.connectionId,
    });
    const { directive, durationMs } = await callController(userId, settings, target, controllerMessages);
    await recordRun(
      makeRunBase("test_success", startedAt, {
        channel: "director",
        generationType: "test",
        durationMs,
        connectionId: target.connectionId,
        connectionName: target.connectionName,
        model: target.model,
        directivePreview: makeDirectivePreview(directive),
      }),
      userId,
      settings,
    );
    send({
      type: "test_result",
      ok: true,
      directive,
      durationMs,
      model: target.model,
      connectionName: target.connectionName,
    }, userId ?? undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordRun(
      makeRunBase(error instanceof ControllerTimeoutError ? "timeout" : "test_error", startedAt, {
        channel: "director",
        generationType: "test",
        connectionId: target.connectionId,
        connectionName: target.connectionName,
        model: target.model,
        error: message,
      }),
      userId,
      settings,
    );
    send({ type: "test_result", ok: false, error: message }, userId ?? undefined);
  }
}

tryRegisterInterceptor();

permissionsApi()?.onChanged?.(({ permission, granted }: { permission: string; granted: boolean }) => {
  if (permission === "interceptor" && granted) tryRegisterInterceptor();
  void pushState(lastFrontendUserId);
});

(spindle as any).on?.("DECISION_CONNECTION_CHANGED", (_payload: unknown, eventUserId?: string) => {
  // Refresh only the affected account's drawer metadata.
  if (eventUserId) void pushState(eventUserId);
});

(spindle as any).on?.("GENERATION_STARTED", (payload: unknown, eventUserId?: string) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId) return;
  const chatKey = generationChatKey(userId, chatId);
  const previous = activeGenerationIds.get(chatKey);
  if (previous && previous !== generationId) {
    const previousKey = generationCommitKey(userId, chatId, previous);
    const hadPendingState = Boolean(pendingCommits.get(previousKey)?.nextState);
    pendingCommits.delete(previousKey);
    generationSpatialContexts.delete(previousKey);
    const previousRunId = generationRunIds.get(previousKey);
    generationRunIds.delete(previousKey);
    if (previousRunId) void patchRunTrace(userId, previousRunId, {
      generationOutcome: "superseded", worldStateOutcome: hadPendingState ? "discarded" : "not_used",
    });
  }
  activeGenerationIds.set(chatKey, generationId);
  activeUserChats.set(userId, chatId);
});

/**
 * Flushes a staged scene-state commit once the reply has actually landed.
 *
 * `GENERATION_ENDED` carries an `error` field when the generation failed, so a
 * failed turn is dropped rather than advancing the world.
 */
/**
 * Optional asynchronous post-reply physical-space reconciliation.
 * Runs after `GENERATION_ENDED` so it adds zero latency to replies, respects
 * all manual locks, and discards itself if a newer generation starts first.
 */
async function runBackgroundSpatialSync(options: {
  userId: string;
  chatId: string;
  generationId: string;
  messageId: string | null;
  swipeId: number;
  assistantReply: string;
  spatialContext: PendingSpatialContext | null;
}): Promise<void> {
  const { userId, chatId, generationId, messageId, swipeId, assistantReply, spatialContext } = options;
  if (!permissionHas("generation")) return;
  const settings = await loadSettings(userId);
  if (!settings.worldStateEnabled || !settings.spatialTrackingEnabled || !settings.backgroundSpatialSync) return;

  const connection = await getConnection(settings.connectionId, userId);
  const target = resolveControllerTarget(settings, connection);
  if (!target.ok) return;

  const lockKey = directorBusyKey(userId, chatId);
  if (!spatialSyncBusy.acquire(lockKey)) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKGROUND_SPATIAL_SYNC_TIMEOUT_MS);
  try {
    const beforeDoc = await loadWorldStateDocument(storageApi(), chatId, userId, true);
    const messages = buildBackgroundSpatialSyncMessages({
      previousSpatialSummary: projectSpatialState(beforeDoc.state),
      location: beforeDoc.state.location,
      latestPlayerAction: spatialContext?.latestPlayerAction ?? null,
      assistantReply,
      userName: spatialContext?.userName || "User",
      characterName: spatialContext?.characterName || "Character",
    });
    const response = await (spindle.generate.raw as unknown as (input: unknown) => Promise<any>)({
      provider: target.provider,
      model: target.model,
      connection_id: target.connectionId,
      userId,
      messages,
      parameters: { temperature: 0.1 },
      reasoning: { source: "off" },
      signal: controller.signal,
    });

    // If a newer generation has already started for this chat, do not overwrite it.
    const activeGen = activeGenerationIds.get(generationChatKey(userId, chatId));
    if (activeGen && activeGen !== generationId) return;

    const spatialPatch = parseSpatialPatchFromResponse(response);
    if (!spatialPatch) return;

    const latestDoc = await loadWorldStateDocument(storageApi(), chatId, userId, true);
    const nextSpace = applySpatialPatch(
      latestDoc.state.space,
      spatialPatch,
      latestDoc.state.turn,
      Boolean(latestDoc.state.lockedFields.space),
    );
    const nextState: WorldState = { ...latestDoc.state, space: nextSpace, updatedAt: Date.now() };
    const updatedDoc = messageId
      ? recordWorldStateCheckpoint(latestDoc, {
        messageId,
        swipeId,
        parentMessageId: spatialContext?.parentMessageId ?? null,
        state: nextState,
        committedAt: Date.now(),
      })
      : { ...latestDoc, state: nextState };
    await saveWorldStateDocument(storageApi(), chatId, updatedDoc, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: updatedDoc.state,
      checkpointCount: updatedDoc.checkpoints.length,
    }, userId);
  } catch (error) {
    spindle.log.warn(`LumiWorld background spatial sync skipped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    clearTimeout(timer);
    spatialSyncBusy.release(lockKey);
  }
}

(spindle as any).on?.("GENERATION_ENDED", (payload: unknown, eventUserId?: string) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId) return;
  const chatKey = generationChatKey(userId, chatId);
  if (activeGenerationIds.get(chatKey) === generationId) activeGenerationIds.delete(chatKey);
  const commitKey = generationCommitKey(userId, chatId, generationId);
  const pending = pendingCommits.get(commitKey);
  pendingCommits.delete(commitKey);
  const spatialContext = generationSpatialContexts.get(commitKey) ?? null;
  generationSpatialContexts.delete(commitKey);
  const runId = generationRunIds.get(commitKey);
  generationRunIds.delete(commitKey);

  const event = payload as { error?: unknown; content?: unknown; messageId?: unknown; swipeId?: unknown; swipe_id?: unknown };
  const failed = !!event.error;
  const replyText = typeof event.content === "string" ? event.content : null;
  const messageId = typeof event.messageId === "string" && event.messageId.trim() ? event.messageId.trim() : null;
  const swipeId = Number.isFinite(Number(event.swipeId ?? event.swipe_id))
    ? Math.max(0, Math.floor(Number(event.swipeId ?? event.swipe_id)))
    : 0;
  const hasWorldCommit = Boolean(pending?.nextState && pending?.doc);
  const patch: Partial<TurnTrace> = {
    generationOutcome: failed ? "failed" : "completed",
    generationError: failed ? String(event.error) : null,
    finalReply: replyText,
    messageId,
    worldStateOutcome: hasWorldCommit ? (failed ? "discarded" : "saved") : "not_used",
  };
  if (failed) {
    if (runId) void patchRunTrace(userId, runId, patch);
    return;
  }

  const triggerBackgroundSync = () => {
    if (replyText && replyText.trim()) {
      void runBackgroundSpatialSync({
        userId,
        chatId,
        generationId,
        messageId,
        swipeId,
        assistantReply: replyText,
        spatialContext,
      });
    }
  };

  if (!pending) {
    if (runId) void patchRunTrace(userId, runId, patch);
    triggerBackgroundSync();
    return;
  }

  const tasks: Promise<unknown>[] = [];
  if (hasWorldCommit && pending.doc && pending.nextState) {
    const updatedDoc = messageId
      ? recordWorldStateCheckpoint(pending.doc, {
        messageId,
        swipeId,
        parentMessageId: pending.parentMessageId,
        state: pending.nextState,
        committedAt: Date.now(),
      })
      : { ...pending.doc, state: pending.nextState };
    tasks.push(
      saveWorldStateDocument(storageApi(), pending.chatId, updatedDoc, pending.userId).then(() => {
        send({
          type: "world_state_updated",
          chatId: pending.chatId,
          worldState: updatedDoc.state,
          checkpointCount: updatedDoc.checkpoints.length,
        }, pending.userId);
      }),
    );
  }
  if (pending.consumeOneShot || pending.consumeForce || pending.resetCadence || pending.incrementCadence) {
    tasks.push(
      loadChatNotes(pending.chatId, pending.userId).then(async (notes) => {
        const notePatch: Partial<ChatNotesState> = {};
        if (pending.consumeOneShot) notePatch.oneShotNote = "";
        if (pending.consumeForce) notePatch.forceNextTurn = false;
        if (pending.resetCadence) notePatch.turnsSinceDirector = 0;
        else if (pending.incrementCadence) notePatch.turnsSinceDirector = notes.turnsSinceDirector + 1;
        const saved = await saveChatNotes(pending.chatId, notePatch, pending.userId);
        send({ type: "chat_notes_updated", chatId: pending.chatId, chatNotes: saved }, pending.userId);
      }),
    );
  }

  void Promise.all(tasks)
    .then(() => {
      if (runId) return patchRunTrace(userId, runId, patch);
    })
    .then(() => triggerBackgroundSync())
    .catch((error: unknown) => {
      spindle.log.warn(`LumiWorld could not commit post-generation state: ${error instanceof Error ? error.message : String(error)}`);
      if (runId) void patchRunTrace(userId, runId, { ...patch, worldStateOutcome: hasWorldCommit ? "save_failed" : "not_used" });
    });
});

/** A stopped generation never produced a reply, so its staged commit is discarded. */
(spindle as any).on?.("GENERATION_STOPPED", (payload: unknown, eventUserId?: string) => {
  const chatId = extractChatId(payload);
  const generationId = extractGenerationId(payload);
  const userId = resolveUserId(chatId, eventUserId);
  if (!chatId || !generationId || !userId) return;
  const chatKey = generationChatKey(userId, chatId);
  if (activeGenerationIds.get(chatKey) === generationId) activeGenerationIds.delete(chatKey);
  const commitKey = generationCommitKey(userId, chatId, generationId);
  const pending = pendingCommits.get(commitKey);
  const hadPendingState = Boolean(pending?.nextState);
  pendingCommits.delete(commitKey);
  generationSpatialContexts.delete(commitKey);
  const runId = generationRunIds.get(commitKey);
  generationRunIds.delete(commitKey);
  if (runId) void patchRunTrace(userId, runId, {
    generationOutcome: "stopped",
    finalReply: typeof (payload as { content?: unknown }).content === "string" ? (payload as { content: string }).content : null,
    worldStateOutcome: hadPendingState ? "discarded" : "not_used",
  });
});

(spindle as any).on?.("MESSAGE_SWIPED", (payload: unknown, eventUserId?: string) => {
  const userId = eventUserId || lastFrontendUserId;
  const chatId = extractChatId(payload);
  if (!userId || !chatId || !payload || typeof payload !== "object") return;
  const event = payload as {
    action?: "added" | "updated" | "deleted" | "navigated";
    swipeId?: unknown;
    message?: { id?: unknown; swipe_id?: unknown };
  };
  const messageId = typeof event.message?.id === "string" ? event.message.id.trim() : "";
  const action = event.action;
  if (!messageId || !action || !["added", "updated", "deleted", "navigated"].includes(action)) return;
  const swipeId = Number.isFinite(Number(event.swipeId)) ? Math.max(0, Math.floor(Number(event.swipeId))) : 0;
  const activeSwipeId = Number.isFinite(Number(event.message?.swipe_id))
    ? Math.max(0, Math.floor(Number(event.message?.swipe_id)))
    : swipeId;

  void loadWorldStateDocument(storageApi(), chatId, userId, true).then(async (doc) => {
    const synced = syncWorldStateForSwipe(doc, messageId, swipeId, action, activeSwipeId);
    if (synced === doc) return;
    await saveWorldStateDocument(storageApi(), chatId, synced, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: synced.state,
      checkpointCount: synced.checkpoints.length,
    }, userId);
  }).catch(() => {});
});

(spindle as any).on?.("MESSAGE_DELETED", (payload: unknown, eventUserId?: string) => {
  const userId = eventUserId || lastFrontendUserId;
  const chatId = extractChatId(payload);
  if (!userId || !chatId || !payload || typeof payload !== "object") return;
  const obj = payload as Record<string, unknown>;
  const ids: string[] = [];
  for (const key of ["messageId", "message_id"]) {
    if (typeof obj[key] === "string" && (obj[key] as string).trim()) ids.push((obj[key] as string).trim());
  }
  if (obj.message && typeof obj.message === "object" && typeof (obj.message as { id?: unknown }).id === "string") {
    ids.push(String((obj.message as { id: string }).id).trim());
  }
  for (const key of ["messageIds", "message_ids"]) {
    if (Array.isArray(obj[key])) {
      for (const id of obj[key] as unknown[]) {
        if (typeof id === "string" && id.trim()) ids.push(id.trim());
      }
    }
  }
  if (ids.length === 0) return;

  void loadWorldStateDocument(storageApi(), chatId, userId, true).then(async (doc) => {
    const rolled = rollbackWorldStateForDeletedMessages(doc, ids);
    if (rolled === doc) return;
    await saveWorldStateDocument(storageApi(), chatId, rolled, userId);
    send({
      type: "world_state_updated",
      chatId,
      worldState: rolled.state,
      checkpointCount: rolled.checkpoints.length,
    }, userId);
  }).catch(() => {});
});

(spindle as any).on?.("CHAT_FORKED", (payload: unknown, eventUserId?: string) => {
  const userId = eventUserId || lastFrontendUserId;
  if (!userId || !payload || typeof payload !== "object") return;
  const obj = payload as { sourceChatId?: unknown; forkedChatId?: unknown; forkedAtMessageId?: unknown };
  const sourceChatId = typeof obj.sourceChatId === "string" ? obj.sourceChatId.trim() : "";
  const forkedChatId = typeof obj.forkedChatId === "string" ? obj.forkedChatId.trim() : "";
  const forkedAtMessageId = typeof obj.forkedAtMessageId === "string" ? obj.forkedAtMessageId.trim() : null;
  if (!sourceChatId || !forkedChatId) return;

  void Promise.all([
    loadWorldStateDocument(storageApi(), sourceChatId, userId, true),
    loadChatNotes(sourceChatId, userId),
  ]).then(async ([sourceDoc, sourceNotes]) => {
    const forkedDoc = forkWorldStateDocument(sourceDoc, forkedAtMessageId);
    await saveWorldStateDocument(storageApi(), forkedChatId, forkedDoc, userId);
    if (sourceNotes.chatNotes.trim()) {
      await saveChatNotes(forkedChatId, {
        chatNotes: sourceNotes.chatNotes,
        oneShotNote: "",
        forceNextTurn: false,
        turnsSinceDirector: 0,
      }, userId);
    }
  }).catch((error: unknown) => {
    spindle.log.warn(`LumiWorld could not copy forked chat state: ${error instanceof Error ? error.message : String(error)}`);
  });
});

(spindle as any).on?.("CHAT_SWITCHED", (payload: unknown, eventUserId?: string) => {
  const userId = eventUserId || lastFrontendUserId;
  if (!userId) return;
  const chatId = extractChatId(payload);
  activeUserChats.set(userId, chatId);
  rememberChatUser(chatId, userId);
  void pushState(userId, chatId);
});

(spindle as any).on?.("USER_LOGGED_OUT", (payload: unknown, eventUserId?: string) => {
  const loggedOutUserId = extractContextUserId(payload)
    ?? (typeof eventUserId === "string" && eventUserId.trim() ? eventUserId.trim() : null);
  if (!loggedOutUserId) return;
  if (lastFrontendUserId === loggedOutUserId) lastFrontendUserId = null;
});

/* ------------------------------------------------------------------ *
 * Command Palette integration (free tier)
 * ------------------------------------------------------------------ */

function registerCommands(): void {
  const commands = (spindle as any).commands;
  if (!commands || typeof commands.register !== "function") return;
  try {
    commands.register([
      {
        id: "lumiworld.oneshot_note",
        label: "LumiWorld: Steer next reply (one-shot note)",
        description: "Add private guidance for LumiWorld's next Director note in this chat; clears automatically after the reply lands.",
        keywords: ["lumiworld", "director", "note", "steer", "one-shot"],
        scope: "chat",
      },
      {
        id: "lumiworld.force_next",
        label: "LumiWorld: Direct next reply (force run)",
        description: "Toggle forcing the Director on the very next reply in this chat, bypassing cadence and Jev smart skipping.",
        keywords: ["lumiworld", "director", "force", "next", "cadence"],
        scope: "chat",
      },
      {
        id: "lumiworld.toggle_director",
        label: "LumiWorld: Toggle Director on/off",
        description: "Enable or disable automatic LumiWorld Director notes.",
        keywords: ["lumiworld", "director", "toggle", "enable", "disable"],
        scope: "global",
      },
      {
        id: "lumiworld.reset_world_state",
        label: "LumiWorld: Reset scene state for this chat",
        description: "Clear the saved World State ledger and checkpoints for the active chat.",
        keywords: ["lumiworld", "world", "scene", "state", "reset"],
        scope: "chat",
      },
    ]);

    commands.onInvoked?.(async (commandId: string, ctx: { chatId?: string | null; userId?: string | null } = {}) => {
      const chatId = extractChatId(ctx) ?? (lastFrontendUserId ? (activeUserChats.get(lastFrontendUserId) ?? null) : null);
      const userId = resolveUserId(chatId, extractContextUserId(ctx));
      if (!userId) return;
      const toast = (spindle as any).toast;
      const promptApi = (spindle as any).prompt;
      const modalApi = (spindle as any).modal;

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
          userId,
        });
        if (!result || result.cancelled) return;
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
        const confirm = modalApi?.confirm
          ? await modalApi.confirm({
            title: "Reset Scene State",
            message: "Clear LumiWorld's saved location, tension, danger, cast, threads, hooks, pressures, relationships, and checkpoints for this chat?",
            variant: "danger",
            confirmLabel: "Reset",
            userId,
          })
          : { confirmed: true };
        if (!confirm?.confirmed) return;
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

permissionsApi()?.onDenied?.(({ permission, operation }: { permission: string; operation: string }) => {
  spindle.log.warn(`LumiWorld permission denied for ${operation}: ${permission}`);
});

spindle.onFrontendMessage(async (raw, userId) => {
  lastFrontendUserId = userId;
  const message = raw as FrontendToBackend;
  if ("chatId" in message) {
    const incomingChatId = typeof message.chatId === "string" && message.chatId.trim() ? message.chatId.trim() : null;
    if (message.chatId !== undefined) activeUserChats.set(userId, incomingChatId);
    rememberChatUser(incomingChatId, userId);
  }
  try {
    await ensureFolders(userId);
    switch (message.type) {
      case "ready":
      case "refresh_state":
        await pushState(userId, message.chatId !== undefined ? (message.chatId ?? null) : undefined);
        break;
      case "save_settings":
        try {
          const settings = await saveSettings(message.settings, userId);
          send({ type: "settings_saved", revision: message.revision, settings }, userId);
          await pushState(userId);
        } catch (error) {
          send({ type: "settings_save_error", revision: message.revision,
            message: error instanceof Error ? error.message : String(error) }, userId);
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
        const updatedDoc: WorldStateDocument = { ...doc, state: nextState };
        await saveWorldStateDocument(storageApi(), message.chatId, updatedDoc, userId);
        send({
          type: "world_state_updated",
          chatId: message.chatId,
          worldState: updatedDoc.state,
          checkpointCount: updatedDoc.checkpoints.length,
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
          checkpointCount: 0,
        }, userId);
        break;
      }
      case "apply_jev_preset": {
        const current = await loadSettings(userId);
        const nextJev = applyJevPreset(current.jev, message.presetId as JevPresetId);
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
