import type {
  ChatNotesState,
  ConnectionOption,
  DecisionModelOption,
  JevPresetId,
  LiveTurnPhase,
  LumiWorldSettings,
  RunLogEntry,
} from "./shared";
import type { WorldState, WorldStateManualEdit } from "./world-state";

export interface PermissionState {
  interceptor: boolean;
  generation: boolean;
  chats: boolean;
  characters: boolean;
  personas: boolean;
  worldBooks: boolean;
  decisions: boolean;
}

export interface FrontendState {
  settings: LumiWorldSettings;
  connections: ConnectionOption[];
  connectionError?: string | null;
  runs: RunLogEntry[];
  permissions: PermissionState;
  decisionConnections: ConnectionOption[];
  decisionConnectionError: string | null;
  /** Whether the host advertises decisions-v1 and provides the Decisions API. */
  decisionsAvailable: boolean;
  /** Count of currently enabled Jev gates (including default-on gates). */
  activeGateCount: number;
  activeChatId?: string | null;
  worldState?: WorldState | null;
  worldCheckpointCount?: number;
  chatNotes?: ChatNotesState | null;
  livePhase?: LiveTurnPhase | null;
}

export type FrontendToBackend =
  | { type: "ready"; chatId?: string | null; characterId?: string | null }
  | { type: "refresh_state"; chatId?: string | null; characterId?: string | null }
  | { type: "save_settings"; revision: number; settings: Partial<LumiWorldSettings>; chatId?: string | null; characterId?: string | null }
  | { type: "save_chat_notes"; chatId: string; patch: Partial<ChatNotesState>; characterId?: string | null }
  | { type: "update_world_state"; chatId: string; patch: WorldStateManualEdit; characterId?: string | null }
  | { type: "reset_world_state"; chatId: string; characterId?: string | null }
  | { type: "apply_jev_preset"; presetId: JevPresetId; chatId?: string | null; characterId?: string | null }
  | { type: "force_next_turn"; chatId: string; enabled: boolean; characterId?: string | null }
  | { type: "test_controller"; settings?: Partial<LumiWorldSettings>; chatId?: string | null; characterId?: string | null }
  | { type: "test_jev"; settings?: Partial<LumiWorldSettings>; chatId?: string | null; characterId?: string | null }
  | { type: "get_decision_models"; connectionId: string | null; requestId?: number; chatId?: string | null; characterId?: string | null };

export type BackendToFrontend =
  | { type: "state"; state: FrontendState }
  | { type: "settings_saved"; revision: number; settings: LumiWorldSettings }
  | { type: "settings_save_error"; revision: number; message: string }
  | { type: "world_state_updated"; chatId: string; worldState: WorldState; checkpointCount: number }
  | { type: "chat_notes_updated"; chatId: string; chatNotes: ChatNotesState }
  | { type: "turn_phase"; phase: LiveTurnPhase | null }
  | { type: "run_logged"; run: RunLogEntry }
  | { type: "test_result"; ok: true; directive: string; durationMs: number; model: string; connectionName: string }
  | { type: "test_result"; ok: false; error: string }
  | { type: "jev_test_result"; ok: true; latencyMs: number; model: string; provider: string; answer: string; confidence: number | null }
  | { type: "jev_test_result"; ok: false; error: string }
  | { type: "decision_models"; connectionId: string | null; requestId?: number; models: DecisionModelOption[]; error: string | null }
  | { type: "error"; message: string };
