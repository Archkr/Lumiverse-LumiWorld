import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYSTEM_TEMPLATE,
  KeyedOperationLock,
  MAX_DIRECTOR_TIMEOUT_MS,
  PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE,
  PREVIOUS_DEFAULT_SYSTEM_TEMPLATE,
  PREVIOUS_DEFAULT_USER_TEMPLATE,
  PRE_CONTEXT_DEFAULT_USER_TEMPLATE,
  PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE,
  appendRunLog,
  buildBackgroundSpatialSyncMessages,
  buildControllerMessages,
  chatNotesPath,
  currentUserContextMessages,
  buildInjectedDirective,
  describeEmptyControllerResponse,
  extractControllerResponseText,
  formatPromptForController,
  insertInjectedDirective,
  normalizeChatNotes,
  normalizeRunLog,
  normalizeSettings,
  parseControllerDirective,
  parseControllerDirectiveFromResponse,
  parseControllerOutputFromResponse,
  parseControllerStatePatch,
  parseControllerThreadLabelFromResponse,
  parseSpatialPatch,
  resolveControllerTarget,
  resolveWorldInfoContextMessages,
  extractActivatedWorldInfoEntries,
  resolveIdentityMacros,
  selectChatHistoryMessagesForController,
  selectControllerMessagesForController,
  serializeMessageContent,
  shouldInterceptGeneration,
  type LlmMessageLike,
  type RunLogEntry,
} from "./shared";

describe("settings normalization", () => {
  test("clamps numeric settings and restores empty templates", () => {
    const settings = normalizeSettings({
      enabled: true,
      connectionId: "  conn-1 ",
      modelOverride: "  controller-model ",
      temperature: 9,
      maxTokens: 2,
      timeoutMs: 500,
      maxInputChars: 20,
      historyMessageLimit: -4,
      includeWorldInfoEntries: true,
      includeUserPersona: false,
      includeCharacter: false,
      generationTypes: ["normal", "quiet", "swipe", "normal"],
      additionalNotes: "  remember the silver key ",
      systemTemplate: "",
      userTemplate: "",
      runLogLimit: 999,
    });

    expect(settings.enabled).toBe(true);
    expect(settings.connectionId).toBe("conn-1");
    expect(settings.modelOverride).toBe("controller-model");
    expect(settings.temperature).toBe(2);
    expect("maxTokens" in settings).toBe(false);
    expect(settings.timeoutMs).toBe(1000);
    expect(settings.maxInputChars).toBe(4000);
    expect(settings.historyMessageLimit).toBe(0);
    expect(settings.includeWorldInfoEntries).toBe(true);
    expect(settings.includeUserPersona).toBe(false);
    expect(settings.includeCharacter).toBe(false);
    expect(settings.generationTypes).toEqual(["normal", "swipe"]);
    expect(settings.additionalNotes).toBe("remember the silver key");
    expect(settings.systemTemplate).toBe(DEFAULT_SETTINGS.systemTemplate);
    expect(settings.userTemplate).toBe(DEFAULT_SETTINGS.userTemplate);
    expect(settings.runLogLimit).toBe(50);
    // A settings file written before v0.5 must load with Jev off.
    expect(settings.jev).toEqual(DEFAULT_SETTINGS.jev);
    expect(settings.jev.enabled).toBe(false);
  });

  test("normalizes the Jev section and clamps its numeric fields", () => {
    const settings = normalizeSettings({
      jev: {
        enabled: true,
        connectionId: "  decisions-1  ",
        model: "  ~typesafe/jev-latest  ",
        timeoutMs: 999999,
        maxStateChars: 5,
        historyMessageLimit: 900,
        minConfidence: 4,
        worldStateEnabled: false,
        gatePolicy: {},
      },
    });

    expect(settings.jev.enabled).toBe(true);
    expect(settings.jev.connectionId).toBe("decisions-1");
    expect(settings.jev.model).toBe("~typesafe/jev-latest");
    expect(settings.jev.timeoutMs).toBe(30000);
    expect(settings.jev.maxStateChars).toBe(2000);
    expect(settings.jev.historyMessageLimit).toBe(24);
    expect(settings.jev.minConfidence).toBe(1);
    expect(settings.jev.worldStateEnabled).toBe(false);
  });

  test("migrates old Jev context from Director settings, then keeps explicit Jev switches independent", () => {
    const legacy = normalizeSettings({
      includeCharacter: false, includeUserPersona: true, includeWorldInfoEntries: true,
      jev: { enabled: true },
    });
    expect([legacy.jev.includeCharacter, legacy.jev.includeUserPersona, legacy.jev.includeWorldInfoEntries])
      .toEqual([false, true, true]);
    const independent = normalizeSettings({
      ...legacy,
      includeCharacter: true, includeUserPersona: false, includeWorldInfoEntries: false,
    });
    expect([independent.jev.includeCharacter, independent.jev.includeUserPersona, independent.jev.includeWorldInfoEntries])
      .toEqual([false, true, true]);
  });

  test("migrates old provider settings without carrying the obsolete provider model", () => {
    for (const legacyTarget of [{ provider: "openrouter" }, { baseUrlOverride: "https://example.test/api" }]) {
      const settings = normalizeSettings({ jev: {
        ...legacyTarget,
        enabled: true, model: "typesafe/jev-1.13", retryOnRateLimit: true,
        includeCharacter: false, timeoutMs: 60000, minConfidence: 0.7,
        gatePolicy: { smart_trigger: { enabled: false } },
      } });
      expect(settings.jev.connectionId).toBeNull();
      expect(settings.jev.model).toBe("");
      expect(settings.jev.enabled).toBe(true);
      expect(settings.jev.includeCharacter).toBe(false);
      expect(settings.jev.timeoutMs).toBe(30000);
      expect(settings.jev.minConfidence).toBe(0.7);
      expect(settings.jev.gatePolicy.smart_trigger).toEqual({ enabled: false });
      expect("provider" in settings.jev).toBe(false);
      expect("baseUrlOverride" in settings.jev).toBe(false);
      expect("retryOnRateLimit" in settings.jev).toBe(false);
    }
  });

  test("preserves Decision model IDs for default and explicit connections", () => {
    for (const connectionId of [null, "decisions-1"]) {
      const settings = normalizeSettings({ jev: {
        connectionId, provider: "openrouter", model: "~typesafe/jev-latest",
      } });
      expect(settings.jev.connectionId).toBe(connectionId);
      expect(settings.jev.model).toBe("~typesafe/jev-latest");
      expect(normalizeSettings(settings)).toEqual(settings);
    }
    expect(normalizeSettings({ jev: { connectionId: "  " } }).jev.connectionId).toBeNull();
    expect(normalizeSettings({ jev: { model: "custom/model" } }).jev.model).toBe("custom/model");
  });

  test("drops malformed gate policy entries", () => {
    const settings = normalizeSettings({
      jev: {
        gatePolicy: {
          smart_trigger: { enabled: false, threshold: 0.8, fallback: "skip" },
          rounded: { threshold: 9 },
          bad_fallback: { fallback: "explode" },
          empty: {},
          "  ": { enabled: true },
        },
      },
    });

    expect(settings.jev.gatePolicy.smart_trigger).toEqual({ enabled: false, threshold: 0.8, fallback: "skip" });
    expect(settings.jev.gatePolicy.rounded).toEqual({ threshold: 1 });
    expect(settings.jev.gatePolicy.bad_fallback).toBeUndefined();
    expect(settings.jev.gatePolicy.empty).toBeUndefined();
    expect(Object.keys(settings.jev.gatePolicy)).toEqual(["smart_trigger", "rounded"]);
  });

  test("normalizes the optional strong Director target", () => {
    const settings = normalizeSettings({
      strongConnectionId: "  conn-strong  ",
      strongModelOverride: "  big-model  ",
    });
    expect(settings.strongConnectionId).toBe("conn-strong");
    expect(settings.strongModelOverride).toBe("big-model");
    const cleared = normalizeSettings({ strongConnectionId: "   ", strongModelOverride: "" });
    expect(cleared.strongConnectionId).toBeNull();
    expect(cleared.strongModelOverride).toBe("");
  });

  test("preserves a previous custom prompt as a named preset", () => {
    const migrated = normalizeSettings({
      systemTemplate: "Legacy system {{prompt}}",
      userTemplate: "Legacy user {{prompt}}",
    });
    expect(migrated.activePromptPresetId).toBe("imported");
    expect(migrated.promptPresets).toEqual([{
      id: "imported", name: "Previous custom prompt",
      systemTemplate: "Legacy system {{prompt}}", userTemplate: "Legacy user {{prompt}}",
    }]);
    expect(migrated.systemTemplate).toBe("Legacy system {{prompt}}");
  });

  test("switches prompt pairs while keeping the built-in pair immutable", () => {
    const presets = [
      { id: "a", name: "A", systemTemplate: "System A", userTemplate: "User A {{prompt}}" },
      { id: "b", name: "B", systemTemplate: "System B", userTemplate: "User B {{prompt}}" },
    ];
    const a = normalizeSettings({ promptPresets: presets, activePromptPresetId: "a" });
    const b = normalizeSettings({ ...a, activePromptPresetId: "b" });
    const builtin = normalizeSettings({ ...b, activePromptPresetId: "builtin",
      systemTemplate: "Attempted overwrite", userTemplate: "Attempted overwrite" });
    expect([a.systemTemplate, a.userTemplate]).toEqual(["System A", "User A {{prompt}}"]);
    expect([b.systemTemplate, b.userTemplate]).toEqual(["System B", "User B {{prompt}}"]);
    expect([builtin.systemTemplate, builtin.userTemplate]).toEqual([
      DEFAULT_SETTINGS.systemTemplate, DEFAULT_SETTINGS.userTemplate,
    ]);
    expect(builtin.promptPresets).toEqual(presets);
  });

  test("migrates previous built-in controller templates", () => {
    const settings = normalizeSettings({
      systemTemplate: PREVIOUS_DEFAULT_SYSTEM_TEMPLATE,
      userTemplate: PREVIOUS_DEFAULT_USER_TEMPLATE,
    });

    expect(settings.systemTemplate).toBe(DEFAULT_SETTINGS.systemTemplate);
    expect(settings.userTemplate).toBe(DEFAULT_SETTINGS.userTemplate);
  });

  test("migrates pre-rebrand built-in controller template", () => {
    const settings = normalizeSettings({
      systemTemplate: PRE_REBRAND_DEFAULT_SYSTEM_TEMPLATE,
      userTemplate: PRE_CONTEXT_DEFAULT_USER_TEMPLATE,
    });

    expect(settings.systemTemplate).toBe(DEFAULT_SETTINGS.systemTemplate);
    expect(settings.userTemplate).toBe(DEFAULT_SETTINGS.userTemplate);
  });

  test("upgrades the previous built-in template to request structured thread names", () => {
    const previous = PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE
      .replace('{"director_note":"...","thread_label":"optional short name of the specific story thread developed"}', '{"director_note":"..."}')
      .replace("Omit thread_label when no specific thread can be named. Plain text is acceptable if needed. Keep the note under {{maxDirectiveChars}} characters.",
        "Plain text is acceptable if needed. Keep it under {{maxDirectiveChars}} characters.");
    const settings = normalizeSettings({ systemTemplate: previous });
    expect(settings.activePromptPresetId).toBe("builtin");
    expect(settings.systemTemplate).toBe(DEFAULT_SYSTEM_TEMPLATE);
  });

  test("migrates the built-in capped template and ignores its old token setting", () => {
    const settings = normalizeSettings({
      systemTemplate: PRE_OUTPUT_CAP_DEFAULT_SYSTEM_TEMPLATE,
      maxTokens: 420,
    });
    expect(settings.systemTemplate).toBe(DEFAULT_SYSTEM_TEMPLATE);
    expect("maxTokens" in settings).toBe(false);
  });

  test("uses Lumiverse's real five-minute interceptor ceiling", () => {
    expect(normalizeSettings({ timeoutMs: 600000 }).timeoutMs).toBe(MAX_DIRECTOR_TIMEOUT_MS);
  });

  test("keeps an explicit empty generation selection", () => {
    expect(normalizeSettings({ generationTypes: [] }).generationTypes).toEqual([]);
    expect(normalizeSettings({ generationTypes: ["quiet"] }).generationTypes).toEqual([]);
    expect(normalizeSettings({}).generationTypes).toEqual(DEFAULT_SETTINGS.generationTypes);
  });
});

describe("operation locks", () => {
  test("allows unrelated chats while blocking duplicate Director work", () => {
    const lock = new KeyedOperationLock();
    expect(lock.acquire("user-a:chat-1")).toBe(true);
    expect(lock.acquire("user-a:chat-1")).toBe(false);
    expect(lock.acquire("user-a:chat-2")).toBe(true);
    expect(lock.acquire("sweep")).toBe(true);
    expect(lock.acquire("sweep")).toBe(false);
    lock.release("user-a:chat-1");
    lock.release("sweep");
    expect(lock.acquire("user-a:chat-1")).toBe(true);
    expect(lock.acquire("sweep")).toBe(true);
  });
});

describe("generation gating", () => {
  test("skips disabled and quiet/background generation types", () => {
    const disabled = normalizeSettings({ enabled: false });
    expect(shouldInterceptGeneration(disabled, "normal").intercept).toBe(false);

    const enabled = normalizeSettings({ enabled: true });
    expect(shouldInterceptGeneration(enabled, "normal").intercept).toBe(true);
    expect(shouldInterceptGeneration(enabled, "quiet").intercept).toBe(false);
  });
  test("does not intercept when every reply type is unchecked", () => {
    const settings = normalizeSettings({ enabled: true, generationTypes: [] });
    for (const type of ["normal", "continue", "regenerate", "swipe", "impersonate"]) {
      expect(shouldInterceptGeneration(settings, type).intercept).toBe(false);
    }
  });
});

describe("connection/model resolution", () => {
  test("uses model override when provided", () => {
    const settings = normalizeSettings({ connectionId: "conn-1", modelOverride: "override-model" });
    const target = resolveControllerTarget(settings, {
      id: "conn-1",
      name: "Controller",
      provider: "custom",
      model: "connection-model",
      isDefault: false,
      hasApiKey: true,
    });

    expect(target.ok).toBe(true);
    if (target.ok) {
      expect(target.model).toBe("override-model");
      expect(target.provider).toBe("custom");
    }
  });

  test("rejects missing connection or model", () => {
    expect(resolveControllerTarget(normalizeSettings({ connectionId: null }), null).ok).toBe(false);
    expect(
      resolveControllerTarget(normalizeSettings({ connectionId: "conn-1" }), {
        id: "conn-1",
        name: "No model",
        provider: "custom",
        model: "",
        isDefault: false,
        hasApiKey: true,
      }).ok,
    ).toBe(false);
  });

});

describe("message serialization and prompt trimming", () => {
  test("serializes multimodal/tool parts into textual placeholders", () => {
    const text = serializeMessageContent([
      { type: "text", text: "look" },
      { type: "image", mime_type: "image/png" },
      { type: "tool_use", name: "search", input: { q: "storm" } },
      { type: "tool_result", tool_use_id: "abc", content: "found" },
    ]);

    expect(text).toContain("look");
    expect(text).toContain("[image:image/png]");
    expect(text).toContain("[tool_use:search");
    expect(text).toContain("[tool_result:abc]");
  });

  test("preserves leading system context and the recent tail under cap", () => {
    const messages: LlmMessageLike[] = [
      { role: "system", content: "IMPORTANT SYSTEM CONTEXT" },
      ...Array.from({ length: 18 }, (_, index) => ({
        role: index % 2 === 0 ? "user" : "assistant",
        content: `older-${index} ${"x".repeat(180)}`,
      }) as LlmMessageLike),
      { role: "user", content: "LATEST USER TURN SHOULD REMAIN" },
    ];

    const snapshot = formatPromptForController(messages, 1600);
    expect(snapshot.truncated).toBe(true);
    expect(snapshot.prompt.length).toBeLessThanOrEqual(1600);
    expect(snapshot.prompt).toContain("IMPORTANT SYSTEM CONTEXT");
    expect(snapshot.prompt).toContain("LATEST USER TURN SHOULD REMAIN");
    expect(snapshot.prompt).toContain("omitted");
  });

  test("selects only recent Lumiverse chat-history messages for the controller", () => {
    const messages: LlmMessageLike[] = [
      { role: "system", content: "persona scaffold" },
      { role: "user", content: "old user", __isChatHistory: true },
      { role: "assistant", content: "old assistant", __isChatHistory: true },
      { role: "system", content: "non-chat injected block" },
      { role: "user", content: "recent user", sourceIndexInChat: 12 },
      { role: "assistant", content: "recent assistant", sourceMessageId: "message-13" },
      { role: "system", content: "post-history instruction" },
    ];

    const selected = selectChatHistoryMessagesForController(messages, 2);
    expect(selected.map((message) => message.content)).toEqual(["recent user", "recent assistant"]);
    expect(selectChatHistoryMessagesForController(messages, 0)).toEqual([]);
  });

  test("keeps the latest marked player action outside trimmed history and excludes unmarked user blocks", () => {
    const messages: LlmMessageLike[] = [
      { role: "user", content: "I photograph Shido.", __isChatHistory: true },
      { role: "assistant", content: "The room reacts.", __isChatHistory: true },
      { role: "user", content: "Do not move my character for me." },
      { role: "user", content: "<my_self_reasoning>Internal prompt block</my_self_reasoning>" },
      { role: "user", content: "World Info text", __isWorldInfoEntry: true },
    ];
    expect(selectChatHistoryMessagesForController(messages, 1)).toHaveLength(1);
    const current = currentUserContextMessages(messages, 10000);
    expect(current.map((message) => String(message.content))).toEqual([
      expect.stringContaining("I photograph Shido."),
    ]);
    expect(JSON.stringify(current)).not.toContain("Do not move my character for me.");
    expect(JSON.stringify(current)).not.toContain("Internal prompt block");
    expect(JSON.stringify(current)).not.toContain("World Info text");
  });

  test("builds controller input from resolved context blocks and recent chat history", () => {
    const messages: LlmMessageLike[] = [
      { role: "system", content: "old lore", __isWorldInfoEntry: true },
      { role: "user", content: "old user", __isChatHistory: true },
      { role: "assistant", content: "recent assistant", __isChatHistory: true },
      { role: "system", content: "new lore", __isWorldInfoEntry: true },
      { role: "user", content: "recent user", __isChatHistory: true },
    ];
    const contextMessages: LlmMessageLike[] = [
      { role: "system", content: "Persona text" },
      { role: "system", content: "new lore" },
    ];
    const selected = selectControllerMessagesForController(
      messages,
      normalizeSettings({ historyMessageLimit: 2, includeWorldInfoEntries: true }),
      contextMessages,
    );

    expect(selected.map((message) => message.content)).toEqual([
      "Persona text",
      "new lore",
      "recent assistant",
      "recent user",
    ]);
  });
});

describe("activated World Info context", () => {
  test("resolves identity macros using Lumiverse-style fallbacks", () => {
    expect(resolveIdentityMacros("{{user}} and {{char}}", { userName: "Alice", characterName: "Bob" })).toBe("Alice and Bob");
    expect(resolveIdentityMacros("{{ USER }} watches {{ CHAR }}", { userName: "Alice", characterName: "Bob" })).toBe("Alice watches Bob");
    expect(resolveIdentityMacros("{{user}} / {{char}}", {})).toBe("User / Character");
  });

  test("extracts unique activated entry ids from interceptor context", () => {
    const entries = extractActivatedWorldInfoEntries({
      activatedWorldInfo: [
        { id: "wi-1", comment: "Storm", keys: ["rain"] },
        { id: "wi-1", comment: "Duplicate" },
        { id: "  " },
        { id: "wi-2", source: "vector", score: 0.12 },
      ],
    });

    expect(entries.map((entry) => entry.id)).toEqual(["wi-1", "wi-2"]);
    expect(entries[0].comment).toBe("Storm");
  });

  test("fetches activated entry content for controller-only context", async () => {
    const result = await resolveWorldInfoContextMessages({
      messages: [],
      settings: normalizeSettings({ includeWorldInfoEntries: true }),
      context: { activatedWorldInfo: [{ id: "wi-1", comment: "Storm front" }] },
      canFetchWorldBooks: true,
      fetchEntry: async (entryId) => ({
        id: entryId,
        content: "The storm is listening through {{user}}'s glass.",
        comment: "Storm front",
        role: "system",
      }),
      identity: { userName: "Alice", characterName: "Bob" },
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].content).toBe("The storm is listening through Alice's glass.");
    expect(result.messages[0].__lumiWorldContextLabel).toBe("World Info: Storm front");
    expect(result.diagnostics).toEqual({
      activatedEntryCount: 1,
      fetchedEntryCount: 1,
      fallbackTaggedEntryCount: 0,
      fetchError: null,
    });
  });

  test("falls back to tagged prompt entries when World Books fetching is unavailable", async () => {
    const result = await resolveWorldInfoContextMessages({
      messages: [
        { role: "system", content: "Tagged lore for {{user}}", __isWorldInfoEntry: true },
        { role: "user", content: "Chat turn", __isChatHistory: true },
      ],
      settings: normalizeSettings({ includeWorldInfoEntries: true }),
      context: { activatedWorldInfo: [{ id: "wi-1", comment: "Tagged" }] },
      canFetchWorldBooks: false,
      identity: { userName: "Alice" },
    });

    expect(result.messages.map((message) => message.content)).toEqual(["Tagged lore for Alice"]);
    expect(result.diagnostics).toEqual({
      activatedEntryCount: 1,
      fetchedEntryCount: 0,
      fallbackTaggedEntryCount: 1,
      fetchError: null,
    });
  });

  test("dedupes activated entries, skips empty content, and records fetch errors", async () => {
    const result = await resolveWorldInfoContextMessages({
      messages: [{ role: "system", content: "Fallback lore", __isWorldInfoEntry: true }],
      settings: normalizeSettings({ includeWorldInfoEntries: true }),
      context: {},
      canFetchWorldBooks: true,
      fetchActivated: async () => [{ id: "wi-1" }, { id: "wi-1" }, { id: "wi-2" }, { id: "wi-3" }],
      fetchEntry: async (entryId) => {
        if (entryId === "wi-1") return { id: entryId, content: "Same lore", comment: "One" };
        if (entryId === "wi-2") return { id: entryId, content: "   ", comment: "Empty" };
        throw new Error("entry lookup failed");
      },
    });

    expect(result.messages.map((message) => message.content)).toEqual(["Same lore"]);
    expect(result.diagnostics.activatedEntryCount).toBe(3);
    expect(result.diagnostics.fetchedEntryCount).toBe(1);
    expect(result.diagnostics.fallbackTaggedEntryCount).toBe(0);
    expect(result.diagnostics.fetchError).toBe("entry lookup failed");
  });
});

describe("controller prompt and directive parsing", () => {
  test("renders controller templates", () => {
    const messages = buildControllerMessages(
      normalizeSettings({
        systemTemplate: "System sees {{generationType}} for {{user}}",
        userTemplate: "Prompt={{prompt}} Chat={{chatId}} Max={{maxDirectiveChars}} Char={{char}}",
      }),
      { prompt: "hello", truncated: false, originalChars: 5, includedChars: 5, messageCount: 1 },
      { generationType: "swipe", chatId: "chat-1", connectionId: "conn-1", timestamp: "now", user: "Alice", char: "Bob" },
    );

    expect(messages[0].content).toContain("System sees swipe for Alice");
    expect(messages[0].content).toContain("Only marked chat history establishes what has happened");
    expect(messages[1].content).toContain("Prompt=hello");
    expect(messages[1].content).toContain("Chat=chat-1");
    expect(messages[1].content).toContain("Max=no fixed limit");
    expect(messages[1].content).toContain("Char=Bob");
  });

  test("adds controller-only additional notes when templates do not place them", () => {
    const messages = buildControllerMessages(
      normalizeSettings({ additionalNotes: "{{user}} knows the tower bell is already cracked." }),
      { prompt: "hello", truncated: false, originalChars: 5, includedChars: 5, messageCount: 1 },
      { generationType: "normal", chatId: "chat-1", connectionId: "conn-1", timestamp: "now", user: "Alice" },
    );

    expect(messages).toHaveLength(3);
    expect(messages[1].role).toBe("system");
    expect(messages[1].content).toContain("Alice knows the tower bell is already cracked.");
  });

  test("always sends additional notes as a controller-only system message", () => {
    const messages = buildControllerMessages(
      normalizeSettings({
        additionalNotes: "Only the steward knows.",
        userTemplate: "Notes={{additionalNotes}} Prompt={{prompt}}",
      }),
      { prompt: "hello", truncated: false, originalChars: 5, includedChars: 5, messageCount: 1 },
      { generationType: "normal", chatId: "chat-1", connectionId: "conn-1", timestamp: "now" },
    );

    expect(messages).toHaveLength(3);
    expect(messages[1].role).toBe("system");
    expect(messages[1].content).toContain("Only the steward knows.");
    expect(messages[2].content).toContain("Notes=");
    expect(messages[2].content).not.toContain("Only the steward knows.");
  });

  test("parses json, fenced json, and plain text directives", () => {
    expect(parseControllerDirective('{"director_note":"The lights fail."}')).toBe("The lights fail.");
    expect(parseControllerDirective("```json\n{\"directive\":\"Fog rolls in.\"}\n```")).toBe("Fog rolls in.");
    expect(parseControllerDirective("Let the floorboards creak once.")).toBe("Let the floorboards creak once.");
    expect(parseControllerDirective('{"thread_label":"Nia suspects Woodman"}')).toBeNull();
    expect(parseControllerThreadLabelFromResponse({ content: '{"director_note":"Let Nia press her question.","thread_label":"Nia suspects Woodman"}' })).toBe("Nia suspects Woodman");
    expect(parseControllerThreadLabelFromResponse({ content: "Let Nia press her question." })).toBeNull();
  });

  test("keeps a Director note longer than the former 2200-character limit", () => {
    const note = "Advance the scene. ".repeat(300);
    expect(parseControllerDirective(JSON.stringify({ director_note: note }))).toBe(note.trim());
    expect(parseControllerDirectiveFromResponse({ choices: [{ message: { content: JSON.stringify({ director_note: note }) } }] })).toBe(note.trim());
  });

  test("extracts controller text from common provider response shapes", () => {
    expect(extractControllerResponseText({ content: "Use the rain." })).toBe("Use the rain.");
    expect(extractControllerResponseText({ choices: [{ message: { content: "{\"directive\":\"Lights flicker.\"}" } }] })).toBe(
      "{\"directive\":\"Lights flicker.\"}",
    );
    expect(extractControllerResponseText({ output: [{ content: [{ type: "output_text", text: "A hinge snaps." }] }] })).toBe(
      "A hinge snaps.",
    );
    expect(parseControllerDirectiveFromResponse({ choices: [{ message: { content: "{\"director_note\":\"Keep watch.\"}" } }] })).toBe(
      "Keep watch.",
    );
  });

  test("describes reasoning-only controller responses without model-specific advice", () => {
    const message = describeEmptyControllerResponse({
      choices: [{ message: { content: "", reasoning_content: "analysis only" }, finish_reason: "stop" }],
      usage: { completion_tokens_details: { reasoning_tokens: 820 } },
    });

    expect(message).toContain("reasoning-only output");
    expect(message).toContain("820 reasoning tokens");
    expect(message).not.toContain("/no_think");
    expect(message).not.toContain("model-specific");
  });

  test("builds private injected directive block", () => {
    const injected = buildInjectedDirective("The lock clicks from the other side.");
    expect(injected).toContain("[LumiWorld Director]");
    expect(injected).toContain("Do not mention LumiWorld");
    expect(injected).toContain("saved chat history is authoritative");
    expect(injected).toContain("The lock clicks");
  });
});

describe("run log retention", () => {
  test("prepends and trims run logs", () => {
    const oldRun: RunLogEntry = {
      id: "old",
      timestamp: 1,
      status: "success",
    };
    const nextRun: RunLogEntry = {
      id: "next",
      timestamp: 2,
      status: "error",
    };

    expect(appendRunLog([oldRun], nextRun, 1)).toEqual([nextRun]);
    expect(appendRunLog([oldRun], nextRun, 0)).toEqual([]);
  });

  test("retains only privacy-safe World Info diagnostics", () => {
    const runs = normalizeRunLog([
      {
        id: "run-1",
        timestamp: 10,
        status: "success",
        directivePreview: "A private directive preview.",
        worldInfoActivatedCount: 4,
        worldInfoFetchedCount: 3,
        worldInfoFallbackTaggedCount: 1,
        worldInfoFetchError: "one entry was missing",
        worldInfoContent: "must not survive normalization",
      },
    ]);

    expect(runs[0]).toMatchObject({
      worldInfoActivatedCount: 4,
      worldInfoFetchedCount: 3,
      worldInfoFallbackTaggedCount: 1,
      worldInfoFetchError: "one entry was missing",
    });
    expect("worldInfoContent" in (runs[0] as unknown as Record<string, unknown>)).toBe(false);
  });

  test("round-trips Jev gate diagnostics and drops malformed records", () => {
    const runs = normalizeRunLog([
      {
        id: "run-jev",
        timestamp: 20,
        status: "success",
        jev: {
          used: true,
          enabled: true,
          provider: "typesafe",
          model: "jev-latest",
          resolvedModel: "jev-1.13.0",
          status: "ok",
          error: null,
          requestCount: 2,
          inputTokens: 240,
          outputTokens: 24,
          costUsd: 0.00001,
          gatePhaseMs: 120,
          verifyPhaseMs: 90,
          gateCount: 2,
          fallbackCount: 1,
          escalatedCount: 0,
          stateChars: 900,
          stateCompacted: false,
          gates: [
            {
              gateId: "smart_trigger", label: "Smart Director triggering", primitive: "noul", phase: "gate",
              value: true, probability: 0.95, confidence: 0.95, confidenceDerived: true,
              threshold: 0.6, escalated: false, usedFallback: false, fallback: "run",
            },
            { gateId: "healthy" },
            {
              gateId: "continuity_guard", label: "Continuity guard", primitive: "choice", phase: "verify",
              value: "violation", probability: 0.8, confidence: 0.8, confidenceDerived: false,
              threshold: 0.5, escalated: true, usedFallback: true, fallback: "soften",
              probabilities: { violation: 0.8, consistent: 0.2 }, note: "escalated",
            },
          ],
        },
      },
    ]);

    const jev = runs[0]?.jev;
    expect(jev?.used).toBe(true);
    expect(jev?.status).toBe("ok");
    expect(jev?.resolvedModel).toBe("jev-1.13.0");
    expect(jev?.inputTokens).toBe(240);
    expect(jev?.stateChars).toBe(900);
    // The malformed record is dropped rather than failing the whole entry.
    expect(jev?.gates).toHaveLength(2);
    expect(jev?.gates[0]?.value).toBe(true);
    expect(jev?.gates[1]?.probabilities).toEqual({ violation: 0.8, consistent: 0.2 });
    expect(jev?.gates[1]?.fallback).toBe("soften");
  });

  test("treats a corrupt Jev block as absent", () => {
    const runs = normalizeRunLog([
      { id: "run-junk", timestamp: 30, status: "success", jev: "not an object" },
      { id: "run-partial", timestamp: 31, status: "success", jev: { gates: "nope", inputTokens: "x" } },
    ]);
    // Runs are returned newest first.
    const partial = runs.find((run) => run.id === "run-partial")?.jev;
    expect(runs.find((run) => run.id === "run-junk")?.jev).toBeNull();
    expect(partial?.gates).toEqual([]);
    expect(partial?.inputTokens).toBeNull();
    expect(partial?.status).toBe("skipped");
    expect(partial?.requestCount).toBe(0);
  });

  test("preserves host-reported Decision provider names in historical diagnostics", () => {
    const runs = normalizeRunLog([
      { id: "decision-provider", timestamp: 30, status: "success", jev: {
        provider: "  proxy-provider  ", model: "~typesafe/jev-latest",
      } },
    ]);
    expect(runs[0]?.jev?.provider).toBe("proxy-provider");
    expect(runs[0]?.jev?.model).toBe("~typesafe/jev-latest");
  });

  test("round-trips full turn text and separate Jev passes", () => {
    const record = {
      gateId: "smart_trigger", label: "Smart Director triggering", primitive: "noul", phase: "gate",
      value: true, probability: 0.9, confidence: 0.9, confidenceDerived: true,
      threshold: 0.55, escalated: false, usedFallback: false, fallback: "run",
    };
    const runs = normalizeRunLog([{ id: "full-turn", timestamp: 99, status: "success", channel: "director",
      directorDurationMs: 77,
      trace: { chatId: "chat", generationId: "gen", dryRun: false, generationOutcome: "completed",
        generationError: null, messageId: "message", finalReply: "visible reply", worldStateOutcome: "saved",
        worldStateBeforeJson: '{"turn":1}', worldStateAfterJson: '{"turn":2}',
        settingsJson: '{"jev":{"enabled":true}}', incomingMessagesJson: '[{"content":"chat text"}]',
        directorMessagesJson: '[{"content":"prompt"}]', initialDirective: "draft",
        finalDirective: "revised", initialResponseJson: '{"content":"draft"}' },
      jev: { used: true, enabled: true, status: "ok", requestCount: 1, gates: [record],
        phases: [{ stage: "before_director", questionCount: 1, requestCount: 1, durationMs: 30,
          inputTokens: 10, outputTokens: 2, costUsd: 0.001, resolvedModel: "jev",
          stateChars: 100, stateCompacted: false, error: null, gates: [record],
          requestJson: '{"state":"chat text"}', responseJson: '[{"body":"response"}]' }],
        revision: { action: "soften", reason: "conflict", status: "revised", durationMs: 20,
          error: null, initialDirectivePreview: "draft", revisedDirectivePreview: "revised",
          unresolved: false, promptJson: '[{"content":"repair"}]', revisedDirective: "revised",
          responseJson: '{"content":"revised"}' } },
    }]);
    expect(runs[0]?.directorDurationMs).toBe(77);
    expect(runs[0]?.trace?.finalReply).toBe("visible reply");
    expect(runs[0]?.trace?.incomingMessagesJson).toContain("chat text");
    expect(runs[0]?.jev?.phases[0]?.requestJson).toContain("chat text");
    expect(runs[0]?.jev?.revision?.revisedDirective).toBe("revised");
  });
});

describe("v0.6 cache-friendly injection, structured state_patch, and chat notes", () => {
  const historyMsg = (role: "user" | "assistant", content: string): LlmMessageLike => ({
    role, content, __isChatHistory: true,
  });

  test("inserts Director note at before_last_user, after_chat_history, depth, and top", () => {
    const base: LlmMessageLike[] = [
      { role: "system", content: "System prompt" },
      historyMsg("user", "First user"),
      historyMsg("assistant", "First reply"),
      historyMsg("user", "Latest user"),
      { role: "system", content: "Post-history note" },
    ];
    const injected: LlmMessageLike = { role: "system", content: "[LumiWorld Director]\nMove." };

    const beforeLast = insertInjectedDirective(base, injected, { injectionPosition: "before_last_user", injectionDepth: 1 });
    expect(beforeLast.insertedIndex).toBe(3);
    expect(beforeLast.messages[0]!.content).toBe("System prompt");
    expect(beforeLast.messages[3]).toBe(injected);
    expect(beforeLast.messages[4]!.content).toBe("Latest user");

    const afterHistory = insertInjectedDirective(base, injected, { injectionPosition: "after_chat_history", injectionDepth: 1 });
    expect(afterHistory.insertedIndex).toBe(4);
    expect(afterHistory.messages[4]).toBe(injected);

    const depth2 = insertInjectedDirective(base, injected, { injectionPosition: "depth", injectionDepth: 2 });
    expect(depth2.insertedIndex).toBe(2);
    expect(depth2.messages[2]).toBe(injected);
    expect(depth2.messages[3]!.content).toBe("First reply");

    const top = insertInjectedDirective(base, injected, { injectionPosition: "top", injectionDepth: 1 });
    expect(top.insertedIndex).toBe(0);
    expect(top.messages[0]).toBe(injected);
  });

  test("parses structured state_patch alongside director_note and clamps values", () => {
    const raw = JSON.stringify({
      director_note: "Let the harbour bell ring.",
      thread_label: "Harbour blockade",
      state_patch: {
        location: "North Pier",
        danger_delta: 9,
        tension_delta: -9,
        characters_add: ["Harbourmaster"],
        hook_add: "Unlit barge drifting in",
        pressure_add: "Patrol boats closing",
        relationship_delta: { character: "Harbourmaster", delta: 2 },
        clock_advance_minutes: 30,
      },
    });
    const parsed = parseControllerOutputFromResponse({ content: raw });
    expect(parsed.directive).toBe("Let the harbour bell ring.");
    expect(parsed.threadLabel).toBe("Harbour blockade");
    expect(parsed.statePatch).toEqual({
      location: "North Pier",
      dangerDelta: 2,
      tensionDelta: -2,
      charactersAdd: ["Harbourmaster"],
      hookAdd: "Unlit barge drifting in",
      pressureAdd: "Patrol boats closing",
      relationshipDelta: { character: "Harbourmaster", delta: 2 },
      clockAdvanceMinutes: 30,
    });
    expect(parseControllerStatePatch("Plain text directive.")).toBeNull();
  });

  test("normalizes chat notes and syncs worldStateEnabled settings", () => {
    expect(chatNotesPath("chat-1")).toBe("chats/chat-1/notes.json");
    const notes = normalizeChatNotes({ chatNotes: "  Keep rain heavy ", oneShotNote: "  Drop the key ", forceNextTurn: true, turnsSinceDirector: 2 });
    expect(notes.chatNotes).toBe("Keep rain heavy");
    expect(notes.oneShotNote).toBe("Drop the key");
    expect(notes.forceNextTurn).toBe(true);
    expect(notes.turnsSinceDirector).toBe(2);

    const synced = normalizeSettings({ worldStateEnabled: false, injectionPosition: "depth", injectionDepth: 3, cadenceEveryNTurns: 4 });
    expect(synced.worldStateEnabled).toBe(false);
    expect(synced.jev.worldStateEnabled).toBe(false);
    expect(synced.injectionPosition).toBe("depth");
    expect(synced.injectionDepth).toBe(3);
    expect(synced.cadenceEveryNTurns).toBe(4);
  });

  test("parses spatial_patch (nested and top-level), bundles spatial continuity, and builds background sync prompt", () => {
    const nested = parseControllerStatePatch(JSON.stringify({
      director_note: "Keep tension tight.",
      state_patch: {
        location: "Dim Study",
        space: {
          layout_notes: "Desk faces the locked doorway.",
          zones_add: ["Oak Desk", "Doorway"],
          actors_upsert: [
            { name: "Ada", zone: "Oak Desk", posture: "sitting on edge", orientation: "facing door", holding: "letter" },
          ],
          objects_upsert: [{ name: "Brass Lantern", zone: "Oak Desk", state: "lit" }],
        },
      },
    }));
    expect(nested?.space?.layoutNotes).toBe("Desk faces the locked doorway.");
    expect(nested?.space?.actorsUpsert?.[0]).toEqual({
      name: "Ada", zone: "Oak Desk", posture: "sitting on edge", orientation: "facing door", holding: "letter",
    });
    expect(nested?.space?.objectsUpsert?.[0]).toEqual({ name: "Brass Lantern", zone: "Oak Desk", state: "lit" });

    const topLevel = parseSpatialPatch(JSON.stringify({
      spatial_patch: { actors_upsert: [{ name: "Alex", zone: "Doorway", posture: "standing rigid" }] },
    }));
    expect(topLevel?.actorsUpsert?.[0]?.zone).toBe("Doorway");

    const bundled = buildInjectedDirective("Have Ada glance at the lock.", "- Oak Desk: Ada (sitting on edge)");
    expect(bundled).toContain("[LumiWorld Director]");
    expect(bundled).toContain("[Physical Space & Blocking]");
    expect(bundled).toContain("- Oak Desk: Ada (sitting on edge)");

    const bgMsgs = buildBackgroundSpatialSyncMessages({
      previousSpatialSummary: "- Doorway: Alex (standing)",
      location: "Dim Study",
      latestPlayerAction: "I sit on the sofa.",
      assistantReply: "Ada walks over to the sofa and kneels beside you.",
      userName: "Alex",
      characterName: "Ada",
    });
    expect(bgMsgs).toHaveLength(2);
    expect(bgMsgs[1]!.content).toContain("Ada walks over to the sofa");
  });

  test("recovers director_note, thread_label, and nested space state_patch when LLM omits trailing closing brace or fence", () => {
    const missingFinalBrace = `{"director_note":"Have the tossed Poké Ball snap open mid-air to release Ninetales in a burst of pale flame, its nine tails fanning wide as it plants itself between Diancie and Delphox — but make it clear Ninetales obeys Steven's cue only grudgingly, ears pinned back at the crowd noise. Let Serena catch the second ball and hesitate one heartbeat, then grab Diancie's hand and bolt for the harbor steps with Bonnie and Clemont, leaving Steven and Ash holding the plaza. Escalate Merilyn's reaction: she recognizes the Key Stone bracelet and the Ultra Class implication, and instead of pressing the attack she whistles sharply — a signal — because Riot is already dropping from the terracotta overhang to cut off the harbor route, forcing Serena's escape to stall at the top of the steps. Keep the Carbink retainers off-screen and their fate at the fountain court unresolved. Do not reveal what Merilyn's whistle summons beyond Riot's movement, and do not let Diancie's power or the pink diamond come up.","thread_label":"Orsay City plaza ambush","state_patch":{"danger_delta":1,"tension_delta":1,"characters_add":["Ninetales"],"hook_add":"Riot drops to block the harbor escape route","relationship_delta":{"character":"Ninetales","delta":0},"space":{"layout_notes":"Open cobblestone plaza outside the mall's glass doors; broad stone planter to the west, café umbrellas along the curb, harbor avenue and steps descending to the south, narrow side alley to the east beneath terracotta awnings","actors_upsert":[{"name":"Steven","zone":"plaza center","posture":"standing, Poké Balls drawn","orientation":"facing Merilyn and Delphox","holding":"Poké Ball belt"},{"name":"Ninetales","zone":"between Diancie and Delphox","posture":"braced low, tails fanned","orientation":"facing Delphox","holding":""},{"name":"Serena","zone":"harbor steps top","posture":"running, gripping Diancie's hand","orientation":"facing south toward harbor","holding":"Poké Ball"},{"name":"Diancie","zone":"harbor steps top","posture":"being pulled along","orientation":"facing south","holding":""},{"name":"Bonnie","zone":"harbor steps top","posture":"running","orientation":"facing south","holding":"shoulder bag"},{"name":"Clemont","zone":"harbor steps top","posture":"running, glancing back","orientation":"facing south","holding":"backpack"},{"name":"Ash","zone":"plaza center","posture":"low stance","orientation":"facing Merilyn","holding":""},{"name":"Froakie","zone":"plaza center","posture":"crouched in front of flames","orientation":"facing Delphox","holding":""},{"name":"Merilyn Flame","zone":"near stone planter","posture":"standing, one hand raised from whistle","orientation":"facing Steven","holding":""},{"name":"Delphox","zone":"near stone planter","posture":"wand drawn back","orientation":"facing Ninetales","holding":"burning branch"},{"name":"Ninja Riot","zone":"harbor steps top","posture":"landing from overhang","orientation":"facing Serena's group","holding":""},{"name":"Greninja","zone":"harbor steps top","posture":"hunkered","orientation":"facing Serena's group","holding":""}]}}`;
    const parsed = parseControllerOutputFromResponse({ content: missingFinalBrace });
    expect(parsed.directive).toMatch(/^Have the tossed Poké Ball snap open mid-air/);
    expect(parsed.directive).not.toContain('"state_patch"');
    expect(parsed.threadLabel).toBe("Orsay City plaza ambush");
    expect(parsed.statePatch?.dangerDelta).toBe(1);
    expect(parsed.statePatch?.tensionDelta).toBe(1);
    expect(parsed.statePatch?.charactersAdd).toEqual(["Ninetales"]);
    expect(parsed.statePatch?.hookAdd).toBe("Riot drops to block the harbor escape route");
    expect(parsed.statePatch?.space?.layoutNotes).toContain("Open cobblestone plaza");
    expect(parsed.statePatch?.space?.actorsUpsert).toHaveLength(12);
    expect(parsed.statePatch?.space?.actorsUpsert?.[0]).toEqual({
      name: "Steven",
      zone: "plaza center",
      posture: "standing, Poké Balls drawn",
      orientation: "facing Merilyn and Delphox",
      holding: "Poké Ball belt",
    });
    expect(parsed.statePatch?.space?.actorsUpsert?.[1]?.holding).toBe("");

    const unclosedFenceWithTrailingComma = "```json\n{\"director_note\":\"Make the lights flicker.\",\"spatial_patch\":{\"actors_upsert\":[{\"name\":\"Ada\",\"zone\":\"doorway\",},],}\n";
    const recovered = parseControllerOutputFromResponse({ content: unclosedFenceWithTrailingComma });
    expect(recovered.directive).toBe("Make the lights flicker.");
    expect(recovered.statePatch?.space?.actorsUpsert?.[0]).toEqual({ name: "Ada", zone: "doorway" });
  });

  test("prompts the Director to populate location when unset and accepts location fallbacks", () => {
    const snapshot = { prompt: "Scene text", truncated: false, originalChars: 10, includedChars: 10, messageCount: 1 };
    const msgsMissing = buildControllerMessages(
      normalizeSettings({ worldStateEnabled: true }),
      snapshot,
      { generationType: "normal", chatId: "c1", connectionId: "conn-1", worldLocationMissing: true },
    );
    expect(String(msgsMissing[0]!.content)).toContain("no location set yet");

    const msgsPresent = buildControllerMessages(
      normalizeSettings({ worldStateEnabled: true }),
      snapshot,
      { generationType: "normal", chatId: "c1", connectionId: "conn-1", worldLocationMissing: false },
    );
    expect(String(msgsPresent[0]!.content)).not.toContain("no location set yet");

    const fromSpatial = parseControllerStatePatch(JSON.stringify({
      director_note: "Move fast.",
      spatial_patch: { location: "Orsay City Plaza", actors_upsert: [{ name: "Steven", zone: "plaza center" }] },
    }));
    expect(fromSpatial?.location).toBe("Orsay City Plaza");

    const fromRoot = parseControllerStatePatch(JSON.stringify({
      director_note: "Move fast.",
      location: "Harbor Steps",
    }));
    expect(fromRoot?.location).toBe("Harbor Steps");
  });
});
