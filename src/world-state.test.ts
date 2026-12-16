import { describe, expect, test } from "bun:test";
import type { JevGateRecord } from "./shared";
import {
  applyManualWorldStateEdit,
  applySpatialPatch,
  applyWorldStatePatch,
  commitWorldState,
  defaultWorldState,
  defaultWorldStateDocument,
  forkWorldStateDocument,
  formatClockMinutes,
  loadWorldState,
  normalizeWorldState,
  normalizeWorldStateDocument,
  projectSpatialState,
  projectWorldState,
  recordWorldStateCheckpoint,
  resolveBaselineForGeneration,
  rollbackWorldStateForDeletedMessages,
  saveWorldState,
  syncWorldStateForSwipe,
  validateThreadLabel,
  worldStatePath,
  type WorldStateStore,
} from "./world-state";

const record = (patch: Partial<JevGateRecord>): JevGateRecord => ({
  gateId: "x", label: "x", primitive: "noul", phase: "verify",
  value: null, probability: null, confidence: null, confidenceDerived: false,
  threshold: 0.6, escalated: false, usedFallback: false, fallback: "none",
  ...patch,
});

function memoryStore(seed: Record<string, unknown> = {}): WorldStateStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(seed));
  return {
    data,
    getJson: async (path, options) => (data.has(path) ? structuredClone(data.get(path)) : options.fallback),
    setJson: async (path, value) => { data.set(path, structuredClone(value)); },
  };
}

describe("world state normalization", () => {
  test("returns defaults for junk input", () => {
    expect(normalizeWorldState(null)).toEqual(defaultWorldState());
    expect(normalizeWorldState("nope")).toEqual(defaultWorldState());
    expect(normalizeWorldState({})).toEqual(defaultWorldState());
  });

  test("clamps levels and drops malformed entries", () => {
    const state = normalizeWorldState({
      turn: -3,
      danger: 99,
      tension: -4,
      location: "  The harbour  ",
      characters: ["Ada", " ada ", "", 42],
      hooks: [{ label: "The locked door" }, { label: "" }, "junk"],
      threads: [{ label: "Debt", status: "nonsense" }, { label: "" }],
      relationships: [{ character: "Ada", stance: 99 }, { character: "" }],
      clockMinutes: -10,
    });
    expect(state.turn).toBe(0);
    expect(state.danger).toBe(5);
    expect(state.tension).toBe(0);
    expect(state.location).toBe("The harbour");
    expect(state.characters).toEqual(["Ada"]);
    expect(state.hooks).toHaveLength(1);
    expect(state.threads[0]!.status).toBe("open");
    expect(state.relationships[0]!.stance).toBe(10);
    expect(state.clockMinutes).toBe(0);
  });

  test("caps the number of retained lists", () => {
    const state = normalizeWorldState({
      hooks: Array.from({ length: 40 }, (_, index) => ({ label: `hook ${index}` })),
      threads: Array.from({ length: 40 }, (_, index) => ({ label: `thread ${index}` })),
      characters: Array.from({ length: 40 }, (_, index) => `char ${index}`),
    });
    expect(state.hooks.length).toBeLessThanOrEqual(12);
    expect(state.threads.length).toBeLessThanOrEqual(12);
    expect(state.characters.length).toBeLessThanOrEqual(16);
  });

  test("removes obvious legacy directive prose without deleting named threads", () => {
    const state = normalizeWorldState({ threads: [
      { label: "Nia's suspicion of Woodman", status: "open" },
      { label: "Let the intrusion land, and have Karen take control before anyone else", status: "open" },
      { label: "Let the intrusion land and let someone else own the room's reaction. Have Karen", status: "open" },
    ] });
    expect(state.threads.map((thread) => thread.label)).toEqual(["Nia's suspicion of Woodman"]);
  });
});

describe("world state patches", () => {
  test("applies a patch and advances the turn", () => {
    const next = applyWorldStatePatch(defaultWorldState(), {
      location: "The observatory",
      danger: 3,
      tension: 4,
      characters: ["Ada", "Rook"],
      hook: { label: "The sealed hatch" },
      clockAdvanceMinutes: 120,
    }, 1);
    expect(next.turn).toBe(1);
    expect(next.location).toBe("The observatory");
    expect(next.danger).toBe(3);
    expect(next.tension).toBe(4);
    expect(next.characters).toEqual(["Ada", "Rook"]);
    expect(next.hooks.map((hook) => hook.label)).toEqual(["The sealed hatch"]);
    expect(next.clockMinutes).toBe(120);
  });

  test("replaces a hook with the same label instead of duplicating it", () => {
    const first = applyWorldStatePatch(defaultWorldState(), { hook: { label: "The sealed hatch" } }, 1);
    const second = applyWorldStatePatch(first, { hook: { label: "the SEALED hatch", stale: true } }, 2);
    expect(second.hooks).toHaveLength(1);
    expect(second.hooks[0]!.lastAdvanced).toBe(2);
    expect(second.hooks[0]!.stale).toBe(true);
  });

  test("accumulates relationship stance and clamps it", () => {
    let state = applyWorldStatePatch(defaultWorldState(), { relationship: { character: "Ada", stance: 3 } }, 1);
    state = applyWorldStatePatch(state, { relationship: { character: "ada", stance: 3 } }, 2);
    expect(state.relationships).toHaveLength(1);
    expect(state.relationships[0]!.stance).toBe(6);
    state = applyWorldStatePatch(state, { relationship: { character: "Ada", stance: 99 } }, 3);
    expect(state.relationships[0]!.stance).toBe(10);
  });
});

describe("committing gate decisions", () => {
  test("advances tension as an additive delta when scene-state gates answer", () => {
    const committed = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: true, probability: 0.9 }),
      record({ gateId: "scene_state_diff", value: 4, primitive: "score" }),
      record({ gateId: "relationship_deltas", value: 4, primitive: "score" }),
    ], "Make the storm worsen.", { activeCharacterName: "Ada" });
    // Score 4 => +2 delta from 0 => 2 (clamped 0..5).
    expect(committed.tension).toBe(2);
    expect(committed.turn).toBe(1);
    expect(committed.relationships).toEqual([{ character: "Ada", stance: 2, updatedTurn: 1 }]);
    // Second turn with score 4 adds another +2 => 4.
    const next = commitWorldState(committed, [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "scene_state_diff", value: 4, primitive: "score" }),
    ], null);
    expect(next.tension).toBe(4);
    // Score 0 => -2 delta => 2.
    const eased = commitWorldState(next, [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "scene_state_diff", value: 0, primitive: "score" }),
    ], null);
    expect(eased.tension).toBe(2);
  });

  test("applies gate-phase time_clock and npc_entry_exit alongside verify records", () => {
    const committed = commitWorldState(
      defaultWorldState(),
      [record({ gateId: "scene_state_tracking", value: true })],
      null,
      {
        gateRecords: [
          record({ gateId: "time_clock", phase: "gate", primitive: "choice", value: "hours" }),
          record({ gateId: "npc_entry_exit", phase: "gate", primitive: "choice", value: "enter_new" }),
        ],
      },
    );
    expect(committed.clockMinutes).toBe(120);
    expect(committed.hooks.map((h) => h.label)).toContain("A new character has entered the scene");
  });

  test("supports standalone Director state_patch commits without Jev and respects lockedFields", () => {
    const lockedBase = applyManualWorldStateEdit(defaultWorldState(), {
      location: "Locked Lighthouse",
      toggleLock: { field: "location", locked: true },
    });
    const committed = commitWorldState(lockedBase, [], "The Smugglers' Signal", {
      jevUsed: false,
      directorPatch: {
        location: "Harbour Docks",
        dangerDelta: 2,
        tensionDelta: 1,
        charactersAdd: ["Ada", "Rook"],
        hookAdd: "Flickering lantern in the cove",
        pressureAdd: "Coast guard cutter approaching",
        relationshipDelta: { character: "Rook", delta: -2 },
        clockAdvanceMinutes: 45,
      },
    });
    expect(committed.location).toBe("Locked Lighthouse");
    expect(committed.danger).toBe(2);
    expect(committed.tension).toBe(1);
    expect(committed.characters).toEqual(["Ada", "Rook"]);
    expect(committed.hooks.map((h) => h.label)).toContain("Flickering lantern in the cove");
    expect(committed.offscreenPressures.map((p) => p.label)).toContain("Coast guard cutter approaching");
    expect(committed.threads.map((t) => t.label)).toContain("The Smugglers' Signal");
    expect(committed.relationships).toEqual([{ character: "Rook", stance: -2, updatedTurn: 1 }]);
    expect(committed.clockMinutes).toBe(45);
    expect(projectWorldState(committed)).toContain("Offscreen pressures: Coast guard cutter approaching");
    expect(formatClockMinutes(135)).toBe("2h 15m");
  });

  test("claim_extraction gates Jev's inferred hooks without vetoing explicit Director patches", () => {
    const committed = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "claim_extraction", value: false }),
      record({ gateId: "scene_state_diff", value: 3, primitive: "score" }),
    ], "Harbour chase", {
      gateRecords: [record({ gateId: "npc_entry_exit", phase: "gate", primitive: "choice", value: "enter_new" })],
      directorPatch: { location: "North Pier", charactersAdd: ["Ada"] },
    });
    expect(committed.location).toBe("North Pier");
    expect(committed.characters).toEqual(["Ada"]);
    expect(committed.threads.map((t) => t.label)).toEqual(["Harbour chase"]);
    // Jev's inferred npc_entry_exit hook is withheld by claim_extraction: false.
    expect(committed.hooks).toEqual([]);
    expect(committed.tension).toBe(1);
  });

  test("ignores a gate whose answer was escalated to a fallback", () => {
    const committed = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: true, usedFallback: true }),
      record({ gateId: "scene_state_diff", value: 5, primitive: "score", usedFallback: true }),
    ], "directive");
    expect(committed.tension).toBe(0);
    expect(committed.turn).toBe(1);
  });

  test("does not update the scene when nothing changed", () => {
    const committed = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: false }),
      record({ gateId: "scene_state_diff", value: 2, primitive: "score" }),
    ], "directive");
    expect(committed.tension).toBe(0);
    expect(committed.turn).toBe(1);
  });

  test("creates only a named open thread and updates an existing thread lifecycle", () => {
    const open = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "thread_lifecycle", value: "continue", primitive: "choice" }),
    ], "The debt to Ada");
    expect(open.threads[0]!.label).toBe("The debt to Ada");
    const committed = commitWorldState(defaultWorldState(), [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "thread_lifecycle", value: "resolve", primitive: "choice" }),
    ], "The debt to Ada");
    expect(committed.threads).toHaveLength(0);
    const resolved = commitWorldState(open, [
      record({ gateId: "scene_state_tracking", value: true }),
      record({ gateId: "thread_lifecycle", value: "resolve", primitive: "choice" }),
    ], "The debt to Ada");
    expect(resolved.threads[0]!.status).toBe("resolved");
    expect(validateThreadLabel("Have the shutters close, while everyone waits for the alarm")).toBeNull();
  });

  test("still advances the turn with no records at all", () => {
    const committed = commitWorldState(defaultWorldState(), [], null);
    expect(committed.turn).toBe(1);
    expect(committed.tension).toBe(0);
  });

  test("commits Director state_patch, spatial blocking, and thread_label under Jev Core gates", () => {
    const committed = commitWorldState(
      defaultWorldState(),
      [
        // Default Core Jev preset: scene_state_tracking enabled, thread_lifecycle disabled.
        record({ gateId: "scene_state_tracking", value: true, probability: 0.92 }),
      ],
      "Orsay City plaza ambush",
      {
        jevUsed: true,
        directorPatch: {
          dangerDelta: 1,
          tensionDelta: 1,
          charactersAdd: ["Ninetales"],
          hookAdd: "Riot drops to block the harbor escape route",
          space: {
            layoutNotes: "Open cobblestone plaza outside the mall's glass doors",
            actorsUpsert: [
              { name: "Steven", zone: "plaza center", posture: "standing", holding: "Poké Ball belt" },
              { name: "Ninja Riot", zone: "harbor steps top", posture: "landing from overhang", holding: "" },
            ],
          },
        },
      },
    );
    expect(committed.danger).toBe(1);
    expect(committed.tension).toBe(1);
    expect(committed.characters).toEqual(["Ninetales"]);
    expect(committed.hooks.map((h) => h.label)).toContain("Riot drops to block the harbor escape route");
    expect(committed.threads.map((t) => t.label)).toEqual(["Orsay City plaza ambush"]);
    expect(committed.threads[0]!.status).toBe("open");
    expect(committed.space.layoutNotes).toContain("Open cobblestone plaza");
    expect(committed.space.zones).toEqual(["plaza center", "harbor steps top"]);
    expect(committed.space.actors).toHaveLength(2);
  });

  test("always applies Director state_patch, spatial blocking, and thread_label even when Jev scene_state_tracking falls back or says false", () => {
    const fallbackCommitted = commitWorldState(
      defaultWorldState(),
      [record({ gateId: "scene_state_tracking", value: true, usedFallback: true })],
      "Harbor chase",
      {
        jevUsed: true,
        directorPatch: {
          tensionDelta: 1,
          charactersAdd: ["Ninetales"],
          space: { actorsUpsert: [{ name: "Steven", zone: "plaza center", posture: "standing" }] },
        },
      },
    );
    expect(fallbackCommitted.tension).toBe(1);
    expect(fallbackCommitted.characters).toEqual(["Ninetales"]);
    expect(fallbackCommitted.threads.map((t) => t.label)).toEqual(["Harbor chase"]);
    expect(fallbackCommitted.space.actors).toHaveLength(1);

    const jevSaidFalse = commitWorldState(
      defaultWorldState(),
      [record({ gateId: "scene_state_tracking", value: false })],
      "Harbor chase",
      {
        jevUsed: true,
        directorPatch: {
          location: "Orsay City Plaza",
          tensionDelta: 2,
          space: { actorsUpsert: [{ name: "Steven", zone: "plaza center", posture: "crouching" }] },
        },
      },
    );
    expect(jevSaidFalse.location).toBe("Orsay City Plaza");
    expect(jevSaidFalse.tension).toBe(2);
    expect(jevSaidFalse.threads.map((t) => t.label)).toEqual(["Harbor chase"]);
    expect(jevSaidFalse.space.actors).toHaveLength(1);
    expect(jevSaidFalse.space.actors[0]!.posture).toBe("crouching");
  });
});

describe("state projection", () => {
  test("renders a compact, readable summary", () => {
    const state = applyWorldStatePatch(defaultWorldState(), {
      location: "The observatory",
      danger: 3,
      tension: 4,
      characters: ["Ada", "Rook"],
      hook: { label: "The sealed hatch" },
      clockAdvanceMinutes: 90,
    }, 1);
    const text = projectWorldState(state);
    expect(text).toContain("Location: The observatory");
    expect(text).toContain("Danger: 3/5, Tension: 4/5");
    expect(text).toContain("Present: Ada, Rook");
    expect(text).toContain("The sealed hatch");
    expect(text).toContain("+90 minutes");
  });

  test("omits stale hooks and the default empty state", () => {
    const stale = applyWorldStatePatch(defaultWorldState(), { hook: { label: "Forgotten", stale: true } }, 1);
    expect(projectWorldState(stale)).not.toContain("Forgotten");
    expect(projectWorldState(defaultWorldState())).toBe("Danger: 0/5, Tension: 0/5");
  });
});

describe("persistence", () => {
  test("saves and loads a round trip", async () => {
    const store = memoryStore();
    const state = applyWorldStatePatch(defaultWorldState(), { location: "The pier", tension: 2 }, 1);
    await saveWorldState(store, "chat-1", state, "user-1");
    const loaded = await loadWorldState(store, "chat-1", "user-1", true);
    expect(loaded.location).toBe("The pier");
    expect(loaded.turn).toBe(1);
  });

  test("returns defaults when disabled or unscoped", async () => {
    const store = memoryStore();
    expect(await loadWorldState(store, "chat-1", "user-1", false)).toEqual(defaultWorldState());
    expect(await loadWorldState(store, "", "user-1", true)).toEqual(defaultWorldState());
  });

  test("survives a corrupt file and a throwing store", async () => {
    const corrupt = memoryStore({ [worldStatePath("chat-1")]: "not an object" });
    expect(await loadWorldState(corrupt, "chat-1", "user-1", true)).toEqual(defaultWorldState());
    const broken: WorldStateStore = {
      getJson: async () => { throw new Error("storage offline"); },
      setJson: async () => { throw new Error("storage offline"); },
    };
    expect(await loadWorldState(broken, "chat-1", "user-1", true)).toEqual(defaultWorldState());
    await expect(saveWorldState(broken, "chat-1", defaultWorldState(), "user-1")).resolves.toBeUndefined();
  });

  test("scopes the storage path per chat", () => {
    expect(worldStatePath("chat-1")).toBe("chats/chat-1/world.json");
    expect(worldStatePath("../../etc/passwd")).toBe("chats/.._.._etc_passwd/world.json");
    expect(worldStatePath("")).toBe("chats/unscoped/world.json");
  });

  test("migrates v1 flat world state files and manages timeline checkpoints across swipes, deletes, and forks", () => {
    const migrated = normalizeWorldStateDocument({ version: 1, turn: 2, location: "Old Pier", tension: 3 });
    expect(migrated.version).toBe(2);
    expect(migrated.state.location).toBe("Old Pier");
    expect(migrated.checkpoints).toEqual([]);

    const s1 = applyWorldStatePatch(defaultWorldState(), { location: "Pier", tension: 1 }, 1);
    const s2a = applyWorldStatePatch(s1, { location: "Lighthouse", tension: 3 }, 2);
    const s2b = applyWorldStatePatch(s1, { location: "Tavern", tension: 1 }, 2);

    let doc = defaultWorldStateDocument();
    doc = recordWorldStateCheckpoint(doc, { messageId: "m1", swipeId: 0, parentMessageId: null, state: s1, committedAt: 10 });
    doc = recordWorldStateCheckpoint(doc, { messageId: "m2", swipeId: 0, parentMessageId: "m1", state: s2a, committedAt: 20 });

    // Swiping m2 starts from m1's state rather than stacking on s2a.
    expect(resolveBaselineForGeneration(doc, { generationType: "swipe", excludeMessageId: "m2" }).location).toBe("Pier");

    doc = recordWorldStateCheckpoint(doc, { messageId: "m2", swipeId: 1, parentMessageId: "m1", state: s2b, committedAt: 30 });
    expect(doc.state.location).toBe("Tavern");

    // Navigating back to swipe 0 restores Lighthouse.
    doc = syncWorldStateForSwipe(doc, "m2", 0, "navigated", 0);
    expect(doc.state.location).toBe("Lighthouse");

    // Forking at m1 trims m2 checkpoints.
    const forked = forkWorldStateDocument(doc, "m1");
    expect(forked.state.location).toBe("Pier");
    expect(forked.checkpoints).toHaveLength(1);

    // Deleting m2 rolls back to m1.
    const rolled = rollbackWorldStateForDeletedMessages(doc, ["m2"]);
    expect(rolled.state.location).toBe("Pier");
    expect(rolled.checkpoints).toHaveLength(1);
  });

  test("tracks physical space zones, actor postures, locks, props, and zone-grouped projection", () => {
    let state = applyWorldStatePatch(defaultWorldState(), {
      location: "Dim Study",
      spatialPatch: {
        layoutNotes: "Desk faces doorway across a 12ft rug",
        zonesAdd: ["Oak Desk", "Doorway"],
        actorsUpsert: [
          { name: "Ada", zone: "Oak Desk", posture: "sitting on edge", orientation: "facing Alex", holding: "letter" },
          { name: "Alex", zone: "Doorway", posture: "standing rigid", orientation: "facing Ada", holding: "doorknob" },
        ],
        objectsUpsert: [{ name: "Brass Lantern", zone: "Oak Desk", state: "lit" }],
      },
    }, 1);

    const spatial = projectSpatialState(state)!;
    expect(spatial).toContain("Setting: Dim Study");
    expect(spatial).toContain("Layout: Desk faces doorway across a 12ft rug");
    expect(spatial).toContain("- Oak Desk: Ada (sitting on edge; facing Alex; holding letter) · Props: Brass Lantern (lit)");
    expect(spatial).toContain("- Doorway: Alex (standing rigid; facing Ada; holding doorknob)");
    expect(projectWorldState(state)).toContain("Physical space:");

    // Lock Alex and room space, then apply automatic patch: locked actor & layout must stay untouched while Ada updates.
    const alexId = state.space.actors.find((a) => a.name === "Alex")!.id;
    state = applyManualWorldStateEdit(state, {
      toggleActorLock: { id: alexId, locked: true },
      toggleLock: { field: "space", locked: true },
    });
    state = {
      ...state,
      space: applySpatialPatch(state.space, {
        layoutNotes: "Should not overwrite locked layout",
        actorsUpsert: [
          { name: "Alex", zone: "Oak Desk", posture: "teleported" },
          { name: "Ada", posture: "standing up" },
        ],
      }, 2, Boolean(state.lockedFields.space)),
    };
    const alexAfter = state.space.actors.find((a) => a.name === "Alex")!;
    const adaAfter = state.space.actors.find((a) => a.name === "Ada")!;
    expect(state.space.layoutNotes).toBe("Desk faces doorway across a 12ft rug");
    expect(alexAfter.zone).toBe("Doorway");
    expect(alexAfter.posture).toBe("standing rigid");
    // Ada merged only posture, keeping her existing zone, orientation, and holding!
    expect(adaAfter.posture).toBe("standing up");
    expect(adaAfter.holding).toBe("letter");
    expect(adaAfter.zone).toBe("Oak Desk");
  });
});
