/**
 * Derived scene state, persisted per chat with timeline checkpoints.
 *
 * Works standalone with structured Director `state_patch` output and is
 * supercharged by Jev's typed classifications when Jev is enabled.
 * Checkpoints keyed by `(messageId, swipeId)` keep the ledger aligned across
 * swipes, message deletions, and chat forks.
 */

import { DEFAULT_JEV_SETTINGS, type DirectorStatePatch, type JevGateRecord, type SpatialPatch } from "./shared";

export interface SceneHook {
  id: string;
  label: string;
  /** Turn index when the hook was last advanced. */
  lastAdvanced: number;
  stale: boolean;
}

export interface SceneThread {
  id: string;
  label: string;
  status: "open" | "resolved" | "dormant" | "abandoned";
  lastAdvanced: number;
}

export interface ScenePressure {
  id: string;
  label: string;
  status: "active" | "resolved";
  lastAdvanced: number;
}

export interface SceneRelationship {
  character: string;
  /** Signed stance delta accumulated from Director patches or `relationship_deltas`. */
  stance: number;
  updatedTurn: number;
}

export interface SpatialActor {
  id: string;
  name: string;
  zone: string;
  posture: string;
  orientation: string;
  holding: string;
  locked?: boolean;
  updatedTurn: number;
}

export interface SpatialObject {
  id: string;
  name: string;
  zone: string;
  state: string;
}

export interface PhysicalSpaceState {
  layoutNotes: string;
  zones: string[];
  actors: SpatialActor[];
  objects: SpatialObject[];
}

export type WorldStateLockKey = "location" | "danger" | "tension" | "characters" | "clockMinutes" | "space";
export type WorldStateLocks = Partial<Record<WorldStateLockKey, boolean>>;

export interface WorldState {
  version: number;
  /** Monotonically increasing turn counter for this chat. */
  turn: number;
  location: string | null;
  /** 0 calm .. 5 critical. */
  danger: number;
  /** 0 calm .. 5 peak. */
  tension: number;
  characters: string[];
  hooks: SceneHook[];
  threads: SceneThread[];
  offscreenPressures: ScenePressure[];
  relationships: SceneRelationship[];
  /** Physical room layout, zones, character positions/postures, and prop locations. */
  space: PhysicalSpaceState;
  /** In-world minutes elapsed. */
  clockMinutes: number;
  lockedFields: WorldStateLocks;
  updatedAt: number;
}

export interface WorldStateCheckpoint {
  messageId: string;
  swipeId: number;
  parentMessageId: string | null;
  state: WorldState;
  committedAt: number;
}

export interface WorldStateDocument {
  version: 2;
  state: WorldState;
  checkpoints: WorldStateCheckpoint[];
}

export interface WorldStateManualEdit {
  location?: string | null;
  danger?: number;
  tension?: number;
  clockMinutes?: number;
  clockAdvanceMinutes?: number;
  addCharacter?: string;
  removeCharacter?: string;
  addThread?: string;
  setThreadStatus?: { id: string; status: SceneThread["status"] };
  removeThread?: string;
  addHook?: string;
  toggleHookStale?: string;
  removeHook?: string;
  addPressure?: string;
  setPressureStatus?: { id: string; status: ScenePressure["status"] };
  removePressure?: string;
  setRelationship?: { character: string; stance: number; delta?: number };
  removeRelationship?: string;
  setLayoutNotes?: string | null;
  addZone?: string;
  removeZone?: string;
  upsertActor?: { id?: string; name: string; zone?: string; posture?: string; orientation?: string; holding?: string };
  removeActor?: string;
  toggleActorLock?: { id: string; locked: boolean };
  upsertObject?: { id?: string; name: string; zone?: string; state?: string };
  removeObject?: string;
  toggleLock?: { field: WorldStateLockKey; locked: boolean };
}

export const WORLD_STATE_VERSION = 2;
const MAX_HOOKS = 12;
const MAX_THREADS = 12;
const MAX_PRESSURES = 8;
const MAX_CHARACTERS = 16;
const MAX_RELATIONSHIPS = 16;
const MAX_ZONES = 10;
const MAX_SPATIAL_ACTORS = 16;
const MAX_SPATIAL_OBJECTS = 12;
const MAX_CHECKPOINTS = 40;
const MAX_LABEL_CHARS = 160;
const LOCK_KEYS: readonly WorldStateLockKey[] = ["location", "danger", "tension", "characters", "clockMinutes", "space"];

export function defaultPhysicalSpace(): PhysicalSpaceState {
  return {
    layoutNotes: "",
    zones: [],
    actors: [],
    objects: [],
  };
}

export function defaultWorldState(): WorldState {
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
    updatedAt: 0,
  };
}

export function defaultWorldStateDocument(): WorldStateDocument {
  return {
    version: 2,
    state: defaultWorldState(),
    checkpoints: [],
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function clampLevel(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(5, Math.max(0, Math.round(n)));
}

function cleanLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_CHARS);
}

const DIRECTIVE_PREFIX = /^(?:Have|Let|Keep|Make|Cut|Plant|Pressure|Treat|Escalate|Move|Give|Show|Leave|Withhold)\b/i;

/** Legacy v0.5 states used the first 80 characters of an imperative note as a thread. */
function looksLikeDirectiveProse(label: string): boolean {
  return label.length >= 50 && DIRECTIVE_PREFIX.test(label) && /[.,;:]/.test(label);
}

export function validateThreadLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.replace(/\s+/g, " ").trim();
  if (label.length < 3 || label.length > 80 || /[.!?;\n]/.test(label) || DIRECTIVE_PREFIX.test(label)) return null;
  return label;
}

function slugId(prefix: string, label: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `${prefix}-${slug || "item"}`;
}

function normalizeStringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const label = cleanLabel(item);
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    out.push(label);
    if (out.length >= limit) break;
  }
  return out;
}

function normalizeHooks(value: unknown): SceneHook[] {
  if (!Array.isArray(value)) return [];
  const out: SceneHook[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const label = cleanLabel(obj.label);
    if (!label) continue;
    out.push({
      id: cleanLabel(obj.id) || `hook-${out.length + 1}`,
      label,
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0,
      stale: obj.stale === true,
    });
    if (out.length >= MAX_HOOKS) break;
  }
  return out;
}

function normalizeThreads(value: unknown): SceneThread[] {
  if (!Array.isArray(value)) return [];
  const statuses = new Set<SceneThread["status"]>(["open", "resolved", "dormant", "abandoned"]);
  const out: SceneThread[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const label = cleanLabel(obj.label);
    if (!label || looksLikeDirectiveProse(label)) continue;
    const status = cleanLabel(obj.status) as SceneThread["status"];
    out.push({
      id: cleanLabel(obj.id) || `thread-${out.length + 1}`,
      label,
      status: statuses.has(status) ? status : "open",
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0,
    });
    if (out.length >= MAX_THREADS) break;
  }
  return out;
}

function normalizePressures(value: unknown): ScenePressure[] {
  if (!Array.isArray(value)) return [];
  const out: ScenePressure[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const label = cleanLabel(obj.label);
    if (!label) continue;
    const status = cleanLabel(obj.status) === "resolved" ? "resolved" : "active";
    out.push({
      id: cleanLabel(obj.id) || `pressure-${out.length + 1}`,
      label,
      status,
      lastAdvanced: Number.isFinite(Number(obj.lastAdvanced)) ? Number(obj.lastAdvanced) : 0,
    });
    if (out.length >= MAX_PRESSURES) break;
  }
  return out;
}

function normalizeRelationships(value: unknown): SceneRelationship[] {
  if (!Array.isArray(value)) return [];
  const out: SceneRelationship[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const character = cleanLabel(obj.character);
    if (!character) continue;
    const stance = Number(obj.stance);
    out.push({
      character,
      stance: Number.isFinite(stance) ? Math.min(10, Math.max(-10, Math.round(stance))) : 0,
      updatedTurn: Number.isFinite(Number(obj.updatedTurn)) ? Number(obj.updatedTurn) : 0,
    });
    if (out.length >= MAX_RELATIONSHIPS) break;
  }
  return out;
}

function normalizeLocks(value: unknown): WorldStateLocks {
  const obj = asRecord(value);
  const locks: WorldStateLocks = {};
  for (const key of LOCK_KEYS) {
    if (obj[key] === true) locks[key] = true;
  }
  return locks;
}

function normalizeSpatialActors(value: unknown): SpatialActor[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: SpatialActor[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const name = cleanLabel(obj.name).slice(0, 80);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({
      id: cleanLabel(obj.id) || slugId("actor", name),
      name,
      zone: cleanLabel(obj.zone).slice(0, 80),
      posture: cleanLabel(obj.posture).slice(0, 140),
      orientation: cleanLabel(obj.orientation).slice(0, 140),
      holding: cleanLabel(obj.holding).slice(0, 120),
      ...(obj.locked === true ? { locked: true } : {}),
      updatedTurn: Number.isFinite(Number(obj.updatedTurn)) ? Number(obj.updatedTurn) : 0,
    });
    if (out.length >= MAX_SPATIAL_ACTORS) break;
  }
  return out;
}

function normalizeSpatialObjects(value: unknown): SpatialObject[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: SpatialObject[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const name = cleanLabel(obj.name).slice(0, 80);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({
      id: cleanLabel(obj.id) || slugId("obj", name),
      name,
      zone: cleanLabel(obj.zone).slice(0, 80),
      state: cleanLabel(obj.state).slice(0, 120),
    });
    if (out.length >= MAX_SPATIAL_OBJECTS) break;
  }
  return out;
}

export function normalizePhysicalSpace(value: unknown): PhysicalSpaceState {
  const obj = asRecord(value);
  if (Object.keys(obj).length === 0) return defaultPhysicalSpace();
  const layoutNotes = typeof obj.layoutNotes === "string"
    ? obj.layoutNotes.replace(/\s+/g, " ").trim().slice(0, 280)
    : "";
  return {
    layoutNotes,
    zones: normalizeStringList(obj.zones, MAX_ZONES).map((z) => z.slice(0, 80)),
    actors: normalizeSpatialActors(obj.actors),
    objects: normalizeSpatialObjects(obj.objects),
  };
}

/** Never throws: an unreadable or corrupt file degrades to the default state. */
export function normalizeWorldState(value: unknown): WorldState {
  const obj = asRecord(value);
  if (Object.keys(obj).length === 0) return defaultWorldState();
  // Unwrap v2 document envelope if passed directly to normalizeWorldState.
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
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : 0,
  };
}

function normalizeCheckpoints(value: unknown): WorldStateCheckpoint[] {
  if (!Array.isArray(value)) return [];
  const out: WorldStateCheckpoint[] = [];
  for (const item of value) {
    const obj = asRecord(item);
    const messageId = cleanLabel(obj.messageId);
    if (!messageId) continue;
    const swipeId = Number.isFinite(Number(obj.swipeId)) ? Math.max(0, Math.floor(Number(obj.swipeId))) : 0;
    const parentMessageId = cleanLabel(obj.parentMessageId) || null;
    out.push({
      messageId,
      swipeId,
      parentMessageId,
      state: normalizeWorldState(obj.state),
      committedAt: Number.isFinite(Number(obj.committedAt)) ? Number(obj.committedAt) : 0,
    });
  }
  return out.slice(-MAX_CHECKPOINTS);
}

/** Transparently loads both v1 flat `WorldState` files and v2 checkpointed documents. */
export function normalizeWorldStateDocument(value: unknown): WorldStateDocument {
  const obj = asRecord(value);
  if (Object.keys(obj).length === 0) return defaultWorldStateDocument();
  if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state)) {
    return {
      version: 2,
      state: normalizeWorldState(obj.state),
      checkpoints: normalizeCheckpoints(obj.checkpoints),
    };
  }
  return {
    version: 2,
    state: normalizeWorldState(obj),
    checkpoints: [],
  };
}

/** Replaces an entry with the same label in place, or appends it and trims to `limit`. */
function upsertByLabel<T extends { label: string }>(list: T[], entry: T, limit: number): T[] {
  const index = list.findIndex((item) => item.label.toLowerCase() === entry.label.toLowerCase());
  if (index === -1) return [...list, entry].slice(-limit);
  const next = [...list];
  next[index] = entry;
  return next;
}

export interface WorldStatePatch {
  location?: string | null;
  danger?: number;
  tension?: number;
  characters?: string[];
  charactersAdd?: string[];
  charactersRemove?: string[];
  hook?: { label: string; stale?: boolean };
  hookResolve?: string;
  thread?: { label: string; status: SceneThread["status"] };
  pressure?: { label: string; status: ScenePressure["status"] };
  relationship?: { character: string; stance: number };
  clockAdvanceMinutes?: number;
  spatialPatch?: SpatialPatch;
}

function ensureZone(zones: string[], zone: string): string[] {
  const cleaned = cleanLabel(zone).slice(0, 80);
  if (!cleaned) return zones;
  if (zones.some((existing) => existing.toLowerCase() === cleaned.toLowerCase())) return zones;
  return [...zones, cleaned].slice(0, MAX_ZONES);
}

/** Merges an automatic SpatialPatch while respecting room-space and per-actor locks. */
export function applySpatialPatch(
  space: PhysicalSpaceState,
  patch: SpatialPatch,
  turn: number,
  spaceLocked = false,
): PhysicalSpaceState {
  let layoutNotes = space.layoutNotes;
  let zones = [...space.zones];
  let actors = space.actors.map((actor) => ({ ...actor }));
  let objects = space.objects.map((object) => ({ ...object }));

  if (!spaceLocked) {
    if (patch.layoutNotes === null) layoutNotes = "";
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
      if (!name) continue;
      const idx = actors.findIndex((actor) => actor.name.toLowerCase() === name.toLowerCase());
      if (idx !== -1) {
        const existing = actors[idx]!;
        if (existing.locked === true) continue;
        const nextZone = incoming.zone !== undefined ? cleanLabel(incoming.zone).slice(0, 80) : existing.zone;
        actors[idx] = {
          ...existing,
          zone: nextZone,
          posture: incoming.posture !== undefined ? cleanLabel(incoming.posture).slice(0, 140) : existing.posture,
          orientation: incoming.orientation !== undefined ? cleanLabel(incoming.orientation).slice(0, 140) : existing.orientation,
          holding: incoming.holding !== undefined ? cleanLabel(incoming.holding).slice(0, 120) : existing.holding,
          updatedTurn: turn,
        };
        if (!spaceLocked && nextZone) zones = ensureZone(zones, nextZone);
      } else {
        const nextZone = cleanLabel(incoming.zone).slice(0, 80);
        actors.push({
          id: slugId("actor", name),
          name,
          zone: nextZone,
          posture: cleanLabel(incoming.posture).slice(0, 140),
          orientation: cleanLabel(incoming.orientation).slice(0, 140),
          holding: cleanLabel(incoming.holding).slice(0, 120),
          updatedTurn: turn,
        });
        if (!spaceLocked && nextZone) zones = ensureZone(zones, nextZone);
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
      if (!name) continue;
      const idx = objects.findIndex((object) => object.name.toLowerCase() === name.toLowerCase());
      if (idx !== -1) {
        const existing = objects[idx]!;
        const nextZone = incoming.zone !== undefined ? cleanLabel(incoming.zone).slice(0, 80) : existing.zone;
        objects[idx] = {
          ...existing,
          zone: nextZone,
          state: incoming.state !== undefined ? cleanLabel(incoming.state).slice(0, 120) : existing.state,
        };
        if (!spaceLocked && nextZone) zones = ensureZone(zones, nextZone);
      } else {
        const nextZone = cleanLabel(incoming.zone).slice(0, 80);
        objects.push({
          id: slugId("obj", name),
          name,
          zone: nextZone,
          state: cleanLabel(incoming.state).slice(0, 120),
        });
        if (!spaceLocked && nextZone) zones = ensureZone(zones, nextZone);
      }
    }
    objects = objects.slice(-MAX_SPATIAL_OBJECTS);
  }

  return { layoutNotes, zones, actors, objects };
}

export function applyWorldStatePatch(state: WorldState, patch: WorldStatePatch, turn: number): WorldState {
  const locks = state.lockedFields ?? {};
  const baseSpace = state.space ?? defaultPhysicalSpace();
  const next: WorldState = {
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
      objects: baseSpace.objects.map((object) => ({ ...object })),
    },
    lockedFields: { ...locks },
    turn,
    updatedAt: Date.now(),
  };

  if (patch.location !== undefined && !locks.location) next.location = cleanLabel(patch.location) || null;
  if (patch.danger !== undefined && !locks.danger) next.danger = clampLevel(patch.danger, next.danger);
  if (patch.tension !== undefined && !locks.tension) next.tension = clampLevel(patch.tension, next.tension);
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
        stale: patch.hook.stale === true,
      }, MAX_HOOKS);
    }
  }
  if (patch.hookResolve) {
    const target = cleanLabel(patch.hookResolve).toLowerCase();
    if (target) {
      next.hooks = next.hooks.map((hook) =>
        hook.label.toLowerCase() === target || hook.label.toLowerCase().includes(target)
          ? { ...hook, stale: true, lastAdvanced: turn }
          : hook,
      );
    }
  }
  if (patch.thread) {
    const label = cleanLabel(patch.thread.label);
    if (label) {
      next.threads = upsertByLabel(next.threads, {
        id: slugId("thread", label),
        label,
        status: patch.thread.status,
        lastAdvanced: turn,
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
        lastAdvanced: turn,
      }, MAX_PRESSURES);
    }
  }
  if (patch.relationship) {
    const character = cleanLabel(patch.relationship.character);
    if (character) {
      const index = next.relationships.findIndex((item) => item.character.toLowerCase() === character.toLowerCase());
      const existing = index === -1 ? { character, stance: 0, updatedTurn: turn } : next.relationships[index]!;
      const updated: SceneRelationship = {
        character: existing.character,
        stance: Math.min(10, Math.max(-10, Math.round(existing.stance + patch.relationship.stance))),
        updatedTurn: turn,
      };
      const list = [...next.relationships];
      if (index === -1) list.push(updated);
      else list[index] = updated;
      next.relationships = list.slice(-MAX_RELATIONSHIPS);
    }
  }
  if (patch.spatialPatch) {
    next.space = applySpatialPatch(next.space, patch.spatialPatch, turn, Boolean(locks.space));
  }
  return next;
}

/** Applies a direct user edit from the World tab (bypasses automatic locks). */
export function applyManualWorldStateEdit(state: WorldState, edit: WorldStateManualEdit): WorldState {
  const baseSpace = state.space ?? defaultPhysicalSpace();
  const next: WorldState = {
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
      objects: baseSpace.objects.map((object) => ({ ...object })),
    },
    lockedFields: { ...state.lockedFields },
    updatedAt: Date.now(),
  };

  if (edit.location !== undefined) next.location = cleanLabel(edit.location) || null;
  if (edit.danger !== undefined) next.danger = clampLevel(edit.danger, next.danger);
  if (edit.tension !== undefined) next.tension = clampLevel(edit.tension, next.tension);
  if (edit.clockMinutes !== undefined && Number.isFinite(Number(edit.clockMinutes))) {
    next.clockMinutes = Math.max(0, Math.floor(Number(edit.clockMinutes)));
  }
  if (edit.clockAdvanceMinutes && Number.isFinite(Number(edit.clockAdvanceMinutes))) {
    next.clockMinutes = Math.max(0, next.clockMinutes + Math.floor(Number(edit.clockAdvanceMinutes)));
  }
  if (edit.addCharacter) {
    const name = cleanLabel(edit.addCharacter);
    if (name) next.characters = normalizeStringList([...next.characters, name], MAX_CHARACTERS);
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
        lastAdvanced: next.turn,
      }, MAX_THREADS);
    }
  }
  if (edit.setThreadStatus) {
    const { id, status } = edit.setThreadStatus;
    if (["open", "resolved", "dormant", "abandoned"].includes(status)) {
      next.threads = next.threads.map((thread) =>
        thread.id === id ? { ...thread, status, lastAdvanced: next.turn } : thread,
      );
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
        stale: false,
      }, MAX_HOOKS);
    }
  }
  if (edit.toggleHookStale) {
    next.hooks = next.hooks.map((hook) =>
      hook.id === edit.toggleHookStale ? { ...hook, stale: !hook.stale, lastAdvanced: next.turn } : hook,
    );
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
        lastAdvanced: next.turn,
      }, MAX_PRESSURES);
    }
  }
  if (edit.setPressureStatus) {
    const { id, status } = edit.setPressureStatus;
    if (status === "active" || status === "resolved") {
      next.offscreenPressures = next.offscreenPressures.map((pressure) =>
        pressure.id === id ? { ...pressure, status, lastAdvanced: next.turn } : pressure,
      );
    }
  }
  if (edit.removePressure) {
    next.offscreenPressures = next.offscreenPressures.filter((pressure) => pressure.id !== edit.removePressure);
  }
  if (edit.setRelationship) {
    const character = cleanLabel(edit.setRelationship.character);
    if (character) {
      const index = next.relationships.findIndex((item) => item.character.toLowerCase() === character.toLowerCase());
      const baseStance = index === -1 ? 0 : next.relationships[index]!.stance;
      const targetStance = typeof edit.setRelationship.delta === "number" && Number.isFinite(edit.setRelationship.delta)
        ? baseStance + edit.setRelationship.delta
        : edit.setRelationship.stance;
      const updated: SceneRelationship = {
        character: index === -1 ? character : next.relationships[index]!.character,
        stance: Math.min(10, Math.max(-10, Math.round(Number.isFinite(targetStance) ? targetStance : baseStance))),
        updatedTurn: next.turn,
      };
      if (index === -1) next.relationships = [...next.relationships, updated].slice(-MAX_RELATIONSHIPS);
      else next.relationships[index] = updated;
    }
  }
  if (edit.removeRelationship) {
    const target = cleanLabel(edit.removeRelationship).toLowerCase();
    next.relationships = next.relationships.filter((item) => item.character.toLowerCase() !== target);
  }
  if (edit.setLayoutNotes !== undefined) {
    next.space.layoutNotes = typeof edit.setLayoutNotes === "string"
      ? edit.setLayoutNotes.replace(/\s+/g, " ").trim().slice(0, 280)
      : "";
  }
  if (edit.addZone) {
    next.space.zones = ensureZone(next.space.zones, edit.addZone);
  }
  if (edit.removeZone) {
    const target = cleanLabel(edit.removeZone).toLowerCase();
    next.space.zones = next.space.zones.filter((zone) => zone.toLowerCase() !== target);
    next.space.actors = next.space.actors.map((actor) =>
      actor.zone.toLowerCase() === target ? { ...actor, zone: "" } : actor,
    );
    next.space.objects = next.space.objects.map((object) =>
      object.zone.toLowerCase() === target ? { ...object, zone: "" } : object,
    );
  }
  if (edit.upsertActor) {
    const name = cleanLabel(edit.upsertActor.name).slice(0, 80);
    if (name) {
      const idx = next.space.actors.findIndex((actor) =>
        (edit.upsertActor!.id && actor.id === edit.upsertActor!.id) || actor.name.toLowerCase() === name.toLowerCase(),
      );
      const existing = idx === -1 ? null : next.space.actors[idx]!;
      const zone = edit.upsertActor.zone !== undefined ? cleanLabel(edit.upsertActor.zone).slice(0, 80) : (existing?.zone ?? "");
      const updated: SpatialActor = {
        id: existing?.id ?? slugId("actor", name),
        name,
        zone,
        posture: edit.upsertActor.posture !== undefined ? cleanLabel(edit.upsertActor.posture).slice(0, 140) : (existing?.posture ?? ""),
        orientation: edit.upsertActor.orientation !== undefined ? cleanLabel(edit.upsertActor.orientation).slice(0, 140) : (existing?.orientation ?? ""),
        holding: edit.upsertActor.holding !== undefined ? cleanLabel(edit.upsertActor.holding).slice(0, 120) : (existing?.holding ?? ""),
        ...(existing?.locked ? { locked: true } : {}),
        updatedTurn: next.turn,
      };
      if (idx === -1) next.space.actors = [...next.space.actors, updated].slice(-MAX_SPATIAL_ACTORS);
      else next.space.actors[idx] = updated;
      if (zone) next.space.zones = ensureZone(next.space.zones, zone);
    }
  }
  if (edit.removeActor) {
    const target = cleanLabel(edit.removeActor).toLowerCase();
    next.space.actors = next.space.actors.filter((actor) => actor.id.toLowerCase() !== target && actor.name.toLowerCase() !== target);
  }
  if (edit.toggleActorLock) {
    next.space.actors = next.space.actors.map((actor) => {
      if (actor.id !== edit.toggleActorLock!.id) return actor;
      if (edit.toggleActorLock!.locked) return { ...actor, locked: true };
      const { locked: _removed, ...rest } = actor;
      return rest;
    });
  }
  if (edit.upsertObject) {
    const name = cleanLabel(edit.upsertObject.name).slice(0, 80);
    if (name) {
      const idx = next.space.objects.findIndex((object) =>
        (edit.upsertObject!.id && object.id === edit.upsertObject!.id) || object.name.toLowerCase() === name.toLowerCase(),
      );
      const existing = idx === -1 ? null : next.space.objects[idx]!;
      const zone = edit.upsertObject.zone !== undefined ? cleanLabel(edit.upsertObject.zone).slice(0, 80) : (existing?.zone ?? "");
      const updated: SpatialObject = {
        id: existing?.id ?? slugId("obj", name),
        name,
        zone,
        state: edit.upsertObject.state !== undefined ? cleanLabel(edit.upsertObject.state).slice(0, 120) : (existing?.state ?? ""),
      };
      if (idx === -1) next.space.objects = [...next.space.objects, updated].slice(-MAX_SPATIAL_OBJECTS);
      else next.space.objects[idx] = updated;
      if (zone) next.space.zones = ensureZone(next.space.zones, zone);
    }
  }
  if (edit.removeObject) {
    const target = cleanLabel(edit.removeObject).toLowerCase();
    next.space.objects = next.space.objects.filter((object) => object.id.toLowerCase() !== target && object.name.toLowerCase() !== target);
  }
  if (edit.toggleLock && LOCK_KEYS.includes(edit.toggleLock.field)) {
    if (edit.toggleLock.locked) next.lockedFields[edit.toggleLock.field] = true;
    else delete next.lockedFields[edit.toggleLock.field];
  }

  return next;
}

/* ------------------------------------------------------------------ *
 * Committing gate decisions & Director state patches
 * ------------------------------------------------------------------ */

function readChoice(records: JevGateRecord[], gateId: string): string | null {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "string") return null;
  return record.value;
}

function readNumber(records: JevGateRecord[], gateId: string): number | null {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "number") return null;
  return record.value;
}

function readBoolean(records: JevGateRecord[], gateId: string): boolean | null {
  const record = records.find((entry) => entry.gateId === gateId);
  if (!record || record.usedFallback || typeof record.value !== "boolean") return null;
  return record.value;
}

const CLOCK_MINUTES: Record<string, number> = { none: 0, minutes: 5, hours: 120, day: 1440 };

/** The `thread_lifecycle` gate vocabulary mapped onto the persisted thread status. */
const THREAD_STATUS: Record<string, SceneThread["status"]> = {
  continue: "open",
  resolve: "resolved",
  dormant: "dormant",
  abandoned: "abandoned",
};

export interface CommitWorldStateExtras {
  gateRecords?: JevGateRecord[];
  directorPatch?: DirectorStatePatch | null;
  activeCharacterName?: string | null;
  jevUsed?: boolean;
}

/**
 * Merges Jev decisions (both pre-Director gate records and post-Director verify
 * records) and optional structured Director `state_patch` output into the
 * persisted scene state.
 *
 * Works standalone when Jev is disabled (`jevUsed === false`) as well as when
 * Jev is active. Respects `state.lockedFields`.
 */
export function commitWorldState(
  state: WorldState,
  records: JevGateRecord[],
  threadLabel: string | null,
  extras: CommitWorldStateExtras = {},
): WorldState {
  const turn = state.turn + 1;
  const patch: WorldStatePatch = {};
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

  const sceneTrackingExplicitlyNo = Boolean(sceneChanged && !sceneChanged.usedFallback && sceneChanged.value === false);
  const sceneTrackingExplicitlyYes = Boolean(sceneChanged && !sceneChanged.usedFallback && sceneChanged.value === true);

  const allowJevStateMutations = !jevUsed
    ? false
    : sceneChanged
      ? sceneTrackingExplicitlyYes
      : Boolean(tensionScore !== null || relationshipScore !== null || clockChoice || npcEntryChoice || lifecycle);

  // Explicit structured patches from the Director apply unless Jev's
  // scene_state_tracking confidently ruled out any scene change. Spatial
  // patches always reconcile physical movements from the latest exchange.
  const allowDirectorPatch = Boolean(directorPatch && !sceneTrackingExplicitlyNo);
  const allowSpatialOnly = Boolean(directorPatch?.space && sceneTrackingExplicitlyNo);

  // When claim_extraction is enabled and confidently returns false ("purely
  // atmospheric, commits nothing"), withhold speculative concrete mutations.
  const allowConcreteClaims = claimExtracted !== false;

  if (allowDirectorPatch && directorPatch && allowConcreteClaims) {
    if (directorPatch.location !== undefined) patch.location = directorPatch.location;
    if (directorPatch.dangerDelta) patch.danger = clampLevel(state.danger + directorPatch.dangerDelta, state.danger);
    if (directorPatch.charactersAdd?.length) patch.charactersAdd = directorPatch.charactersAdd;
    if (directorPatch.charactersRemove?.length) patch.charactersRemove = directorPatch.charactersRemove;
    if (directorPatch.hookAdd) patch.hook = { label: directorPatch.hookAdd, stale: false };
    if (directorPatch.hookResolve) patch.hookResolve = directorPatch.hookResolve;
    if (directorPatch.pressureAdd) patch.pressure = { label: directorPatch.pressureAdd, status: "active" };
    if (directorPatch.pressureResolve) patch.pressure = { label: directorPatch.pressureResolve, status: "resolved" };
    if (directorPatch.clockAdvanceMinutes) patch.clockAdvanceMinutes = directorPatch.clockAdvanceMinutes;
    if (directorPatch.relationshipDelta) {
      patch.relationship = {
        character: directorPatch.relationshipDelta.character,
        stance: directorPatch.relationshipDelta.delta,
      };
    }
    if (directorPatch.space) {
      patch.spatialPatch = directorPatch.space;
    }
  } else if (allowSpatialOnly && directorPatch?.space && allowConcreteClaims) {
    patch.spatialPatch = directorPatch.space;
  }

  if (allowJevStateMutations || allowDirectorPatch) {
    // Apply tension as a true additive delta (Jev 0..4 score centered at 2, or Director delta).
    if (allowJevStateMutations && tensionScore !== null) {
      const delta = Math.round(tensionScore - 2);
      if (delta !== 0) patch.tension = clampLevel(state.tension + delta, state.tension);
    } else if (allowDirectorPatch && directorPatch?.tensionDelta) {
      patch.tension = clampLevel(state.tension + directorPatch.tensionDelta, state.tension);
    }

    // Apply Jev relationship delta to a named NPC when known (Director patch or active character).
    if (allowJevStateMutations && relationshipScore !== null && !patch.relationship) {
      const delta = Math.round(relationshipScore - 2);
      if (delta !== 0) {
        const target = cleanLabel(extras.activeCharacterName) || "scene";
        patch.relationship = { character: target, stance: delta };
      }
    }

    // Apply pre-Director `time_clock` when Director did not specify an exact minute advance.
    if (allowJevStateMutations && clockChoice && !patch.clockAdvanceMinutes) {
      const minutes = CLOCK_MINUTES[clockChoice] ?? 0;
      if (minutes > 0) patch.clockAdvanceMinutes = minutes;
    }

    // Apply pre-Director `npc_entry_exit` hook only if concrete claims are permitted and no hook was already set.
    if (allowJevStateMutations && allowConcreteClaims && npcEntryChoice === "enter_new" && !patch.hook && !patch.charactersAdd?.length) {
      patch.hook = { label: "A new character has entered the scene", stale: false };
    }
  }

  const label = validateThreadLabel(threadLabel);
  if (label && allowConcreteClaims && !sceneTrackingExplicitlyNo) {
    // When `thread_lifecycle` is enabled and answered, follow its exact status;
    // otherwise (including default Jev Core where `thread_lifecycle` is off),
    // treat a valid Director `thread_label` as an open thread.
    const status = lifecycle ? THREAD_STATUS[lifecycle] : (allowJevStateMutations || allowDirectorPatch || !jevUsed ? "open" : undefined);
    if (status && (status === "open" || state.threads.some((thread) => thread.label.toLowerCase() === label.toLowerCase()))) {
      patch.thread = { label, status };
    }
  }

  if (Object.keys(patch).length === 0) {
    return { ...state, turn, updatedAt: Date.now() };
  }
  return applyWorldStatePatch(state, patch, turn);
}

/* ------------------------------------------------------------------ *
 * Timeline checkpoint management (swipes, deletes, chat forks)
 * ------------------------------------------------------------------ */

/**
 * Chooses the WorldState baseline for an incoming generation.
 * For swipes and regenerations targeting an existing message, rolls back to the
 * checkpoint immediately preceding that message so we never stack updates from
 * the rejected swipe.
 */
export function resolveBaselineForGeneration(
  doc: WorldStateDocument,
  options: { generationType: string; excludeMessageId?: string | null },
): WorldState {
  const { generationType, excludeMessageId } = options;
  if ((generationType === "swipe" || generationType === "regenerate") && excludeMessageId && doc.checkpoints.length > 0) {
    const firstMatch = doc.checkpoints.findIndex((cp) => cp.messageId === excludeMessageId);
    if (firstMatch > 0) return normalizeWorldState(doc.checkpoints[firstMatch - 1]!.state);
    if (firstMatch === 0) return defaultWorldState();
  }
  return doc.state;
}

export function recordWorldStateCheckpoint(
  doc: WorldStateDocument,
  checkpoint: WorldStateCheckpoint,
): WorldStateDocument {
  const filtered = doc.checkpoints.filter(
    (entry) => !(entry.messageId === checkpoint.messageId && entry.swipeId === checkpoint.swipeId),
  );
  const checkpoints = [...filtered, checkpoint].slice(-MAX_CHECKPOINTS);
  return {
    version: 2,
    state: checkpoint.state,
    checkpoints,
  };
}

export function syncWorldStateForSwipe(
  doc: WorldStateDocument,
  messageId: string,
  swipeId: number,
  action: "added" | "updated" | "deleted" | "navigated",
  activeSwipeId = swipeId,
): WorldStateDocument {
  if (!messageId) return doc;
  let checkpoints = [...doc.checkpoints];
  if (action === "deleted") {
    checkpoints = checkpoints
      .filter((entry) => !(entry.messageId === messageId && entry.swipeId === swipeId))
      .map((entry) =>
        entry.messageId === messageId && entry.swipeId > swipeId
          ? { ...entry, swipeId: entry.swipeId - 1 }
          : entry,
      );
  }
  const exact = checkpoints.find((entry) => entry.messageId === messageId && entry.swipeId === activeSwipeId);
  if (exact) {
    return { version: 2, state: normalizeWorldState(exact.state), checkpoints };
  }
  if (action === "navigated" || action === "deleted") {
    const firstForMsg = checkpoints.findIndex((entry) => entry.messageId === messageId);
    if (firstForMsg > 0) {
      return { version: 2, state: normalizeWorldState(checkpoints[firstForMsg - 1]!.state), checkpoints };
    }
    if (firstForMsg === 0) {
      return { version: 2, state: defaultWorldState(), checkpoints };
    }
  }
  return { version: 2, state: doc.state, checkpoints };
}

export function rollbackWorldStateForDeletedMessages(
  doc: WorldStateDocument,
  deletedMessageIds: readonly string[],
): WorldStateDocument {
  const deleted = new Set(deletedMessageIds.filter(Boolean));
  if (deleted.size === 0 || doc.checkpoints.length === 0) return doc;
  const hadMatch = doc.checkpoints.some((entry) => deleted.has(entry.messageId));
  if (!hadMatch) return doc;
  const remaining = doc.checkpoints.filter((entry) => !deleted.has(entry.messageId));
  const latest = remaining.at(-1);
  return {
    version: 2,
    state: latest ? normalizeWorldState(latest.state) : defaultWorldState(),
    checkpoints: remaining,
  };
}

export function forkWorldStateDocument(
  doc: WorldStateDocument,
  forkedAtMessageId?: string | null,
): WorldStateDocument {
  if (!forkedAtMessageId || doc.checkpoints.length === 0) {
    return {
      version: 2,
      state: normalizeWorldState(doc.state),
      checkpoints: doc.checkpoints.map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) })),
    };
  }
  let cutoff = -1;
  for (let i = doc.checkpoints.length - 1; i >= 0; i -= 1) {
    if (doc.checkpoints[i]!.messageId === forkedAtMessageId) {
      cutoff = i;
      break;
    }
  }
  if (cutoff === -1) {
    return {
      version: 2,
      state: normalizeWorldState(doc.state),
      checkpoints: doc.checkpoints.map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) })),
    };
  }
  const trimmed = doc.checkpoints.slice(0, cutoff + 1).map((cp) => ({ ...cp, state: normalizeWorldState(cp.state) }));
  return {
    version: 2,
    state: normalizeWorldState(trimmed[trimmed.length - 1]!.state),
    checkpoints: trimmed,
  };
}

/** Formats elapsed minutes for UI labels (e.g. `1h 30m`, `2d 3h`). */
export function formatClockMinutes(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  if (total < 60) return `${total}m`;
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  return parts.join(" ");
}

function formatSpatialActorSummary(actor: SpatialActor): string {
  const details = [
    actor.posture || null,
    actor.orientation || null,
    actor.holding ? `holding ${actor.holding}` : null,
  ].filter(Boolean);
  return details.length ? `${actor.name} (${details.join("; ")})` : actor.name;
}

/**
 * Renders a compact, zone-grouped physical blocking summary for main-model
 * prompt continuity and Director/Jev awareness. Returns null if no spatial
 * layout, zones, actors, or props are tracked yet.
 */
export function projectSpatialState(state: WorldState, includeSetting = true): string | null {
  const space = state.space ?? defaultPhysicalSpace();
  const hasContent = Boolean(
    space.layoutNotes || space.zones.length || space.actors.length || space.objects.length,
  );
  if (!hasContent) return null;

  const lines: string[] = [];
  if (includeSetting && state.location) lines.push(`Setting: ${state.location}`);
  if (space.layoutNotes) lines.push(`Layout: ${space.layoutNotes}`);

  const orderedZones: string[] = [...space.zones];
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
    const segments: string[] = [];
    if (actorsInZone.length) segments.push(actorsInZone.map(formatSpatialActorSummary).join(", "));
    if (objectsInZone.length) {
      segments.push(`Props: ${objectsInZone.map((o) => (o.state ? `${o.name} (${o.state})` : o.name)).join(", ")}`);
    }
    lines.push(segments.length ? `- ${zone}: ${segments.join(" · ")}` : `- ${zone}: (empty)`);
  }

  const unassignedActors = space.actors.filter((actor) => !actor.zone);
  const unassignedObjects = space.objects.filter((object) => !object.zone);
  if (unassignedActors.length || unassignedObjects.length) {
    const segments: string[] = [];
    if (unassignedActors.length) segments.push(unassignedActors.map(formatSpatialActorSummary).join(", "));
    if (unassignedObjects.length) {
      segments.push(`Props: ${unassignedObjects.map((o) => (o.state ? `${o.name} (${o.state})` : o.name)).join(", ")}`);
    }
    lines.push(`- Unassigned: ${segments.join(" · ")}`);
  }

  return lines.join("\n");
}

/**
 * Projects the persisted state into the compact string embedded in the Jev
 * `scene_state` field and the Director's labeled Scene State block.
 */
export function projectWorldState(state: WorldState): string {
  const lines: string[] = [];
  if (state.location) lines.push(`Location: ${state.location}`);
  lines.push(`Danger: ${state.danger}/5, Tension: ${state.tension}/5`);
  if (state.characters.length) lines.push(`Present: ${state.characters.join(", ")}`);
  const openThreads = state.threads.filter((thread) => thread.status === "open" || thread.status === "dormant");
  if (openThreads.length) {
    lines.push(`Open threads: ${openThreads.map((thread) => `${thread.label} (${thread.status})`).join("; ")}`);
  }
  const activePressures = state.offscreenPressures.filter((pressure) => pressure.status === "active");
  if (activePressures.length) {
    lines.push(`Offscreen pressures: ${activePressures.map((pressure) => pressure.label).join("; ")}`);
  }
  const activeHooks = state.hooks.filter((hook) => !hook.stale);
  if (activeHooks.length) lines.push(`Open hooks: ${activeHooks.map((hook) => hook.label).join("; ")}`);
  if (state.clockMinutes > 0) lines.push(`In-world clock: +${state.clockMinutes} minutes since the scene began`);
  if (state.relationships.length) {
    const notable = state.relationships.filter((relationship) => relationship.character !== "scene" && relationship.stance !== 0);
    if (notable.length) {
      lines.push(`Relationship shifts: ${notable.map((relationship) => `${relationship.character} ${relationship.stance > 0 ? "+" : ""}${relationship.stance}`).join(", ")}`);
    }
  }
  const spatial = projectSpatialState(state, false);
  if (spatial) lines.push(`Physical space:\n${spatial}`);
  return lines.join("\n");
}

/* ------------------------------------------------------------------ *
 * Persistence
 * ------------------------------------------------------------------ */

export function worldStatePath(chatId: string): string {
  const safe = chatId.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "unscoped";
  return `chats/${safe}/world.json`;
}

export interface WorldStateStore {
  getJson(path: string, options: { fallback: unknown; userId?: string }): Promise<unknown>;
  setJson(path: string, value: unknown, options: { indent?: number; userId?: string }): Promise<void>;
}

export async function loadWorldStateDocument(
  storage: WorldStateStore | null | undefined,
  chatId: string,
  userId?: string | null,
  enabled = DEFAULT_JEV_SETTINGS.worldStateEnabled,
): Promise<WorldStateDocument> {
  if (!enabled || !chatId || !storage?.getJson) return defaultWorldStateDocument();
  try {
    const stored = await storage.getJson(worldStatePath(chatId), { fallback: {}, userId: userId ?? undefined });
    return normalizeWorldStateDocument(stored);
  } catch {
    return defaultWorldStateDocument();
  }
}

export async function saveWorldStateDocument(
  storage: WorldStateStore | null | undefined,
  chatId: string,
  doc: WorldStateDocument,
  userId?: string | null,
): Promise<void> {
  if (!chatId || !storage?.setJson) return;
  try {
    await storage.setJson(worldStatePath(chatId), doc, { indent: 2, userId: userId ?? undefined });
  } catch {
    // World state is an optimization; losing it must never break a generation.
  }
}

export async function loadWorldState(
  storage: WorldStateStore | null | undefined,
  chatId: string,
  userId?: string | null,
  enabled = DEFAULT_JEV_SETTINGS.worldStateEnabled,
): Promise<WorldState> {
  const doc = await loadWorldStateDocument(storage, chatId, userId, enabled);
  return doc.state;
}

export async function saveWorldState(
  storage: WorldStateStore | null | undefined,
  chatId: string,
  state: WorldState,
  userId?: string | null,
): Promise<void> {
  if (!chatId || !storage?.setJson) return;
  try {
    const existing = await loadWorldStateDocument(storage, chatId, userId, true);
    await saveWorldStateDocument(storage, chatId, { ...existing, state }, userId);
  } catch {
    // World state is an optimization; losing it must never break a generation.
  }
}
