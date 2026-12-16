import { describe, expect, test } from "bun:test";
import { buildOrganizedConnectionOptions, normalizeFrontendSettings, SettingsSaveQueue } from "./frontend";
import type { ConnectionOption } from "./shared";

describe("Director settings", () => {
  test("clamps timeout to Lumiverse's interceptor ceiling", () => {
    expect(normalizeFrontendSettings({ timeoutMs: 900000 }).timeoutMs).toBe(300000);
  });

  test("keeps an explicit empty generation selection", () => {
    expect(normalizeFrontendSettings({ generationTypes: [] }).generationTypes).toEqual([]);
  });

  test("ignores legacy World Agent settings", () => {
    const settings = normalizeFrontendSettings({ connectionId: "director", worldAgent: { enabled: true } });
    expect(settings.connectionId).toBe("director");
    expect("worldAgent" in settings).toBe(false);
  });
});

describe("serialized autosave queue", () => {
  test("sends newer edits after the previous acknowledgement", () => {
    const queue = new SettingsSaveQueue();
    queue.markDirty();
    expect(queue.begin()).toBe(1);
    queue.markDirty();
    expect(queue.begin()).toBeNull();
    expect(queue.acknowledge(1)).toBe(true);
    expect(queue.begin()).toBe(2);
    expect(queue.acknowledge(2)).toBe(false);
    expect(queue.isDirty).toBe(false);
  });

  test("retains the unsaved revision for retry after failure", () => {
    const queue = new SettingsSaveQueue();
    queue.markDirty();
    expect(queue.begin()).toBe(1);
    expect(queue.fail(1)).toBe(true);
    expect(queue.isDirty).toBe(true);
    expect(queue.begin()).toBe(1);
    expect(queue.acknowledge(1)).toBe(false);
  });

  test("ignores stale acknowledgements", () => {
    const queue = new SettingsSaveQueue();
    queue.markDirty();
    expect(queue.begin()).toBe(1);
    queue.fail(1);
    queue.markDirty();
    expect(queue.begin()).toBe(2);
    expect(queue.acknowledge(1)).toBe(true);
    expect(queue.isInFlight).toBe(true);
    expect(queue.acknowledge(2)).toBe(false);
  });

  test("resets dirty and in-flight state cleanly on logout", () => {
    const queue = new SettingsSaveQueue();
    queue.markDirty();
    expect(queue.begin()).toBe(1);
    queue.markDirty();
    queue.reset();
    expect(queue.isDirty).toBe(false);
    expect(queue.isInFlight).toBe(false);
    expect(queue.begin()).toBeNull();
  });
});

describe("connection organization options", () => {
  const sampleConnections: ConnectionOption[] = [
    { id: "c-openai", name: "GPT Fast", provider: "openai", model: "gpt-4o-mini", isDefault: true, hasApiKey: true },
    { id: "c-claude", name: "Claude Story", provider: "anthropic", model: "claude-sonnet", isDefault: false, hasApiKey: true },
    { id: "c-local", name: "Local Llama", provider: "ollama", model: "llama-3", isDefault: false, hasApiKey: false },
  ];

  test("groups by named Lumiverse folders in custom folder and connection order", () => {
    const options = buildOrganizedConnectionOptions(sampleConnections, {
      kind: "llm",
      revision: "rev-1",
      connections: [],
      folders: [
        { id: "f-rp", name: "Roleplay", connectionIds: ["c-claude"] },
        { id: null, name: null, connectionIds: ["c-openai"] },
      ],
      recentConnectionIds: ["c-openai"],
    });
    expect(options.map((o) => [o.value, o.group])).toEqual([
      ["c-claude", "Roleplay"],
      ["c-openai", "Uncategorized"],
      ["c-local", "ollama"],
    ]);
  });

  test("highlights Recently used when no named folders exist and falls back cleanly without a snapshot", () => {
    const organized = buildOrganizedConnectionOptions(sampleConnections, {
      kind: "llm",
      revision: "rev-2",
      connections: [],
      folders: [{ id: null, name: null, connectionIds: ["c-local", "c-openai", "c-claude"] }],
      recentConnectionIds: ["c-claude"],
    }, { includeDefaultBadge: true });
    expect(organized.map((o) => [o.value, o.group])).toEqual([
      ["c-claude", "Recently used"],
      ["c-local", "ollama"],
      ["c-openai", "openai"],
    ]);
    expect(organized.find((o) => o.value === "c-openai")?.sublabel).toContain("default");

    const fallback = buildOrganizedConnectionOptions(sampleConnections, null, { selectedId: "c-missing" });
    expect(fallback[0]).toEqual({
      value: "c-missing",
      label: "Saved connection unavailable",
      sublabel: "c-missing",
      group: "Unavailable",
    });
    expect(fallback.slice(1).map((o) => o.group)).toEqual(["openai", "anthropic", "ollama"]);
  });
});
