import { beforeEach, describe, expect, test } from "bun:test";
import { DEFAULT_SETTINGS, type JevSettings, type LumiWorldSettings } from "./shared";
import type { BackendToFrontend, FrontendToBackend } from "./types";

type Interceptor = (messages: any[], context: unknown) => Promise<any>;
type MessageHandler = (message: FrontendToBackend, userId: string) => Promise<void>;

const baseSettings: LumiWorldSettings = {
  ...DEFAULT_SETTINGS,
  enabled: true,
  connectionId: "director-connection",
  includeCharacter: false,
  includeUserPersona: false,
};

/** Jev switched on with a saved Decision connection. */
function jevSettings(patch: Partial<JevSettings> = {}): JevSettings {
  return { ...DEFAULT_SETTINGS.jev, enabled: true, connectionId: null, model: "", gatePolicy: {}, ...patch };
}

const stored = new Map<string, unknown>([
  ["global/settings.json", {
    ...baseSettings,
    worldAgent: { enabled: true, injectState: true, connectionId: "old-world" },
  }],
  ["global/runs.json", [
    { id: "old-world-run", timestamp: 1, status: "success", channel: "world_agent", worldAgentDay: 4, legacyDetail: "keep" },
  ]],
]);
const defaultDecisionProfile = { id: "decision-default", name: "Story decisions", provider: "openrouter",
  model: "~typesafe/jev-latest", is_default: true, has_api_key: true,
  api_url: "https://provider.example", default_parameters: {}, metadata: { private: "DO_NOT_FORWARD_METADATA" },
  created_at: 1, updated_at: 1 };
let decisionProfiles = [{ ...defaultDecisionProfile }];
const deniedPermissions = new Set<string>();
const decisionCalls: any[] = [];
const modelCalls: Array<{ id: string; userId?: string }> = [];
function resetDecisions(): void {
  decisionProfiles = [{ ...defaultDecisionProfile }];
  decisionShouldThrow = false;
  deniedPermissions.clear();
  decisionCalls.length = 0;
  modelCalls.length = 0;
  decisionUsers = [];
  (globalThis as any).spindle.host.capabilities["decisions-v1"] = 1;
}
const sent: BackendToFrontend[] = [];
let interceptor: Interceptor | null = null;
let messageHandler: MessageHandler | null = null;
let generations = 0;
let failNextDirectorCall = false;
let rpcPublications = 0;
let failNextSettingsSave = false;
/** Every Jev question map the extension sent, one entry per request. */
const jevRequests: Array<Record<string, { type: string }>> = [];
const jevStates: unknown[] = [];
let jevAnswerFor: (gateId: string) => unknown | undefined = () => undefined;
let decisionShouldThrow = false;
let worldInfoFetches = 0;
/** What each host call was scoped to, for verifying the resolved user. */
let decisionUsers: Array<string | undefined> = [];
let generateUsers: Array<string | undefined> = [];
const generatedModels: string[] = [];
const generatedMessages: any[][] = [];
let activePersona: any = null;
let activeCharacter: any = null;
/** Host lifecycle events the extension subscribed to. */
const eventHandlers = new Map<string, (payload: unknown, userId?: string) => void>();
function emitEvent(name: string, payload: unknown, userId?: string): void {
  eventHandlers.get(name)?.(payload, userId);
}
function beginGeneration(chatId: string, generationId: string, userId = "user-jev"): void {
  emitEvent("GENERATION_STARTED", { chatId, generationId }, userId);
}
let worldInfoEntryFetches = 0;

/** Native host responses contain every requested answer and complete probability maps. */
function jevAnswerBody(questions: Record<string, { type: string; criteria?: any }>): string {
  const answers: Record<string, unknown> = {};
  for (const [gateId, question] of Object.entries(questions)) {
    const override = jevAnswerFor(gateId) as any;
    if (question.type === "noul") {
      answers[gateId] = override ?? { type: "noul", noul: gateId === "player_agency" ? 0.02 : 0.95 };
      continue;
    }
    const keys = question.type === "choice" ? Object.keys(question.criteria)
      : question.criteria.map((_description: unknown, index: number) => String(index));
    const value = question.type === "choice" ? override?.choice ?? keys[0] : override?.score ?? 2;
    const selected = question.type === "choice" ? String(value) : String(Math.round(value));
    const reported = override?.probabilities ?? { [selected]: 1 };
    const missing = keys.filter((key: string) => !(key in reported));
    const sum = keys.reduce((total: number, key: string) => total + (reported[key] ?? 0), 0);
    const probabilities = Object.fromEntries(keys.map((key: string) => [key,
      key in reported ? reported[key] : missing.length ? (1 - sum) / missing.length : 0]));
    expect(Object.keys(probabilities)).toEqual(keys);
    expect(Object.values(probabilities).reduce((total, probability) => total + Number(probability), 0)).toBeCloseTo(1, 5);
    const common = { type: question.type, probabilities, confidence: override?.confidence ?? 0.95 };
    answers[gateId] = question.type === "choice" ? { ...common, choice: value }
      : { ...common, score: value, legend: Object.fromEntries(question.criteria.map((description: unknown, index: number) => [String(index), description])) };
  }
  return JSON.stringify({ model: "jev-1.13.0", answers, usage: { input_tokens: 120, output_tokens: 12 } });
}

/** Answers just enough for a clean, fully verified Jev turn. */
function answerCleanTurn(): void {
  jevAnswerFor = (gateId) => {
    switch (gateId) {
      case "smart_trigger": return { type: "noul", noul: 0.95 };
      case "context_filter": return { type: "choice", choice: "all", probabilities: { all: 0.9, history_only: 0.1 }, confidence: 0.9 };
      case "model_route": return { type: "choice", choice: "cheap", probabilities: { cheap: 0.9, strong: 0.1 }, confidence: 0.9 };
      case "director_verification": return { type: "choice", choice: "clean", probabilities: { clean: 0.95, violation: 0.05 }, confidence: 0.95 };
      case "player_agency": return { type: "noul", noul: 0.02 };
      case "duplicate_suppression": return { type: "choice", choice: "new", probabilities: { new: 0.9, repeats: 0.05, near_duplicate: 0.05 }, confidence: 0.9 };
      case "continuity_guard": return { type: "choice", choice: "consistent", probabilities: { consistent: 0.9, violation: 0.05, uncertain: 0.05 }, confidence: 0.9 };
      case "intensity_boundary": return { type: "choice", choice: "within_range", probabilities: { within_range: 0.9, borderline: 0.05, out_of_range: 0.05 }, confidence: 0.9 };
      case "repair_strategy": return { type: "choice", choice: "accept", probabilities: { accept: 0.9, full_retry: 0.1 }, confidence: 0.9 };
      case "scene_state_tracking": return { type: "noul", noul: 0.9 };
      case "scene_state_diff": return { type: "score", score: 3, legend: {}, probabilities: { "3": 0.9 }, confidence: 0.9 };
      default: return undefined;
    }
  };
}

const jevMessages = [{ role: "user", content: "I open the observatory door.", __isChatHistory: true }];

/** Runs one Director turn, after making sure the acting user is known. */
async function runJevTurn(chatId = "chat-jev"): Promise<any> {
  await messageHandler!({ type: "refresh_state", chatId }, "user-jev");
  return interceptor!(jevMessages, { chatId, generationType: "normal" });
}

function directorRuns(result: any): boolean {
  return Array.isArray(result?.breakdown) && result.breakdown[0]?.name === "LumiWorld Director";
}

function latestRun(): any {
  return (stored.get("global/runs.json") as any[])[0];
}

(globalThis as any).spindle = {
  userStorage: {
    mkdir: async () => {},
    getJson: async (path: string, options: { fallback: unknown }) => stored.has(path) ? structuredClone(stored.get(path)) : options.fallback,
    setJson: async (path: string, value: unknown) => {
      if (path === "global/settings.json" && failNextSettingsSave) {
        failNextSettingsSave = false;
        throw new Error("storage unavailable");
      }
      stored.set(path, structuredClone(value));
    },
  },
  host: { capabilities: { "decisions-v1": 1 } },
  decisions: {
    listConnections: async (options?: { userId?: string }) => { decisionUsers.push(options?.userId); return decisionProfiles; },
    getConnection: async (id: string, options?: { userId?: string }) => {
      decisionUsers.push(options?.userId); return decisionProfiles.find((profile) => profile.id === id) ?? null;
    },
    getModels: async (id: string, options?: { userId?: string }) => {
      modelCalls.push({ id, userId: options?.userId });
      if (!decisionProfiles.some((profile) => profile.id === id)) throw new Error("Decision connection not found");
      return [{ id: "~typesafe/jev-latest", label: "Jev latest", protocol: "supported" },
        { id: "together/tev1", label: "Unsupported", protocol: "unsupported" }];
    },
    evaluate: async (input: any) => {
      decisionUsers.push(input.userId);
      decisionCalls.push(input);
      if (decisionShouldThrow) throw new Error("network unreachable");
      jevRequests.push(input.questions);
      jevStates.push(input.state);
      return JSON.parse(jevAnswerBody(input.questions));
    },
  },
  connections: {
    list: async () => [{ id: "director-connection", name: "Director", provider: "mock", model: "mock-model", has_api_key: true }],
    get: async (id: string) => id === "director-connection"
      ? { id, name: "Director", provider: "mock", model: "mock-model", has_api_key: true } : null,
  },
  permissions: { has: (permission: string) => !deniedPermissions.has(permission), onChanged: () => {}, onDenied: () => {} },
  personas: { getActive: async () => activePersona },
  characters: { get: async () => activeCharacter },
  chats: { get: async () => activeCharacter ? { character_id: "character-1" } : null },
  world_books: {
    getActivated: async () => {
      worldInfoFetches += 1;
      return [{ id: "entry-1", comment: "The sealed hatch" }];
    },
    entries: {
      get: async (id: string) => {
        worldInfoEntryFetches += 1;
        return id === "entry-1"
          ? { id, content: "A hatch is sealed with salt and iron.", comment: "The sealed hatch" } : null;
      },
    },
  },
  generate: {
    raw: async (input: any) => {
      generations += 1;
      generateUsers.push(input?.userId);
      generatedModels.push(input?.model);
      generatedMessages.push(input?.messages);
      if (failNextDirectorCall) {
        failNextDirectorCall = false;
        throw new Error("Director unavailable");
      }
      return { choices: [{ message: { content: '{"director_note":"Make the storm intensify."}' } }] };
    },
  },
  rpcPool: { sync: () => { rpcPublications++; } },
  log: { info: () => {}, warn: () => {}, error: () => {} },
  sendToFrontend: (message: BackendToFrontend) => { sent.push(message); },
  registerInterceptor: (handler: Interceptor) => { interceptor = handler; },
  on: (name: string, handler: (payload: unknown, userId?: string) => void) => {
    eventHandlers.set(name, handler);
    return () => eventHandlers.delete(name);
  },
  onFrontendMessage: (handler: MessageHandler) => { messageHandler = handler; },
};

await import("./backend");

describe("v0.4 backend", () => {
  test("does not publish a World Agent endpoint", () => {
    expect(rpcPublications).toBe(0);
  });

  test("keeps old simulation data without running it", async () => {
    expect(messageHandler).not.toBeNull();
    await messageHandler!({ type: "ready", chatId: "chat-1" }, "user-1");
    const state = sent.find((message) => message.type === "state");
    expect(state?.type).toBe("state");
    if (state?.type === "state") {
      expect(state.state.runs).toEqual([]);
      expect("worldAgent" in state.state.settings).toBe(false);
    }
    expect(stored.has("world-agent/chats/chat-1.json")).toBe(false);
    expect((stored.get("global/settings.json") as any).worldAgent.enabled).toBe(true);
  });

  test("injects only the Director note for a visible reply", async () => {
    expect(interceptor).not.toBeNull();
    const messages = [{ role: "user", content: "Open the door." }];
    const quiet = await interceptor!(messages, { chatId: "chat-1", generationType: "quiet" });
    expect(quiet).toBe(messages);
    expect(generations).toBe(0);
    const result = await interceptor!(messages, { chatId: "chat-1", generationType: "normal" });
    expect(result.messages).toHaveLength(2);
    expect(result.messages[0].content).toContain("[LumiWorld Director]");
    expect(JSON.stringify(result)).not.toContain("LumiWorld World Agent");
    expect(result.breakdown).toEqual([{ messageIndex: 0, name: "LumiWorld Director" }]);
    expect(generations).toBe(1);
  });

  test("runs for every selected visible reply type", async () => {
    const messages = [{ role: "user", content: "Keep going." }];
    for (const generationType of ["continue", "regenerate", "swipe", "impersonate"]) {
      const result = await interceptor!(messages, { chatId: "chat-1", generationType });
      expect(result.breakdown).toEqual([{ messageIndex: 0, name: "LumiWorld Director" }]);
    }
    expect(generations).toBe(5);
  });

  test("retains runs from simultaneous Director calls in different chats", async () => {
    const messages = [{ role: "user", content: "Continue." }];
    await Promise.all([
      interceptor!(messages, { chatId: "chat-2", generationType: "normal" }),
      interceptor!(messages, { chatId: "chat-3", generationType: "normal" }),
    ]);
    const runs = stored.get("global/runs.json") as any[];
    expect(runs.filter((run) => run.channel === "director")).toHaveLength(7);
  });

  test("preserves legacy settings and runs when saving Director changes", async () => {
    await messageHandler!({ type: "save_settings", revision: 1, settings: { temperature: 0.7 } }, "user-1");
    const settings = stored.get("global/settings.json") as any;
    expect(settings.temperature).toBe(0.7);
    expect(settings.worldAgent).toEqual({ enabled: true, injectState: true, connectionId: "old-world" });
    const runs = stored.get("global/runs.json") as any[];
    expect(runs.find((run) => run.id === "old-world-run")).toEqual({
      id: "old-world-run", timestamp: 1, status: "success", channel: "world_agent", worldAgentDay: 4, legacyDetail: "keep",
    });
    expect(sent.some((message) => message.type === "settings_saved" && message.revision === 1)).toBe(true);
  });

  test("reports a failed settings write and accepts a retry", async () => {
    failNextSettingsSave = true;
    await messageHandler!({ type: "save_settings", revision: 2, settings: { temperature: 0.8 } }, "user-1");
    expect(sent.some((message) => message.type === "settings_save_error" && message.revision === 2)).toBe(true);
    expect((stored.get("global/settings.json") as any).temperature).toBe(0.7);
    await messageHandler!({ type: "save_settings", revision: 2, settings: { temperature: 0.8 } }, "user-1");
    expect((stored.get("global/settings.json") as any).temperature).toBe(0.8);
  });
});

describe("v0.5 Jev turn flow", () => {
  beforeEach(() => {
    jevRequests.length = 0;
    jevStates.length = 0;
    generatedModels.length = 0;
    generatedMessages.length = 0;
    activePersona = null;
    activeCharacter = null;
    sent.length = 0;
    generations = 0;
    decisionShouldThrow = false;
    worldInfoFetches = 0;
    worldInfoEntryFetches = 0;
    jevAnswerFor = () => undefined;
    resetDecisions();
    stored.forEach((_value, key) => { if (key !== "global/runs.json") stored.delete(key); });
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings() });
    stored.set("global/runs.json", []);
  });

  test("batches each phase into exactly one request", async () => {
    answerCleanTurn();
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    // At most two phases: one gate request and one verification request.
    expect(jevRequests).toHaveLength(2);
    // Gates travel together in one map instead of one request each.
    expect(Object.keys(jevRequests[0]!)).toContain("smart_trigger");
    expect(Object.keys(jevRequests[1]!)).toContain("director_verification");
    expect(generations).toBe(1);
  });

  test("keeps preset-only prompt blocks out of Jev requests", async () => {
    await messageHandler!({ type: "refresh_state", chatId: "chat-jev" }, "user-jev");
    const assembled = [
      { role: "system", content: "PRIVATE_PRESET_CANARY" },
      { role: "user", content: "I open the observatory door.", __isChatHistory: true },
    ];
    await interceptor!(assembled, { chatId: "chat-jev", generationType: "normal" });
    expect(jevStates.length).toBeGreaterThan(0);
    expect(JSON.stringify(jevStates)).toContain("I open the observatory door.");
    expect(JSON.stringify(jevStates)).not.toContain("PRIVATE_PRESET_CANARY");
  });

  test("sends accepted craft decisions to the Director but omits uncertain answers", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
      pacing_control: { enabled: true }, npc_autonomy: { enabled: true },
    } }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (id) => id === "pacing_control"
      ? { type: "choice", choice: "tighten", probabilities: { tighten: 0.92 }, confidence: 0.92 }
      : id === "npc_autonomy"
        ? { type: "choice", choice: "assist", probabilities: { assist: 0.28 }, confidence: 0.28 }
        : clean(id);
    await runJevTurn();
    const prompt = JSON.stringify(generatedMessages[0]);
    expect(prompt).toContain("Increase pressure and shorten the scene's patience");
    expect(prompt).not.toContain("An NPC helps, concedes, or offers something");
    expect(generatedMessages).toHaveLength(1);
  });

  test("does not send an output token limit to the Director provider", async () => {
    answerCleanTurn();
    const captured: { parameters?: Record<string, unknown> } = {};
    const originalRaw = (globalThis as any).spindle.generate.raw;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      captured.parameters = input.parameters;
      return originalRaw(input);
    };
    try {
      await runJevTurn();
    } finally {
      (globalThis as any).spindle.generate.raw = originalRaw;
    }
    expect(captured.parameters).toEqual({ temperature: baseSettings.temperature });
  });

  test("Jev context switches independently control its state", async () => {
    activePersona = { id: "persona-1", name: "Aster", description: "PERSONA_PRIVATE_CANARY" };
    activeCharacter = { id: "character-1", name: "Iris", description: "CHARACTER_PRIVATE_CANARY" };
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({
      includeCharacter: true, includeUserPersona: false, includeWorldInfoEntries: true,
    }) });
    answerCleanTurn();
    await runJevTurn();
    const state = JSON.stringify(jevStates[0]);
    const director = JSON.stringify(generatedMessages[0]);
    expect(state).toContain("CHARACTER_PRIVATE_CANARY");
    expect(state).toContain("sealed with salt and iron");
    expect(state).not.toContain("PERSONA_PRIVATE_CANARY");
    expect(director).not.toContain("CHARACTER_PRIVATE_CANARY");
    expect(director).not.toContain("sealed with salt and iron");
    expect(worldInfoFetches).toBe(1);
  });

  test("uses current marked chat instead of a character card's stale opening scene", async () => {
    activeCharacter = {
      id: "character-1", name: "Date A Live", description: "Ratatoskr is an organization.",
      personality: "NPCs may challenge intrusions.", scenario: "A round-table meeting is underway.",
      first_mes: "Woodman and Karen sit with Nia at the round table.",
      mes_example: "Karen blocks the Chairman's camera.",
      system_prompt: "Play the round-table meeting.",
      post_history_instructions: "Return to Woodman's meeting.",
    };
    stored.set("global/settings.json", { ...baseSettings, includeCharacter: true,
      jev: jevSettings({ includeCharacter: true }) });
    answerCleanTurn();
    const messages = [
      { role: "assistant", content: "Shido stands with Kotori on the Fraxinus bridge.", __isChatHistory: true },
      { role: "user", content: "I hold my datapad up to Shido's face. The camera flashes.", __isChatHistory: true },
    ];
    await messageHandler!({ type: "refresh_state", chatId: "chat-scene-source" }, "user-jev");
    await interceptor!(messages, { chatId: "chat-scene-source", generationType: "normal" });

    const director = JSON.stringify(generatedMessages[0]);
    const jev = JSON.stringify(jevStates);
    for (const text of [director, jev]) {
      expect(text).toContain("Ratatoskr is an organization.");
      expect(text).toContain("Fraxinus bridge");
      expect(text).toContain("Shido's face");
      expect(text).not.toContain("round-table meeting");
      expect(text).not.toContain("Woodman and Karen");
      expect(text).not.toContain("Chairman's camera");
      expect(text).not.toContain("Return to Woodman's meeting");
    }
    expect(director).toContain("Only marked chat history establishes what has happened");
  });

  test("Jev cannot filter Director context that its switches hide", async () => {
    activePersona = { id: "persona-1", name: "Aster", description: "PERSONA_VISIBLE_TO_DIRECTOR" };
    activeCharacter = { id: "character-1", name: "Iris", description: "CHARACTER_VISIBLE_TO_DIRECTOR" };
    stored.set("global/settings.json", { ...baseSettings,
      includeCharacter: true, includeUserPersona: true, includeWorldInfoEntries: true,
      jev: jevSettings({ includeCharacter: false, includeUserPersona: false, includeWorldInfoEntries: false }),
    });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (id) => id === "context_filter"
      ? { type: "choice", choice: "history_only", probabilities: { history_only: 0.9 }, confidence: 0.9 }
      : clean(id);
    await runJevTurn();
    expect(JSON.stringify(jevStates[0])).not.toContain("PERSONA_VISIBLE_TO_DIRECTOR");
    expect(JSON.stringify(jevStates[0])).not.toContain("CHARACTER_VISIBLE_TO_DIRECTOR");
    const director = JSON.stringify(generatedMessages[0]);
    expect(director).toContain("PERSONA_VISIBLE_TO_DIRECTOR");
    expect(director).toContain("CHARACTER_VISIBLE_TO_DIRECTOR");
    expect(director).toContain("sealed with salt and iron");
  });

  test("uses the configured strong Director model when Jev selects strong", async () => {
    stored.set("global/settings.json", { ...baseSettings, strongModelOverride: "strong-model", jev: jevSettings() });
    answerCleanTurn();
    const normalAnswer = jevAnswerFor;
    jevAnswerFor = (id) => id === "model_route"
      ? { type: "choice", choice: "strong", probabilities: { cheap: 0.02, strong: 0.98 }, confidence: 0.98 }
      : normalAnswer(id);
    await runJevTurn();
    expect(generatedModels).toContain("strong-model");
  });

  test("skips the Director and sends no verification request when Jev says no", async () => {
    jevAnswerFor = (gateId) => (gateId === "smart_trigger" ? { type: "noul", noul: 0.04 } : undefined);
    const result = await runJevTurn();
    expect(result).toBe(jevMessages);
    expect(generations).toBe(0);
    expect(jevRequests).toHaveLength(1);
    const run = latestRun();
    expect(run.status).toBe("skipped");
    expect(run.error).toMatch(/does not need Director intervention/i);
    expect(run.jev.used).toBe(true);
    expect(run.jev.status).toBe("skipped");
  });

  test("fails open and runs the Director when the Decision API throws", async () => {
    decisionShouldThrow = true;
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(generations).toBe(1);
    const run = latestRun();
    expect(run.status).toBe("success");
    expect(run.jev.status).toBe("degraded");
    expect(run.jev.error).toMatch(/network unreachable/);
    const degradation = run.jev.gates.find((gate: any) => gate.gateId === "budget_degradation");
    expect(degradation.usedFallback).toBe(true);
    expect(degradation.fallback).toBe("run");
  });

  test("keeps Jev decisions visible when the Director fails after the gate request", async () => {
    answerCleanTurn();
    failNextDirectorCall = true;

    const result = await runJevTurn();

    expect(result).toBe(jevMessages);
    expect(jevRequests).toHaveLength(1);
    const run = latestRun();
    expect(run.status).toBe("error");
    expect(run.error).toContain("Director unavailable");
    expect(run.jev.requestCount).toBe(1);
    expect(run.jev.gates.some((gate: any) => gate.gateId === "smart_trigger")).toBe(true);
    expect(run.jev.gates.some((gate: any) => gate.gateId === "context_filter")).toBe(true);
    expect(run.jev.gates.some((gate: any) => gate.gateId === "director_verification")).toBe(false);
  });

  test("runs the Director ungated when no default Decision connection exists", async () => {
    decisionProfiles = [];
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(jevRequests).toHaveLength(0);
    expect(generations).toBe(1);
    const run = latestRun();
    expect(run.jev.status).toBe("degraded");
    expect(run.jev.error).toMatch(/no default decision connection/i);
  });

  test("does not fetch Jev-only World Info when Jev cannot run", async () => {
    stored.set("global/settings.json", { ...baseSettings,
      jev: jevSettings({ includeWorldInfoEntries: true }),
    });
    decisionProfiles = [];
    await runJevTurn();
    expect(worldInfoFetches).toBe(0);
  });

  test("does not consult Jev at all when Jev is disabled", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ enabled: false }) });
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(jevRequests).toHaveLength(0);
    expect(generations).toBe(1);
    expect(latestRun().jev).toBeNull();
  });

  test("uses the selected saved prompt preset for each Director request", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ enabled: false }),
      activePromptPresetId: "a",
      promptPresets: [
        { id: "a", name: "A", systemTemplate: "System A", userTemplate: "User A {{prompt}}" },
        { id: "b", name: "B", systemTemplate: "System B", userTemplate: "User B {{prompt}}" },
      ],
    });
    await runJevTurn();
    expect(generatedMessages[0]?.[0]?.content).toContain("System A");
    expect(generatedMessages[0]?.at(-1)?.content).toContain("User A");
    await messageHandler!({ type: "save_settings", revision: 30,
      settings: { activePromptPresetId: "b" } }, "user-jev");
    await runJevTurn();
    expect(generatedMessages[1]?.[0]?.content).toContain("System B");
    expect(generatedMessages[1]?.at(-1)?.content).toContain("User B");
  });

  test("repairs once when verification finds a violation, then re-verifies", async () => {
    answerCleanTurn();
    let verifications = 0;
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => {
      if (gateId !== "director_verification") return clean(gateId);
      verifications += 1;
      return verifications === 1
        ? { type: "choice", choice: "violation", probabilities: { violation: 0.99, clean: 0.01 }, confidence: 0.99 }
        : { type: "choice", choice: "clean", probabilities: { clean: 0.95, violation: 0.05 }, confidence: 0.95 };
    };
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    // One Director call plus exactly one bounded repair regeneration.
    expect(generations).toBe(2);
    // gate, verify, re-verify.
    expect(jevRequests).toHaveLength(3);
    expect(latestRun().status).toBe("success");
  });

  test("records both verification passes, full text, and retains full text only for the latest turn", async () => {
    answerCleanTurn();
    let verifications = 0;
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => {
      if (gateId !== "director_verification") return clean(gateId);
      verifications += 1;
      return verifications === 1
        ? { type: "choice", choice: "violation", probabilities: { violation: 0.99, clean: 0.01 }, confidence: 0.99 }
        : { type: "choice", choice: "clean", probabilities: { clean: 0.95, violation: 0.05 }, confidence: 0.95 };
    };
    await runJevTurn();
    const first = latestRun();
    expect(first.jev.phases.map((phase: any) => phase.stage)).toEqual(["before_director", "verify_draft", "verify_revision"]);
    expect(first.jev.gates.filter((gate: any) => gate.gateId === "director_verification")).toHaveLength(2);
    expect(first.jev.gateCount).toBe(first.jev.gates.length);
    expect(first.jev.revision.status).toBe("revised");
    expect(first.jev.revision.unresolved).toBe(false);
    expect(first.trace.incomingMessagesJson).toContain("I open the observatory door.");
    expect(first.trace.directorMessagesJson).toContain("I open the observatory door.");
    expect(first.trace.initialResponseJson).toContain("Make the storm intensify.");
    expect(first.jev.phases[0].requestJson).toContain("I open the observatory door.");
    expect(first.jev.phases[0].responseJson).toContain("answers");
    expect(first.jev.revision.promptJson).toContain("Repair it with this action");
    const repairPrompt = JSON.parse(first.jev.revision.promptJson);
    expect(repairPrompt.at(-1).role).toBe("user");
    expect(repairPrompt.at(-1).content).toContain(first.trace.initialDirective);
    expect(repairPrompt.at(-1).content).toContain("<draft_directive>");
    expect(repairPrompt.at(-1).content).not.toContain("length limits");
    expect(first.jev.revision.promptJson).not.toContain("Claim extraction: true");

    await messageHandler!({ type: "test_controller" }, "user-jev");
    const afterTest = (stored.get("global/runs.json") as any[]).find((run) => run.id === first.id)!;
    expect(afterTest.trace.incomingMessagesJson).toContain("I open the observatory door.");

    answerCleanTurn();
    await runJevTurn();
    const old = (stored.get("global/runs.json") as any[]).find((run) => run.id === first.id)!;
    expect(old.trace).toBeNull();
    expect(old.jev.phases[0].requestJson).toBeNull();
    expect(old.jev.phases[0].responseJson).toBeNull();
    expect(old.jev.revision.promptJson).toBeNull();
    expect(old.jev.gates.length).toBeGreaterThan(0);
    expect(latestRun().trace.incomingMessagesJson).toContain("I open the observatory door.");
  });

  test("withholds a persistent violation after one repair and still records the visible reply", async () => {
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => (gateId === "director_verification"
      ? { type: "choice", choice: "violation", probabilities: { violation: 0.99, clean: 0.01 }, confidence: 0.99 }
      : clean(gateId));
    beginGeneration("chat-withheld", "gen-withheld");
    const result = await runJevTurn("chat-withheld");
    expect(directorRuns(result)).toBe(false);
    expect(result).toEqual(jevMessages);
    expect(generations).toBe(2);
    expect(jevRequests).toHaveLength(3);
    expect(latestRun().status).toBe("skipped");
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().trace.finalDirective).toBeNull();
    expect(latestRun().trace.worldStateOutcome).toBe("not_used");
    expect(latestRun().jev.revision.unresolved).toBe(true);
    emitEvent("GENERATION_ENDED", { chatId: "chat-withheld", generationId: "gen-withheld", content: "VISIBLE_REPLY_CANARY" }, "user-jev");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(latestRun().trace.finalReply).toBe("VISIBLE_REPLY_CANARY");
    expect(stored.has("chats/chat-withheld/world.json")).toBe(false);
  });

  test("withholds the initial note when the single repair returns empty content", async () => {
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => gateId === "continuity_guard"
      ? { type: "choice", choice: "consistent", probabilities: { consistent: 0.36, violation: 0.32, uncertain: 0.32 }, confidence: 0.36 }
      : clean(gateId);
    const originalRaw = (globalThis as any).spindle.generate.raw;
    let calls = 0;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      calls += 1;
      return calls === 2
        ? { choices: [{ message: { content: "" }, finish_reason: "stop" }] }
        : originalRaw(input);
    };
    let result: any;
    try {
      result = await runJevTurn("chat-empty-repair");
    } finally {
      (globalThis as any).spindle.generate.raw = originalRaw;
    }
    expect(result).toEqual(jevMessages);
    expect(calls).toBe(2);
    expect(latestRun().trace.initialDirective).toBe("Make the storm intensify.");
    expect(latestRun().trace.finalDirective).toBeNull();
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().jev.revision.promptJson).toContain("could not confirm this check");
    expect(latestRun().jev.revision.status).toBe("failed");
  });

  test("withholds a revised note when player agency remains a low-confidence concern", async () => {
    answerCleanTurn();
    const clean = jevAnswerFor;
    let checks = 0;
    jevAnswerFor = (gateId) => gateId === "player_agency"
      ? { type: "noul", noul: ++checks === 1 ? 0.85 : 0.52 }
      : clean(gateId);
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(false);
    expect(generations).toBe(2);
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().trace.verificationVerdict).toBe("inconclusive");
    expect(latestRun().jev.revision.unresolved).toBe(true);
  });

  for (const fallback of ["accept", "ignore"] as const) {
    test(`honours Continuity ${fallback} without repairing or committing an inconclusive draft`, async () => {
      stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
        continuity_guard: { fallback },
      } }) });
      answerCleanTurn();
      const clean = jevAnswerFor;
      jevAnswerFor = (gateId) => gateId === "continuity_guard"
        ? fallback === "accept"
          ? { type: "choice", choice: "uncertain", probabilities: { uncertain: 0.9 }, confidence: 0.9 }
          : { type: "choice", choice: "consistent", probabilities: { consistent: 0.4 }, confidence: 0.4 }
        : clean(gateId);
      const chatId = `chat-continuity-${fallback}`;
      const generationId = `gen-continuity-${fallback}`;
      beginGeneration(chatId, generationId);

      const result = await runJevTurn(chatId);

      expect(directorRuns(result)).toBe(true);
      expect(generations).toBe(1);
      expect(jevRequests).toHaveLength(2);
      expect(latestRun().trace.verificationVerdict).toBe("unverified");
      expect(latestRun().trace.directiveDisposition).toBe("injected");
      expect(latestRun().trace.worldStateOutcome).toBe("not_used");
      expect(latestRun().jev.revision).toBeNull();
      emitEvent("GENERATION_ENDED", { chatId, generationId, content: "The scene continues." }, "user-jev");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(stored.has(`chats/${chatId}/world.json`)).toBe(false);
    });

    test(`honours Continuity ${fallback} on an inconclusive recheck after one repair`, async () => {
      stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
        continuity_guard: { fallback },
      } }) });
      answerCleanTurn();
      const clean = jevAnswerFor;
      let checks = 0;
      jevAnswerFor = (gateId) => gateId === "continuity_guard"
        ? ++checks === 1
          ? { type: "choice", choice: "violation", probabilities: { violation: 0.95 }, confidence: 0.95 }
          : { type: "choice", choice: "uncertain", probabilities: { uncertain: 0.9 }, confidence: 0.9 }
        : clean(gateId);
      const chatId = `chat-continuity-recheck-${fallback}`;
      const generationId = `gen-continuity-recheck-${fallback}`;
      beginGeneration(chatId, generationId);

      const result = await runJevTurn(chatId);

      expect(directorRuns(result)).toBe(true);
      expect(generations).toBe(2);
      expect(jevRequests).toHaveLength(3);
      expect(latestRun().trace.verificationVerdict).toBe("unverified");
      expect(latestRun().trace.directiveDisposition).toBe("injected");
      expect(latestRun().trace.worldStateOutcome).toBe("not_used");
      expect(latestRun().jev.revision.unresolved).toBe(true);
      emitEvent("GENERATION_ENDED", { chatId, generationId, content: "The scene continues." }, "user-jev");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(stored.has(`chats/${chatId}/world.json`)).toBe(false);
    });
  }

  test("honours Continuity skip by withholding an inconclusive draft without a repair", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
      continuity_guard: { fallback: "skip" },
    } }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => gateId === "continuity_guard"
      ? { type: "choice", choice: "uncertain", probabilities: { uncertain: 0.9 }, confidence: 0.9 } : clean(gateId);

    const result = await runJevTurn();

    expect(result).toEqual(jevMessages);
    expect(generations).toBe(1);
    expect(jevRequests).toHaveLength(2);
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().trace.finalDirective).toBeNull();
    expect(latestRun().jev.revision).toBeNull();
  });

  for (const [fallback, action] of [
    ["retry", "full_retry"], ["patch", "patch"], ["soften", "soften"], ["drop", "drop_claim"],
  ] as const) {
    test(`uses Continuity ${fallback} to request the selected repair action`, async () => {
      stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
        continuity_guard: { fallback },
      } }) });
      answerCleanTurn();
      const clean = jevAnswerFor;
      let checks = 0;
      jevAnswerFor = (gateId) => gateId === "continuity_guard" && ++checks === 1
        ? { type: "choice", choice: "consistent", probabilities: { consistent: 0.4 }, confidence: 0.4 }
        : clean(gateId);

      const result = await runJevTurn();

      expect(directorRuns(result)).toBe(true);
      expect(generations).toBe(2);
      expect(jevRequests).toHaveLength(3);
      expect(latestRun().jev.revision.action).toBe(action);
      expect(generatedMessages[1]!.at(-1)!.content).toContain(`Repair it with this action: ${action}.`);
      expect(latestRun().trace.verificationVerdict).toBe("clean");
    });
  }

  test("does not let Continuity accept bypass a confident violation", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
      continuity_guard: { fallback: "accept" },
    } }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => gateId === "continuity_guard"
      ? { type: "choice", choice: "violation", probabilities: { violation: 0.95 }, confidence: 0.95 }
      : clean(gateId);

    const result = await runJevTurn();

    expect(result).toEqual(jevMessages);
    expect(generations).toBe(2);
    expect(jevRequests).toHaveLength(3);
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().trace.verificationVerdict).toBe("violation");
  });

  test("withholds a repaired note when the recheck fails even with Continuity accept", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
      continuity_guard: { fallback: "accept" },
    } }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => {
      if (gateId !== "continuity_guard") return clean(gateId);
      decisionShouldThrow = true;
      return { type: "choice", choice: "violation", probabilities: { violation: 0.95 }, confidence: 0.95 };
    };

    const result = await runJevTurn();

    expect(result).toEqual(jevMessages);
    expect(generations).toBe(2);
    expect(latestRun().trace.directiveDisposition).toBe("withheld");
    expect(latestRun().trace.verificationVerdict).toBe("unverified");
    expect(latestRun().trace.verificationReason).toContain("network unreachable");
  });

  test("accepts a clean overall recheck with the four specific guards disabled", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings({ gatePolicy: {
      player_agency: { enabled: false }, continuity_guard: { enabled: false },
      duplicate_suppression: { enabled: false }, intensity_boundary: { enabled: false },
    } }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    let checks = 0;
    jevAnswerFor = (gateId) => gateId === "director_verification" && ++checks === 1
      ? { type: "choice", choice: "violation", probabilities: { violation: 0.95 }, confidence: 0.95 }
      : clean(gateId);

    const result = await runJevTurn();

    expect(directorRuns(result)).toBe(true);
    expect(generations).toBe(2);
    expect(latestRun().trace.verificationVerdict).toBe("clean");
    expect(latestRun().jev.revision.unresolved).toBe(false);
  });

  test("excludes unmarked user blocks from the Director and protects the latest player action", async () => {
    answerCleanTurn();
    await messageHandler!({ type: "refresh_state", chatId: "chat-notes" }, "user-jev");
    const messages = [
      { role: "user", content: "I photograph Shido.", __isChatHistory: true },
      { role: "user", content: "Author note: leave my next action to me." },
      { role: "user", content: "<my_self_reasoning>Internal prompt block</my_self_reasoning>" },
    ];
    await interceptor!(messages, { chatId: "chat-notes", generationType: "normal" });
    const prompt = JSON.stringify(generatedMessages[0]);
    expect(prompt).not.toContain("Author note: leave my next action to me.");
    expect(prompt).not.toContain("Internal prompt block");
    expect(prompt).toContain("Latest completed player chat action");
    expect(prompt).toContain("I photograph Shido.");
    expect(JSON.stringify(jevStates)).not.toContain("Author note: leave my next action to me.");
    expect(JSON.stringify(jevStates)).not.toContain("Internal prompt block");
    expect(JSON.stringify(jevStates)).toContain("latest_player_action");
  });

  test("records gate evidence including confidence and thresholds", async () => {
    answerCleanTurn();
    await runJevTurn();
    const run = latestRun();
    const trigger = run.jev.gates.find((gate: any) => gate.gateId === "smart_trigger");
    expect(trigger.value).toBe(true);
    expect(trigger.confidenceDerived).toBe(true);
    expect(trigger.confidence).toBeCloseTo(0.95, 5);
    expect(run.jev.requestCount).toBe(2);
    expect(run.jev.inputTokens).toBe(240);
    expect(run.jev.resolvedModel).toBe("jev-1.13.0");
    expect(run.jev.gates.some((gate: any) => gate.gateId === "confidence_escalation")).toBe(true);
  });

  test("stages scene state during interception and commits it after the reply lands", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-state", "g1");
    await runJevTurn("chat-state");
    const path = "chats/chat-state/world.json";

    // Interception alone must not move the world: the reply has not landed yet.
    expect(stored.has(path)).toBe(false);

    emitEvent("GENERATION_ENDED", { generationId: "g1", chatId: "chat-state", messageId: "m1", content: "ok" }, "user-jev");
    expect(stored.has(path)).toBe(true);
    const doc = stored.get(path) as any;
    expect(doc.version).toBe(2);
    expect(doc.state.turn).toBe(1);
    // score 3 => +1 delta from 0 => 1
    expect(doc.state.tension).toBe(1);
    expect(doc.checkpoints).toHaveLength(1);
    expect(doc.checkpoints[0].messageId).toBe("m1");
  });

  test("adds the final visible reply and scene-state result to the same turn trace", async () => {
    answerCleanTurn();
    beginGeneration("chat-trace-end", "gen-trace-end");
    await runJevTurn("chat-trace-end");
    expect(latestRun().trace.generationOutcome).toBe("pending");
    expect(latestRun().trace.worldStateOutcome).toBe("pending");

    emitEvent("GENERATION_ENDED", {
      generationId: "gen-trace-end", chatId: "chat-trace-end", messageId: "message-trace",
      content: "VISIBLE_REPLY_CANARY",
    }, "user-jev");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = latestRun().trace;
    expect(trace.generationOutcome).toBe("completed");
    expect(trace.finalReply).toBe("VISIBLE_REPLY_CANARY");
    expect(trace.messageId).toBe("message-trace");
    expect(trace.worldStateOutcome).toBe("saved");
    expect(JSON.parse(trace.worldStateAfterJson).turn).toBe(1);
  });

  test("records a stopped visible reply and discards the staged scene state", async () => {
    answerCleanTurn();
    beginGeneration("chat-trace-stop", "gen-trace-stop");
    await runJevTurn("chat-trace-stop");
    emitEvent("GENERATION_STOPPED", {
      generationId: "gen-trace-stop", chatId: "chat-trace-stop", content: "PARTIAL_REPLY_CANARY",
    }, "user-jev");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = latestRun().trace;
    expect(trace.generationOutcome).toBe("stopped");
    expect(trace.finalReply).toBe("PARTIAL_REPLY_CANARY");
    expect(trace.worldStateOutcome).toBe("discarded");
    expect(stored.has("chats/chat-trace-stop/world.json")).toBe(false);
  });

  test("records a failed visible reply without committing scene state", async () => {
    answerCleanTurn();
    beginGeneration("chat-trace-fail", "gen-trace-fail");
    await runJevTurn("chat-trace-fail");
    emitEvent("GENERATION_ENDED", {
      generationId: "gen-trace-fail", chatId: "chat-trace-fail", error: "VISIBLE_REPLY_FAILED",
    }, "user-jev");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = latestRun().trace;
    expect(trace.generationOutcome).toBe("failed");
    expect(trace.generationError).toBe("VISIBLE_REPLY_FAILED");
    expect(trace.finalReply).toBeNull();
    expect(trace.worldStateOutcome).toBe("discarded");
    expect(stored.has("chats/chat-trace-fail/world.json")).toBe(false);
  });

  test("a late end from an older generation cannot commit the newer turn", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();

    beginGeneration("chat-race", "gen-a");
    await runJevTurn("chat-race");
    beginGeneration("chat-race", "gen-b");
    await runJevTurn("chat-race");

    emitEvent("GENERATION_ENDED", { generationId: "gen-a", chatId: "chat-race", messageId: "m-a", content: "a" }, "user-jev");
    expect(stored.has("chats/chat-race/world.json")).toBe(false);

    emitEvent("GENERATION_ENDED", { generationId: "gen-b", chatId: "chat-race", messageId: "m-b", content: "b" }, "user-jev");
    expect((stored.get("chats/chat-race/world.json") as any).state.turn).toBe(1);
  });

  test("a late stop from an older generation cannot discard the newer turn", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-stop-race", "gen-a");
    await runJevTurn("chat-stop-race");
    beginGeneration("chat-stop-race", "gen-b");
    await runJevTurn("chat-stop-race");

    emitEvent("GENERATION_STOPPED", { generationId: "gen-a", chatId: "chat-stop-race" }, "user-jev");
    emitEvent("GENERATION_ENDED", { generationId: "gen-b", chatId: "chat-stop-race", messageId: "m-b", content: "b" }, "user-jev");
    expect((stored.get("chats/chat-stop-race/world.json") as any).state.turn).toBe(1);
  });

  test("a duplicated end event for one generation commits once", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-dup", "gen-dup");
    await runJevTurn("chat-dup");
    emitEvent("GENERATION_ENDED", { generationId: "gen-dup", chatId: "chat-dup", messageId: "m1", content: "ok" }, "user-jev");
    const first = (stored.get("chats/chat-dup/world.json") as any).state.turn;
    // A second report for the same generation must not advance the world again.
    emitEvent("GENERATION_ENDED", { generationId: "gen-dup", chatId: "chat-dup", messageId: "m1", content: "ok" }, "user-jev");
    expect((stored.get("chats/chat-dup/world.json") as any).state.turn).toBe(first);
  });

  test("prompt previews skip the Director and Jev even during a live generation", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-dry", "gen-dry");
    for (const preview of [{ dryRun: true }, { isDryRun: true }, { dry_run: true }]) {
      const result = await interceptor!(jevMessages, {
        chatId: "chat-dry", userId: "user-jev", generationType: "normal", ...preview,
      });
      expect(result).toBe(jevMessages);
    }
    expect(generations).toBe(0);
    expect(jevRequests).toHaveLength(0);
    expect(stored.get("global/runs.json")).toEqual([]);
    emitEvent("GENERATION_ENDED", { generationId: "gen-dry", chatId: "chat-dry", messageId: "m2", content: "reply" }, "user-jev");
    expect(stored.has("chats/chat-dry/world.json")).toBe(false);
  });

  test("does not commit scene state without a matching start event", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    await runJevTurn("chat-unmatched");
    emitEvent("GENERATION_ENDED", {
      generationId: "unmatched", chatId: "chat-unmatched", messageId: "m-unmatched", content: "ok",
    }, "user-jev");
    expect(stored.has("chats/chat-unmatched/world.json")).toBe(false);
  });

  test("a failed generation discards its staged scene state", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-fail", "g3");
    await runJevTurn("chat-fail");
    expect(stored.has("chats/chat-fail/world.json")).toBe(false);

    emitEvent("GENERATION_ENDED", { generationId: "g3", chatId: "chat-fail", error: "provider exploded" }, "user-jev");
    expect(stored.has("chats/chat-fail/world.json")).toBe(false);
  });

  test("a stopped generation discards its staged scene state", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ gatePolicy: { scene_state_diff: { enabled: true } } }),
    });
    answerCleanTurn();
    beginGeneration("chat-stop", "g4");
    await runJevTurn("chat-stop");
    emitEvent("GENERATION_STOPPED", { generationId: "g4", chatId: "chat-stop" }, "user-jev");
    emitEvent("GENERATION_ENDED", { generationId: "g4", chatId: "chat-stop", messageId: "m4", content: "partial" }, "user-jev");
    expect(stored.has("chats/chat-stop/world.json")).toBe(false);
  });

  test("uses the host's per-generation user, not the last frontend user", async () => {
    answerCleanTurn();
    // The drawer identified user-A, then a generation arrives for user-B.
    await messageHandler!({ type: "refresh_state", chatId: "chat-a" }, "user-a");
    decisionUsers = [];
    generateUsers = [];
    await interceptor!(jevMessages, {
      chatId: "chat-b", generationType: "normal", userId: "user-b",
    });

    // Decision inspection and evaluation must use the generation's own user...
    expect(decisionUsers).toContain("user-b");
    expect(decisionUsers).not.toContain("user-a");
    // ...and the Director must be called for that user too.
    expect(generateUsers).toContain("user-b");
    expect(generateUsers).not.toContain("user-a");
  });

  test("delivers World Info to the Director when the filter keeps it", async () => {
    stored.set("global/settings.json", { ...baseSettings, includeWorldInfoEntries: true, jev: jevSettings() });
    answerCleanTurn();
    let seen: any[] = [];
    // Capture the prompt the Director is actually handed.
    const originalRaw = (globalThis as any).spindle.generate.raw;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      seen = input.messages;
      return originalRaw(input);
    };
    await runJevTurn();
    (globalThis as any).spindle.generate.raw = originalRaw;

    const prompt = seen.map((m: any) => (typeof m.content === "string" ? m.content : "")).join("\n");
    // The entry text must reach the Director, not merely be fetched.
    expect(prompt).toContain("sealed with salt and iron");
    expect(prompt).toContain("The sealed hatch");
  });

  test("omits World Info from the Director prompt when Jev saw it and the filter discards it", async () => {
    stored.set("global/settings.json", { ...baseSettings, includeWorldInfoEntries: true,
      jev: jevSettings({ includeWorldInfoEntries: true }) });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => (gateId === "context_filter"
      ? { type: "choice", choice: "history_only", probabilities: { history_only: 0.9 }, confidence: 0.9 }
      : clean(gateId));
    let seen: any[] = [];
    const originalRaw = (globalThis as any).spindle.generate.raw;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      seen = input.messages;
      return originalRaw(input);
    };
    await runJevTurn();
    (globalThis as any).spindle.generate.raw = originalRaw;

    const prompt = seen.map((m: any) => (typeof m.content === "string" ? m.content : "")).join("\n");
    expect(prompt).not.toContain("sealed with salt and iron");
  });

  test("fetches World Info once for Jev even when the filter discards it for the Director", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      includeWorldInfoEntries: true,
      jev: jevSettings({ includeWorldInfoEntries: true }),
    });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => (gateId === "context_filter"
      ? { type: "choice", choice: "history_only", probabilities: { history_only: 0.9 }, confidence: 0.9 }
      : clean(gateId));
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(worldInfoFetches).toBe(1);
    expect(worldInfoEntryFetches).toBe(1);
  });

  test("still fetches World Info when the filter gate keeps it", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      includeWorldInfoEntries: true,
      jev: jevSettings(),
    });
    answerCleanTurn();
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(worldInfoFetches).toBe(1);
  });

  test("narrows context to the history only when the filter gate says so", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      includeCharacter: true,
      includeUserPersona: true,
      jev: jevSettings(),
    });
    answerCleanTurn();
    const clean = jevAnswerFor;
    jevAnswerFor = (gateId) => (gateId === "context_filter"
      ? { type: "choice", choice: "history_only", probabilities: { history_only: 0.9 }, confidence: 0.9 }
      : clean(gateId));
    const result = await runJevTurn();
    expect(directorRuns(result)).toBe(true);
    expect(latestRun().status).toBe("success");
  });

  test("keeps the provider's documented fallbacks when the gate phase is inapplicable", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      jev: jevSettings({ worldStateEnabled: false }),
    });
    answerCleanTurn();
    await runJevTurn();
    const run = latestRun();
    // The scene-state gates need persisted state, so they are omitted from the
    // batch rather than asked with nothing to answer against.
    expect(run.jev.gates.some((gate: any) => gate.gateId === "scene_state_diff")).toBe(false);
    expect(run.status).toBe("success");
  });
});

describe("native Decision drawer protocol", () => {
  beforeEach(() => {
    jevRequests.length = 0;
    sent.length = 0;
    resetDecisions();
    worldInfoFetches = 0;
    worldInfoEntryFetches = 0;
    jevAnswerFor = () => undefined;
    stored.clear();
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings() });
    stored.set("global/runs.json", []);
  });

  test("tests a saved connection with a chat-free sample and no credentials", async () => {
    jevAnswerFor = () => ({ type: "noul", noul: 0.97 });
    await messageHandler!({ type: "test_jev", settings: { jev: jevSettings({ enabled: false }) } }, "user-jev");
    const result = sent.find((message) => message.type === "jev_test_result");
    expect(result?.type === "jev_test_result" && result.ok).toBe(true);
    if (result?.type !== "jev_test_result" || !result.ok) throw new Error("expected a successful Decision test");
    expect(result.model).toBe("jev-1.13.0");
    expect(result.provider).toBe("openrouter");
    expect(result.answer).toBe("yes");
    expect(decisionCalls).toHaveLength(1);
    expect(decisionCalls[0].connection_id).toBe("decision-default");
    expect(decisionCalls[0].userId).toBe("user-jev");
    expect(decisionCalls[0].state).toContain("harbour");
    expect(JSON.stringify(decisionCalls[0])).not.toContain("observatory");
    expect(decisionCalls[0]).not.toHaveProperty("apiKey");
    expect(decisionCalls[0]).not.toHaveProperty("headers");
  });

  test("reports native evaluation errors", async () => {
    decisionShouldThrow = true;
    await messageHandler!({ type: "test_jev" }, "user-jev");
    const result = sent.find((message) => message.type === "jev_test_result");
    expect(result?.type === "jev_test_result" && !result.ok && result.error).toContain("network unreachable");
  });

  test("does not fall back to the default when an explicit connection is missing", async () => {
    await messageHandler!({ type: "test_jev", settings: { jev: jevSettings({ connectionId: "deleted" }) } }, "user-jev");
    const result = sent.find((message) => message.type === "jev_test_result");
    expect(result?.type === "jev_test_result" && !result.ok && result.error).toContain("selected Decision connection is unavailable");
    expect(decisionCalls).toHaveLength(0);
  });

  test("uses an exact model override on an explicit connection", async () => {
    jevAnswerFor = () => ({ type: "noul", noul: 0.9 });
    await messageHandler!({ type: "test_jev", settings: { jev: jevSettings({ connectionId: "decision-default", model: "~typesafe/jev-custom" }) } }, "user-jev");
    expect(decisionCalls[0].model).toBe("~typesafe/jev-custom");
    expect(decisionCalls[0].connection_id).toBe("decision-default");
  });

  test("reports missing credentials in Lumiverse without exposing endpoint or metadata", async () => {
    decisionProfiles[0]!.has_api_key = false;
    await messageHandler!({ type: "test_jev" }, "user-jev");
    const result = sent.find((message) => message.type === "jev_test_result");
    expect(result?.type === "jev_test_result" && !result.ok && result.error).toContain("Lumiverse Decision connections");
    expect(decisionCalls).toHaveLength(0);
    const state = sent.find((message) => message.type === "state");
    expect(state?.type === "state" && state.state.decisionConnections[0]?.hasApiKey).toBe(false);
    expect(JSON.stringify(state)).not.toContain("DO_NOT_FORWARD_METADATA");
    expect(JSON.stringify(state)).not.toContain("https://provider.example");
  });

  for (const unavailable of ["permission", "capability"] as const) {
    test(`does not call native evaluation without ${unavailable}`, async () => {
      if (unavailable === "permission") deniedPermissions.add("decisions");
      else (globalThis as any).spindle.host.capabilities["decisions-v1"] = 0;
      await messageHandler!({ type: "test_jev" }, "user-jev");
      const result = sent.find((message) => message.type === "jev_test_result");
      expect(result?.type === "jev_test_result" && result.ok).toBe(false);
      expect(decisionCalls).toHaveLength(0);
      expect(decisionUsers).toHaveLength(0);
    });
  }

  test("discovers models with the selected connection and user", async () => {
    await messageHandler!({ type: "get_decision_models", connectionId: null }, "user-catalog");
    expect(modelCalls).toEqual([{ id: "decision-default", userId: "user-catalog" }]);
    const result = sent.find((message) => message.type === "decision_models");
    expect(result?.type === "decision_models" && result.connectionId).toBeNull();
    expect(result?.type === "decision_models" && result.models[0]?.id).toBe("~typesafe/jev-latest");
    expect(decisionCalls).toHaveLength(0);
  });

  test("does not discover another profile's models for a missing explicit connection", async () => {
    await messageHandler!({ type: "get_decision_models", connectionId: "deleted" }, "user-catalog");
    const result = sent.find((message) => message.type === "decision_models");
    expect(result?.type === "decision_models" && result.error).toContain("not found");
    expect(result?.type === "decision_models" && result.models).toEqual([]);
  });
});

describe("v0.6 cache-friendly injection, World State ledger, per-chat notes, and timeline lifecycle", () => {
  test("inserts Director note before the last user message with exact Prompt Breakdown index", async () => {
    stored.set("global/settings.json", { ...baseSettings, injectionPosition: "before_last_user" });
    const messages = [
      { role: "system", content: "Stable system prefix" },
      { role: "user", content: "Earlier turn", __isChatHistory: true },
      { role: "assistant", content: "Earlier reply", __isChatHistory: true },
      { role: "user", content: "Latest player action", __isChatHistory: true },
    ];
    const result = await interceptor!(messages, { chatId: "chat-cache", userId: "user-v6", generationType: "normal" });
    expect(result.messages[0].content).toBe("Stable system prefix");
    expect(result.messages[3].content).toContain("[LumiWorld Director]");
    expect(result.messages[4].content).toBe("Latest player action");
    expect(result.breakdown).toEqual([{ messageIndex: 3, name: "LumiWorld Director" }]);
  });

  test("commits standalone Director World State without Jev and feeds Scene State into subsequent turns", async () => {
    stored.set("global/settings.json", { ...baseSettings, worldStateEnabled: true, injectWorldStateToDirector: true });
    const origRaw = (globalThis as any).spindle.generate.raw;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      generatedMessages.push(input.messages);
      return {
        content: JSON.stringify({
          director_note: "Let fog roll over the pier.",
          thread_label: "Harbour mist",
          state_patch: { location: "Foggy Pier", tension_delta: 2, characters_add: ["Watchman"] },
        }),
      };
    };
    try {
      beginGeneration("chat-standalone", "gen-s1", "user-v6");
      await interceptor!([{ role: "user", content: "Step onto the pier.", __isChatHistory: true }], {
        chatId: "chat-standalone", userId: "user-v6", generationType: "normal",
      });
      emitEvent("GENERATION_ENDED", { generationId: "gen-s1", chatId: "chat-standalone", messageId: "msg-1", content: "ok" }, "user-v6");
      await new Promise((r) => setTimeout(r, 0));

      const doc = stored.get("chats/chat-standalone/world.json") as any;
      expect(doc.state.location).toBe("Foggy Pier");
      expect(doc.state.tension).toBe(2);
      expect(doc.state.characters).toEqual(["Watchman"]);
      expect(doc.checkpoints).toHaveLength(1);

      // Next turn injects Scene State into the Director prompt.
      generatedMessages.length = 0;
      beginGeneration("chat-standalone", "gen-s2", "user-v6");
      await interceptor!([{ role: "user", content: "Call out to the watchman.", __isChatHistory: true }], {
        chatId: "chat-standalone", userId: "user-v6", generationType: "normal",
      });
      expect(JSON.stringify(generatedMessages[0])).toContain("Location: Foggy Pier");
    } finally {
      (globalThis as any).spindle.generate.raw = origRaw;
    }
  });

  test("clears one-shot note after reply succeeds, forwards regenFeedback/rejectedSwipe, and respects cadence", async () => {
    stored.set("global/settings.json", { ...baseSettings, cadenceEveryNTurns: 2 });
    await messageHandler!({
      type: "save_chat_notes",
      chatId: "chat-notes",
      patch: { chatNotes: "Keep the storm heavy.", oneShotNote: "Trigger a sudden blackout." },
    }, "user-v6");

    // One-shot note overrides cadence and appears in Director messages.
    beginGeneration("chat-notes", "gen-n1", "user-v6");
    await interceptor!([{ role: "user", content: "Check the breaker.", __isChatHistory: true }], {
      chatId: "chat-notes",
      userId: "user-v6",
      generationType: "regenerate",
      rejectedSwipe: "Everything stayed calmly lit.",
      regenFeedback: "Make the blackout immediate.",
    });
    const prompt = JSON.stringify(generatedMessages.at(-1));
    expect(prompt).toContain("Keep the storm heavy.");
    expect(prompt).toContain("Trigger a sudden blackout.");
    expect(prompt).toContain("Make the blackout immediate.");
    expect(prompt).toContain("Everything stayed calmly lit.");

    emitEvent("GENERATION_ENDED", { generationId: "gen-n1", chatId: "chat-notes", messageId: "m1", content: "done" }, "user-v6");
    await new Promise((r) => setTimeout(r, 0));

    const notesAfter = stored.get("chats/chat-notes/notes.json") as any;
    expect(notesAfter.oneShotNote).toBe("");
    expect(notesAfter.chatNotes).toBe("Keep the storm heavy.");

    // Next turn has no one-shot note and cadence=2 -> skipped!
    const beforeGens = generations;
    const msgs = [{ role: "user", content: "Wait quietly.", __isChatHistory: true }];
    const skippedRes = await interceptor!(msgs, { chatId: "chat-notes", userId: "user-v6", generationType: "normal" });
    expect(skippedRes).toBe(msgs);
    expect(generations).toBe(beforeGens);
  });

  test("syncs World State on MESSAGE_SWIPED, rolls back on MESSAGE_DELETED, and clones on CHAT_FORKED", async () => {
    await messageHandler!({
      type: "update_world_state",
      chatId: "chat-tl",
      patch: { location: "Harbour", tension: 3 },
    }, "user-v6");
    await messageHandler!({
      type: "save_chat_notes",
      chatId: "chat-tl",
      patch: { chatNotes: "Forkable chat note" },
    }, "user-v6");

    // Seed two checkpoints on chat-tl.
    const doc = stored.get("chats/chat-tl/world.json") as any;
    doc.checkpoints = [
      { messageId: "m1", swipeId: 0, parentMessageId: null, state: { ...doc.state, location: "Harbour", turn: 1 }, committedAt: 1 },
      { messageId: "m2", swipeId: 0, parentMessageId: "m1", state: { ...doc.state, location: "Ship Deck", turn: 2 }, committedAt: 2 },
      { messageId: "m2", swipeId: 1, parentMessageId: "m1", state: { ...doc.state, location: "Tavern", turn: 2 }, committedAt: 3 },
    ];
    doc.state = { ...doc.state, location: "Tavern", turn: 2 };
    stored.set("chats/chat-tl/world.json", doc);

    emitEvent("MESSAGE_SWIPED", { chatId: "chat-tl", action: "navigated", swipeId: 0, message: { id: "m2", swipe_id: 0 } }, "user-v6");
    await new Promise((r) => setTimeout(r, 0));
    expect((stored.get("chats/chat-tl/world.json") as any).state.location).toBe("Ship Deck");

    emitEvent("CHAT_FORKED", { sourceChatId: "chat-tl", forkedChatId: "chat-tl-fork", forkedAtMessageId: "m1" }, "user-v6");
    await new Promise((r) => setTimeout(r, 0));
    expect((stored.get("chats/chat-tl-fork/world.json") as any).state.location).toBe("Harbour");
    expect((stored.get("chats/chat-tl-fork/notes.json") as any).chatNotes).toBe("Forkable chat note");

    emitEvent("MESSAGE_DELETED", { chatId: "chat-tl", messageId: "m2" }, "user-v6");
    await new Promise((r) => setTimeout(r, 0));
    expect((stored.get("chats/chat-tl/world.json") as any).state.location).toBe("Harbour");
  });

  test("emits turn_phase events, counts default-on gates in activeGateCount, and aborts when context.signal aborts", async () => {
    stored.set("global/settings.json", { ...baseSettings, jev: jevSettings() });
    await messageHandler!({ type: "ready", chatId: "chat-phase" }, "user-v6");
    const initialState = sent.filter((m) => m.type === "state").at(-1);
    expect(initialState?.type === "state" && initialState.state.activeGateCount).toBe(11);

    const abortController = new AbortController();
    abortController.abort();
    const msgs = [{ role: "user", content: "Cancelled turn", __isChatHistory: true }];
    const res = await interceptor!(msgs, {
      chatId: "chat-phase",
      userId: "user-v6",
      generationType: "normal",
      signal: abortController.signal,
    });
    expect(res).toBe(msgs);
    expect(sent.some((m) => m.type === "turn_phase" && m.phase === null)).toBe(true);
  });

  test("bundles reconciled [Physical Space & Blocking] inside [LumiWorld Director] and runs optional background post-reply sync", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      worldStateEnabled: true,
      spatialTrackingEnabled: true,
      injectSpatialInDirectorBlock: true,
      backgroundSpatialSync: true,
    });
    const origRaw = (globalThis as any).spindle.generate.raw;
    let callNum = 0;
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      callNum += 1;
      generatedMessages.push(input.messages);
      if (callNum === 1) {
        return {
          content: JSON.stringify({
            director_note: "Have Ada set the lantern down and lean across the desk.",
            state_patch: {
              location: "Dim Study",
              space: {
                layout_notes: "Desk faces doorway",
                zones_add: ["Oak Desk", "Doorway"],
                actors_upsert: [
                  { name: "Ada", zone: "Oak Desk", posture: "seated", orientation: "facing User", holding: "lantern" },
                  { name: "User", zone: "Doorway", posture: "standing", orientation: "facing Ada" },
                ],
              },
            },
          }),
        };
      }
      // Second call: background post-reply sync extracting the assistant's movement.
      return {
        content: JSON.stringify({
          spatial_patch: {
            actors_upsert: [{ name: "Ada", zone: "Oak Desk", posture: "leaning forward on palms", holding: "none" }],
            objects_upsert: [{ name: "Brass Lantern", zone: "Oak Desk", state: "resting on blotter" }],
          },
        }),
      };
    };
    try {
      beginGeneration("chat-space", "gen-sp1", "user-v6");
      const result = await interceptor!(
        [
          { role: "system", content: "Base system" },
          { role: "user", content: "I stay by the doorway.", __isChatHistory: true },
        ],
        { chatId: "chat-space", userId: "user-v6", generationType: "normal" },
      );
      const injected = result.messages[result.breakdown[0].messageIndex];
      expect(injected.content).toContain("[LumiWorld Director]");
      expect(injected.content).toContain("[Physical Space & Blocking]");
      expect(injected.content).toContain("- Oak Desk: Ada (seated; facing User; holding lantern)");
      expect(injected.content).toContain("- Doorway: User (standing; facing Ada)");

      // Assistant reply lands -> triggers async background spatial sync.
      emitEvent("GENERATION_ENDED", {
        generationId: "gen-sp1",
        chatId: "chat-space",
        messageId: "msg-sp1",
        content: "Ada sets the brass lantern on the blotter and leans forward on her palms.",
      }, "user-v6");
      await new Promise((r) => setTimeout(r, 20));

      const doc = stored.get("chats/chat-space/world.json") as any;
      expect(doc.state.space.actors.find((a: any) => a.name === "Ada").posture).toBe("leaning forward on palms");
      expect(doc.state.space.objects[0].name).toBe("Brass Lantern");
      expect(doc.checkpoints[0].state.space.objects[0].name).toBe("Brass Lantern");
    } finally {
      (globalThis as any).spindle.generate.raw = origRaw;
    }
  });

  test("does not let a leftover stale generationId block future World State commits when context carries the new generationId", async () => {
    stored.set("global/settings.json", { ...baseSettings, worldStateEnabled: true });
    // Simulate a previous generation that started and never emitted GENERATION_ENDED/STOPPED.
    beginGeneration("chat-stale-gen", "gen-abandoned", "user-v6");
    // Now a fresh turn runs whose interceptor context carries the new generationId directly.
    await interceptor!(
      [
        { role: "system", content: "Base system" },
        { role: "user", content: "We step into the courtyard.", __isChatHistory: true },
      ],
      { chatId: "chat-stale-gen", userId: "user-v6", generationId: "gen-fresh", generationType: "normal" },
    );
    emitEvent("GENERATION_ENDED", {
      generationId: "gen-fresh",
      chatId: "chat-stale-gen",
      messageId: "msg-fresh",
      content: "The fountain echoes in the quiet courtyard.",
    }, "user-v6");
    await new Promise((r) => setTimeout(r, 10));

    const doc = stored.get("chats/chat-stale-gen/world.json") as any;
    expect(doc?.state?.turn).toBe(1);
    expect(sent.some((m) => m.type === "world_state_updated" && m.chatId === "chat-stale-gen" && m.worldState.turn === 1)).toBe(true);
  });

  test("commits Director state_patch and spatial_patch even when Jev verification is unverified or scene_state_tracking says false", async () => {
    stored.set("global/settings.json", {
      ...baseSettings,
      worldStateEnabled: true,
      spatialTrackingEnabled: true,
      jev: {
        ...DEFAULT_SETTINGS.jev,
        enabled: true,
        connectionId: "decision-1",
        gatePolicy: { continuity_guard: { fallback: "accept" } },
      },
    });
    const origRaw = (globalThis as any).spindle.generate.raw;
    const origEval = (globalThis as any).spindle.decisions.evaluate;
    (globalThis as any).spindle.generate.raw = async () => ({
      content: JSON.stringify({
        director_note: "Have the rain intensify across the courtyard.",
        thread_label: "Courtyard standoff",
        state_patch: { location: "Stone Courtyard", danger_delta: 1, tension_delta: 1, characters_add: ["Rook"] },
        spatial_patch: { actors_upsert: [{ name: "Rook", zone: "fountain rim", posture: "crouched" }] },
      }),
    });
    (globalThis as any).spindle.decisions.evaluate = async (input: any) => {
      const answers: Record<string, any> = {};
      for (const gateId of Object.keys(input.questions ?? {})) {
        if (gateId === "smart_trigger") answers[gateId] = { type: "noul", noul: 0.95 };
        else if (gateId === "continuity_guard") answers[gateId] = { type: "choice", choice: "uncertain", probabilities: { uncertain: 0.9 }, confidence: 0.9 };
        else if (gateId === "scene_state_tracking") answers[gateId] = { type: "noul", noul: 0.05 };
        else if (gateId === "player_agency") answers[gateId] = { type: "noul", noul: 0.05 };
        else answers[gateId] = { type: "choice", choice: "clean", probabilities: { clean: 0.95 }, confidence: 0.95 };
      }
      return { model: "jev-test", answers, usage: { input_tokens: 10, output_tokens: 2 } };
    };
    try {
      beginGeneration("chat-jev-noveto", "gen-noveto", "user-v6");
      await interceptor!(
        [
          { role: "system", content: "Base system" },
          { role: "user", content: "I step into the courtyard.", __isChatHistory: true },
        ],
        { chatId: "chat-jev-noveto", userId: "user-v6", generationId: "gen-noveto", generationType: "normal" },
      );
      emitEvent("GENERATION_ENDED", {
        generationId: "gen-noveto",
        chatId: "chat-jev-noveto",
        messageId: "msg-noveto",
        content: "Rain sweeps over the stone courtyard.",
      }, "user-v6");
      await new Promise((r) => setTimeout(r, 15));

      const doc = stored.get("chats/chat-jev-noveto/world.json") as any;
      expect(doc?.state?.turn).toBe(1);
      expect(doc?.state?.location).toBe("Stone Courtyard");
      expect(doc?.state?.danger).toBe(1);
      expect(doc?.state?.tension).toBe(1);
      expect(doc?.state?.characters).toEqual(["Rook"]);
      expect(doc?.state?.threads?.[0]?.label).toBe("Courtyard standoff");
      expect(doc?.state?.space?.actors?.[0]?.zone).toBe("fountain rim");
    } finally {
      (globalThis as any).spindle.generate.raw = origRaw;
      (globalThis as any).spindle.decisions.evaluate = origEval;
    }
  });

  test("fetches long-term chat memories once when enabled, injects them to Director and Jev, and skips them when disabled or Jev skips", async () => {
    const origGetMemories = (globalThis as any).spindle.chats.getMemories;
    const origRaw = (globalThis as any).spindle.generate.raw;
    const origEval = (globalThis as any).spindle.decisions.evaluate;
    let memoryCalls = 0;
    const seenDirectorMessages: any[] = [];
    const seenJevStates: any[] = [];
    (globalThis as any).spindle.chats.getMemories = async (chatId: string, opts?: { userId?: string }) => {
      memoryCalls += 1;
      return {
        enabled: true,
        count: 1,
        formatted: `[Recalled from ${chatId} for ${opts?.userId}] The caretaker hid the observatory key behind the barometer.`,
        chunks: [],
      };
    };
    (globalThis as any).spindle.generate.raw = async (input: any) => {
      seenDirectorMessages.push(input.messages);
      return { content: '{"director_note":"Have the caretaker glance nervously toward the barometer."}' };
    };
    (globalThis as any).spindle.decisions.evaluate = async (input: any) => {
      seenJevStates.push(input.state);
      const answers: Record<string, any> = {};
      for (const gateId of Object.keys(input.questions ?? {})) {
        if (gateId === "smart_trigger") answers[gateId] = { type: "noul", noul: 0.92 };
        else if (gateId === "context_filter") answers[gateId] = { type: "choice", choice: "history_only", probabilities: { history_only: 0.9 }, confidence: 0.9 };
        else if (gateId === "player_agency") answers[gateId] = { type: "noul", noul: 0.04 };
        else answers[gateId] = { type: "choice", choice: "clean", probabilities: { clean: 0.95 }, confidence: 0.95 };
      }
      return { model: "jev-test", answers, usage: { input_tokens: 10, output_tokens: 2 } };
    };

    try {
      // 1. Both Director and Jev opt into chat memories -> fetched exactly once and preserved past context_filter.
      stored.set("global/settings.json", {
        ...baseSettings,
        includeChatMemories: true,
        jev: { ...DEFAULT_SETTINGS.jev, enabled: true, connectionId: null, includeChatMemories: true },
      });
      await interceptor!(
        [{ role: "user", content: "I check the study wall.", __isChatHistory: true }],
        { chatId: "chat-mem-1", userId: "user-v6", generationType: "normal" },
      );
      expect(memoryCalls).toBe(1);
      expect(seenJevStates[0]?.chat_memories).toContain("observatory key behind the barometer");
      const directorPromptText = JSON.stringify(seenDirectorMessages[0]);
      expect(directorPromptText).toContain("Chat Memories");
      expect(directorPromptText).toContain("observatory key behind the barometer");

      // 2. When Jev skips the turn and only Director has includeChatMemories, getMemories is not called at all.
      memoryCalls = 0;
      stored.set("global/settings.json", {
        ...baseSettings,
        includeChatMemories: true,
        jev: { ...DEFAULT_SETTINGS.jev, enabled: true, connectionId: null, includeChatMemories: false },
      });
      (globalThis as any).spindle.decisions.evaluate = async () => ({
        model: "jev-test",
        answers: { smart_trigger: { type: "noul", noul: 0.05 } },
      });
      await interceptor!(
        [{ role: "user", content: "I nod quietly.", __isChatHistory: true }],
        { chatId: "chat-mem-skip", userId: "user-v6", generationType: "normal" },
      );
      expect(memoryCalls).toBe(0);
    } finally {
      (globalThis as any).spindle.chats.getMemories = origGetMemories;
      (globalThis as any).spindle.generate.raw = origRaw;
      (globalThis as any).spindle.decisions.evaluate = origEval;
    }
  });

  test("handles USER_LOGGED_OUT without errors and clears stale fallback user routing", async () => {
    await messageHandler!({ type: "ready", chatId: "chat-logout" }, "user-logout-test");
    sent.length = 0;
    emitEvent("USER_LOGGED_OUT", { userId: "user-logout-test", sessionId: "sess-1", reason: "logout" }, "user-logout-test");
    // A subsequent CHAT_SWITCHED without an explicit eventUserId should not route to the logged-out user.
    emitEvent("CHAT_SWITCHED", { chatId: "chat-after-logout" });
    await new Promise((r) => setTimeout(r, 10));
    expect(sent.length).toBe(0);
  });
});
