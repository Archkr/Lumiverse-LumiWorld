<div align="center">

# LumiWorld

**A private Director for your next Lumiverse reply.**

[![Version](https://img.shields.io/badge/version-0.6.0-8b7cf6)](./spindle.json)
[![Lumiverse](https://img.shields.io/badge/Lumiverse-%E2%89%A5%201.2.5-d4a35a)](https://github.com/prolix-oc/Lumiverse)
[![License](https://img.shields.io/badge/license-Lumiverse%20Community%202.0-6f9f78)](./LICENSE.md)

*Give the world a reason to move forward.*

</div>

LumiWorld prepares a short piece of direction before the main model writes its next reply. It considers the recent conversation and the context you enable, then suggests how the environment, NPCs, consequences, or hidden pressures should develop.

The resulting note is added to the main model’s prompt. Your chat model still writes the scene.

Prompt previews, including LumiCache’s automatic health checks, skip the Director and Jev.

> **Private means prompt context:** Director notes are intended to stay out of the visible story. They are sent to the selected models and can be inspected in Prompt Breakdown. This is not an encryption or secrecy guarantee.

---

## Table of contents

- [At a glance](#at-a-glance)
- [How it works](#how-it-works)
- [Compatibility](#compatibility)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Jev decisions](#jev-decisions)
- [All 36 decisions](#all-36-decisions)
- [The drawer](#the-drawer)
- [Settings reference](#settings-reference)
- [Prompt templates](#prompt-templates)
- [Testing and Prompt Breakdown](#testing-and-prompt-breakdown)
- [Generation time and usage](#generation-time-and-usage)
- [Permissions](#permissions)
- [Privacy and storage](#privacy-and-storage)
- [Upgrading](#upgrading)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [License](#license)

---

## At a glance

| Feature | What it does |
|---|---|
| **Direction before each reply** | Prepares a fresh note about what should change, how NPCs should respond, and what should remain unresolved. |
| **Cache-friendly placement** | Defaults to inserting the Director note right before the latest user message (or at custom chat depth / top), keeping prefix KV caches warm. |
| **Editable World State ledger** | Tracks per-chat location, tension, danger, clock, present cast, story threads, open hooks, offscreen pressures, relationships, and **Physical Space & Character Postures** (with a visual zone map) — editable & lockable in the **World** tab, and synced across swipes, deletions, and chat forks. |
| **Per-chat & one-shot notes** | Keep story-specific notes isolated per chat, queue one-shot guidance that auto-clears after the next reply lands, or share global notes across chats. |
| **Cadence & Command Palette** | Run every N turns, force the next reply on demand, or trigger quick actions from Lumiverse's Command Palette (`Cmd/Ctrl+K`). |
| **Your choice of model** | Uses a saved Lumiverse connection with an optional model override (plus an optional strong target for Jev routing). |
| **Selective triggers** | Runs before new replies, continuations, regenerations, swipes, and impersonations only when selected, forwarding rejected swipes and regeneration feedback automatically. |
| **Context controls** | Includes recent chat history plus optional character, persona, Scene State, long-term chat memories, and parallel-fetched activated World Info context. |
| **Three-view drawer** | **World**, **Director**, and **Jev** views inside one tab with a searchable multi-page built-in Guide, folder-organized connection pickers, live progress indicators, and a recent Director turn history viewer. |
| **Automatic saving** | Saves edits as you make them and retains the draft for retry if a save fails. |
| **Inspectable output** | Attributes the injected block as **LumiWorld Director** at its exact inserted index in Prompt Breakdown. |
| **Graceful failure & cancellation** | Continues normal generation if the Director fails or times out, and aborts in-flight calls immediately if you stop a generation. |
| **Optional Jev companion** | Asks a fast System One Decision model whether a turn needs the Director, compacts/filters context, verifies drafts, and offers 1-click gate presets (**Core**, **Lite**, **Strict**, **Storyteller**). |
| **Prompt presets** | Save named system/user prompt pairs and switch between them while keeping the built-in defaults. |

## How it works

```mermaid
flowchart TD
    A[Selected reply type] --> B{Jev available?}
    B -- No --> D[Director drafts a private note]
    B -- Yes --> C[Jev answers pre-Director questions]
    C -- Confident skip --> H[Chat model writes reply without a note]
    C -- Run --> D
    D --> E{Usable draft?}
    E -- No --> H
    E -- Yes, Jev available --> F[Jev verifies; one repair if triggered]
    E -- Yes, Jev unavailable --> G[Add LumiWorld Director block]
    F --> G
    G --> I[Chat model writes reply with the note]
```

1. **A selected generation begins.** LumiWorld checks whether the Director is enabled for that reply type and turn cadence (unless forced or steered by a one-shot note).
2. **If Jev is available, it answers the pre-Director questions.** A confident “no” from Smart Director triggering skips the Director (unless forced). Other accepted answers filter context, compact history, route to a strong model, or become private guidance.
3. **The Director receives its selected context (including Scene State, chat/one-shot notes, and any regen/swipe feedback) and writes a directive.** The built-in prompt asks for concrete changes, NPC pressure, consequences, what stays unresolved, and an optional structured `state_patch`. LumiWorld imposes no fixed output character limit.
4. **If Jev is available, it checks the draft.** A confirmed violation (including ignoring explicit Director notes when User-intent arbitration is enabled) or inconclusive key guardrail triggers one repair attempt and a recheck; Contradiction localization prefers targeted patching when applicable.
5. **The chat model receives only a cleared note.** LumiWorld inserts the **LumiWorld Director** block at your configured placement (default: right before the latest user message, preserving prefix KV caches) and commits the staged World State checkpoint + one-shot note clear once the visible reply succeeds.

No macro needs to be added to your character card or preset for the Director to work.

## Compatibility

| Requirement | Value |
|---|---|
| Lumiverse | `1.2.5` or newer; Jev additionally checks the host’s `decisions-v1` capability |
| Extension version | `0.6.0` |
| Director connection | An explicitly selected Lumiverse connection profile with a usable model |
| Essential permissions | `interceptor` and `generation`; `decisions` for Jev |
| Build output | Committed `dist/backend.js` and `dist/frontend.js` |

Settings are saved per Lumiverse user and apply across that user’s chats. The Director uses the context of the generation currently being processed.

## Installation

1. Copy the repository URL:

   ```text
   https://github.com/Archkr/Lumiverse-LumiWorld
   ```

2. Open **Lumiverse → Extensions → Install**.
3. Paste the repository URL and choose **Install**.
4. Enable **LumiWorld** and grant its permissions.
5. Open **LumiWorld** in the drawer.

The repository includes its built bundles, so a normal installation does not require a local build.

For updates, use the update action on LumiWorld’s entry in Lumiverse’s Extensions panel and reload the extension if prompted.

## Quick start

| Step | Action |
|---|---|
| 1 | Open the **LumiWorld** drawer. |
| 2 | Select a **Connection**. Leave **Model** blank to use that connection’s default, or choose an override. |
| 3 | Choose **Test Director** and check the result. Testing works while the Director is disabled. |
| 4 | Select the reply types under **Run before**. |
| 5 | Choose whether to include **Character**, **User persona**, and **Activated World Info**. |
| 6 | Optionally expand **Director notes** and add guidance for the scene. |
| 7 | Turn on the switch beside **Director** and wait for **All changes saved**. |
| 8 | Generate a reply, then inspect **LumiWorld Director** in Prompt Breakdown. |

For example, your Director notes might say:

```text
Let the storm complicate travel. Keep the observatory's purpose uncertain,
and give nearby NPCs practical reasons to disagree about entering it.
```

Director notes remain in your user settings until you change or clear them. Clear scene-specific guidance before moving to an unrelated chat.

**Want Jev as well?** First save a Decision connection in Lumiverse. Switch to the **Jev** view, turn it on, select that connection (or use the default Decision connection), and select **Test Jev**. The test uses a fixed sample without your chat content. Then generate a reply and expand **Last recorded Jev turn** to see what was asked, accepted, or ignored. Jev has its own Character, User persona, and Activated World Info switches.

## Jev decisions

Think of Jev as a fast **multiple-choice adviser**. The Director writes the private story note; Jev does not. LumiWorld gives Jev a compact description of the current turn and asks only the enabled questions that have enough context. Jev returns a yes/no probability, a choice, or a score. It does not give a written explanation for its answers.

There are **36 entries in the Decisions list**: 34 possible Jev questions and 2 records calculated by LumiWorld. Eleven entries are enabled by default, including both calculated ones. Enabling all 36 does not mean 36 API calls, and a question can be omitted when its required history or scene state is unavailable.

### What Jev can see

Jev receives recent chat turns up to its **History messages** limit, the derived scene state when available, and your Director notes. Its separate **Include in Jev state** switches control the active Character, User persona, Activated World Info, and Long-term chat memories summaries. Jev does **not** receive the full assembled main-model prompt or your Director prompt preset. When verifying, it also receives the Director's draft note. The **State cap (chars)** may shorten any of these fields.

The Director has separate context switches and a separate history limit. Turning a source off for Jev does not turn it off for the Director. When a Jev context switch is off, Jev's filter preserves that source for the Director rather than making a decision about unseen context.
The latest marked player chat action is kept separately for the Director and Jev verification. LumiWorld uses only marked chat history for user messages in those calls; unmarked user prompt blocks, including author notes, remain in Lumiverse's main prompt but are not forwarded to the Director or Jev.
Character context sent to the Director and Jev contains only the card's name, description, and personality. The card's opening message, example messages, scenario, and prompt instructions are excluded because they may describe a different scene. Marked chat history controls the current location, participants, and completed player actions.

### One turn, step by step

1. **Before the Director:** LumiWorld sends the applicable enabled pre-Director questions in one batch. Smart triggering can skip the Director only on a confident **no**. Context filtering can trim the Director's input. Model routing can select a configured strong target. Other confident answers become a separate guidance message in the Director's prompt.
2. **Director draft:** The Director writes one private note. A guidance answer describes a direction, such as “tighten the pace”; it does not force a specific NPC action or guarantee the model follows it.
3. **After the Director:** If Jev is available, LumiWorld sends the applicable verification questions in another batch with the draft note. A confirmed guardrail violation triggers **one** repair with the original draft included, followed by another Jev verification batch. Missing, low-confidence, or inconclusive answers use the guard's selected fallback. Repair actions get the same single rewrite and recheck; if repair fails or a guard still requires repair, the note is withheld.
4. **Visible reply and state:** A verified note or one allowed by its fallback enters the chat model's prompt. Derived scene state is saved only after a verified visible generation successfully ends; accepting an inconclusive check, previews, cancelled generations, failed generations, and withheld notes do not commit it.

Usually that is **one Jev request if the Director is skipped, or two if it runs**. A repair adds a Jev recheck and another Director generation. LumiWorld and the host do not automatically retry Decision evaluations. A failed or unconfigured Jev call falls back to the Director path.

### Answer types and confidence

| Type | What comes back | Example |
|---|---|---|
| **Yes/no (Noul)** | A probability of “yes”; `0.5` divides yes from no. | `0.29` means **no**, with approximately `0.71` derived confidence. The drawer shows `~0.71`. |
| **Choice** | One label from the offered options, plus probabilities and reported confidence. | Model routing: `cheap` or `strong`. |
| **Score** | A number on a five-level scale, usually `0–4`, plus reported confidence. | Emotional release: from “hold tension” to “release it now.” |

An answer is acted on only when its confidence reaches **both** the global floor and that decision's floor: the effective floor is the higher number. Defaults are `0.55` globally, `0.60` for yes/no questions, and `0.50` for Choice and Score. You can raise a decision's floor when you want to trust it less often. A missing answer also falls back. Low-confidence craft/world guidance is omitted from the Director prompt; it does not cause an extra Director call.
Continuity and repetition checks use a stricter `0.70` default floor. Their default fallback triggers the single repair pass; if still uncertain, the Director note is withheld. Setting a guard to `0.50` while leaving the global floor at `0.55` still requires `0.55` confidence; each expanded card displays its effective floor. An explicit “uncertain” or “borderline” answer also uses the fallback, even at high confidence.

For the three direct controls, an uncertain Smart trigger **runs the Director** by default, with an option to skip it; an uncertain context filter **keeps the available Director context**, and an uncertain model route **uses the normal Director target**. The five verification guards offer supported fallback actions: regenerate, patch, soften, drop a claim through a rewrite, accept the draft, ignore the answer, or withhold the note. Accept and ignore allow an inconclusive note through without saving derived scene state. These choices apply only to inconclusive answers; a confirmed violation still requires repair. Other uncertain answers are ignored, and their cards explain that fixed behavior without an action picker.

**Confidence caveat:** Jev does not report confidence for yes/no answers, so LumiWorld derives it from the probability. Choice and Score answers retain the confidence reported through the host; invalid or incomplete answers cause the host to reject that evaluation. The displayed answer and a **partial** turn badge do not mean every answer affected the result: check **Sent to Director**, **Decision ignored**, and the per-decision notes.

For example, Jev might return **Pacing control: tighten, confidence 0.82** and **NPC autonomy: assist, confidence 0.28**. With a `0.55` effective floor, the Director gets the tightening guidance, while the NPC suggestion is ignored. This is still one pre-Director Jev batch and one Director call. Likewise, **20 fallbacks** means 20 decisions were not trusted or were unanswered; it does not mean 20 Director calls.

### All 36 decisions

**Legend:** **Direct** changes a code path; **Guidance** is sent to the Director only when accepted; **Repair** can cause one rewrite; **State** may update saved scene state after a reply lands; **Record** is diagnostic only. “On” is the shipped default. The choices below are the actual categories Jev can return, shortened for readability.

#### Director control — 12 questions before the Director

| # | Decision | What Jev decides | Today | Default |
|---:|---|---|---|---|
| 1 | Smart Director triggering | Would this turn benefit from a private world development? Yes/no. | **Direct:** confident no skips the Director. | On |
| 2 | Context filtering | Keep all, history + character, World Info only, or history only. | **Direct:** trims the Director's context when Jev has seen the source. | On |
| 3 | Model routing | Is a cheap Director enough, or is a strong one warranted? | **Direct:** selects the configured strong connection/model if available. | On |
| 4 | Pacing control | Hold, tighten, slow, or turn the scene. | **Guidance** | Off |
| 5 | NPC autonomy | No action, confront, withdraw, reveal intent, assist, or conspire. | **Guidance** | Off |
| 6 | World movement | Should an offscreen faction or event advance? Yes/no. | **Guidance** | Off |
| 7 | Reveal control | Is a withheld reveal ready to begin landing? Yes/no. | **Guidance** | Off |
| 8 | Conflict escalation | Hold, escalate, interrupt, resolve, or redirect the conflict. | **Guidance** | Off |
| 9 | Story-thread management | Advance no thread, primary, secondary, newest, or neglected. | **Guidance:** names a thread category, not a specific thread. | Off |
| 10 | Arc position | Setup, rising action, turn, climax, or release. | **Guidance** | Off |
| 11 | Development shape | NPC action, dialogue, environment, revelation, time skip, or offscreen cut. | **Guidance** | Off |
| 12 | Focus selection | Player, active NPC, absent NPC, location, or faction. | **Guidance** | Off |

#### World progression — 4 questions before the Director

| # | Decision | What Jev decides | Today | Default |
|---:|---|---|---|---|
| 13 | Time and clock control | No time change, minutes, hours, or a day or more. | **Guidance + State:** advances the saved in-world clock when Director does not supply an exact minute delta. | Off |
| 14 | Environment and conditions | Unchanged, weather, light, location state, or worsening. | **Guidance** | Off |
| 15 | NPC entry and exit | None, known NPC enters, new NPC enters, or someone exits. | **Guidance + State:** records an entry hook when a new NPC enters and no specific cast delta was supplied. | Off |
| 16 | Consequence propagation | Contained, faction, relationship, thread, or broad effects. | **Guidance** | Off |

#### Guardrails — 6 questions after the Director

| # | Decision | What Jev checks | Today | Default |
|---:|---|---|---|---|
| 17 | Director verification | Clean, violation, or uncertain: does the draft contradict, repeat, or prematurely resolve something? | **Repair** on confident violation. | On |
| 18 | Player agency guard | Does the draft decide the player character's thoughts, words, or actions? **Yes means a problem.** | **Repair** on yes or an inconclusive answer; withhold if the recheck is not clean. | On |
| 19 | User-intent arbitration | Does the draft follow the player's instruction, world momentum, both, or is there no instruction? | **Repair:** runs when Director notes are present; triggers a `patch` repair if the draft sets explicit notes aside (`follows_world`). | Off |
| 20 | Duplicate suppression | New, repeated, or near-duplicate development? | **Repair** on repeat or an inconclusive answer; withhold if unresolved. | On |
| 21 | Continuity guard | Consistent, violation, or uncertain against established facts? | **Repair** on violation or an inconclusive answer; withhold if unresolved. | On |
| 22 | Intensity and boundary gating | Within range, borderline, or out of range? | **Repair** on out of range or an inconclusive answer; withhold if unresolved. | On |

#### State accuracy — 7 questions after the Director

| # | Decision | What Jev checks | Today | Default |
|---:|---|---|---|---|
| 23 | Claim extraction | Does the draft assert a concrete fact or change? Yes/no. | **State:** a confident **no** withholds speculative concrete state mutations (location, cast, hooks, pressures, threads). | Off |
| 24 | Contradiction localization | Is a contradiction limited to one replaceable element? Yes/no. | **Repair:** when confidently **yes** and `repair_strategy` did not override, prefers targeted `patch` over `full_retry`. | Off |
| 25 | Repair strategy | Accept, retry fully, patch, soften, or drop a claim. | **Repair:** selects the style only if another guardrail triggered repair. | Off |
| 26 | Scene state tracking | Did the draft change something worth saving? Yes/no. | **State:** gates the derived update after the reply lands. | On |
| 27 | Scene state diff | Five levels from tension falling sharply to rising sharply. | **State:** applied as an additive delta (`score - 2`) to stored tension, clamped `0–5`. | Off |
| 28 | Relationship deltas | Five levels from more hostile to more trusting. | **State:** applied to the named NPC from the Director's patch or active character when known. | Off |
| 29 | Thread lifecycle | Continue, resolve, dormant, or abandon the developed thread. | **State:** updates a validated `thread_label` from structured Director output; never uses note prose as a label. | Off |

#### Narrative direction — 5 questions before the Director

| # | Decision | What Jev decides | Today | Default |
|---:|---|---|---|---|
| 30 | Emotional release | Five levels from holding tension to needing an immediate release. | **Guidance** | Off |
| 31 | Foreshadowing | Plant a small future seed now? Yes/no. | **Guidance** | Off |
| 32 | Callback | Would echoing an earlier detail land well now? Yes/no. | **Guidance** | Off |
| 33 | Hook prioritization | Five levels of urgency for advancing the best open hook. | **Guidance** | Off |
| 34 | Context compaction | Is older history repetitive enough to summarize? Yes/no. | **Direct:** when confidently **yes**, compacts the Director's chat history window to the 6 most recent messages while keeping the latest player action intact. | Off |

#### Calculated by LumiWorld — 2 records, not Jev questions

| # | Decision | How it is calculated | Default |
|---:|---|---|---|
| 35 | Confidence escalation | Marks reported answers below their effective confidence floor when enabled. Missing answers use a fallback but are not themselves low-confidence escalations. | On |
| 36 | Graceful degradation | Records a failed/unavailable Jev phase when enabled and lets the Director proceed without Jev's judgment. | On |

**Note on presets and customization:** Use the **Quick presets** bar (**Core**, **Lite**, **Strict**, **Storyteller**) in the Jev view to apply a curated gate configuration in one click, then fine-tune any gate below. Computed gates (#35 and #36) now respect their enable switches cleanly.

### Setting it up and reading a turn

1. Open the **Jev** view and turn on its header switch.
2. Select a saved **Decision connection**, or leave it on the default Decision connection. Manage its provider, API key, endpoint, and default model in Lumiverse’s connection settings. Leave **Model** blank to use the connection’s model, choose a discovered model, or enter an exact model ID manually (including a leading `~` in IDs such as `~typesafe/jev-latest`). Choose **Test Jev**. The test uses a fixed sample state without chat content. **A passing test verifies the connection, not the 36-decision turn flow.**
3. Choose the Character, User persona, and Activated World Info sources Jev may see. These switches are independent of the Director's. Under **Advanced settings**, set history, state cap, timeout, and the global confidence floor.
4. Expand **Decisions** to turn individual questions on or off and adjust their confidence floors. The count includes the two calculated records. Guidance questions omit uncertain answers rather than offering a configurable action. The drawer shows **custom** on changed entries and can reset their settings.
5. Generate a reply and expand **Last recorded Jev turn**. **Answered** means the Jev phase completed without a recorded fallback; **partial** means at least one answer fell back. The strip reports model, request count, fallback/escalation counts, timing, and tokens. The rows show raw answer, confidence, and whether accepted guidance reached the Director.

To check the actual chat flow, compare that Jev record with the generation's **Prompt Breakdown**. The breakdown shows the resulting **LumiWorld Director** system block when one was added; it does not show a separate Jev block. A successful Jev smoke test alone cannot show whether a decision reached the Director.

See [Lumiverse’s Decision connection setup](https://lumiverse.chat/guides/connections/decisions/) for provider configuration. Lumiverse manages credentials and endpoints; LumiWorld never receives or stores them. Built-in Decision providers are OpenRouter, NanoGPT, TypeSafe, and Inception (Mercury Decide). Jev is an external service: when enabled, the selected projected state and, during verification, the draft Director note go to the provider behind the selected connection. Unsupported model protocols cannot be used; models with unverified compatibility can be entered and tested.

### When the scene state advances

The per-chat **World State** ledger is enabled by default (`chats/<chatId>/world.json`), works both standalone (using structured `state_patch` output from the Director) and with Jev enabled, and is editable in the **World** tab.

- **Tracked fields:** location, danger (`0–5`), tension (`0–5`), elapsed in-world clock, present cast, story threads, open hooks, offscreen pressures, named character relationships, and **Physical Space & Blocking** (room layout/barriers, named zones, prop locations/states, and per-character zone, posture, facing/proximity, and held items — including the player character).
- **Visual Zone Map & spatial continuity:** the **World** tab renders characters and props grouped visually by zone with one-click zone movement, inline posture editing, and per-character or room-layout locks. When enabled, the reconciled `[Physical Space & Blocking]` summary is bundled directly inside `[LumiWorld Director]` so the main chat model stays anchored to exact physical positions without extra LLM calls.
- **Optional background post-reply sync:** toggle **Sync space after each reply (background)** in the **World** tab to run a lightweight asynchronous extraction pass right after each assistant reply finishes, updating the zone map immediately (even on cadence-skipped turns) with zero wait time added to generation.
- **Per-field & per-character locks:** lock location, tension, danger, clock, present cast, room layout, or individual characters in the **World** tab so automatic updates never overwrite manual edits.
- **Timeline-safe checkpoints:** commits are staged during interception and saved with a `(messageId, swipeId)` checkpoint only after `GENERATION_ENDED` succeeds. Swiping (`MESSAGE_SWIPED`), deleting messages (`MESSAGE_DELETED`), and forking a chat (`CHAT_FORKED`) automatically keep the ledger aligned with the active timeline.
- **Director visibility:** when **Scene state ledger** is enabled under Director context, the active summary is fed back into the Director prompt alongside Jev's `scene_state`.

The **strong Director target** is configured on the Director tab. When model routing says `strong`, LumiWorld uses that connection or model if set; with no strong target, both routes use the default Director target.

## The drawer

LumiWorld adds one drawer tab, **LumiWorld** (with a built-in native **Guide**), containing three views: **Director**, **World**, and **Jev**. The title, status line, and header switch follow whichever view is active.

- **Director view:** Per-chat **This chat** card (one-shot note, chat notes, **Direct next reply** force toggle, scene summary strip), default & strong connections, reply types, context toggles (including **Scene state ledger**), **Prompt placement & cadence** (cache-friendly placement, depth, role, every-N-turns cadence, live progress pill toggle), global Director notes, **Recent Director turns** history viewer, and advanced request/template settings.
- **World view:** Master World State toggle plus live editors and field locks for location, tension, danger, clock (`+15m`, `+1h`, `+1d`, reset), present cast, story threads, open hooks, offscreen pressures, relationships, and timeline checkpoint reset.
- **Jev view:** Master Jev toggle, saved Decision connection & model discovery, independent Jev context switches, **Quick presets** (**Core**, **Lite**, **Strict**, **Storyteller**), the full 36-decision accordion, and **Last recorded Jev turn** diagnostics.

### Command Palette shortcuts (`Cmd/Ctrl+K`)

- **LumiWorld: Steer next reply (one-shot note)** — queue private guidance for the next reply in the active chat.
- **LumiWorld: Direct next reply (force run)** — bypass cadence and Jev smart skipping for the next reply.
- **LumiWorld: Toggle Director on/off** — toggle automatic Director calls globally.
- **LumiWorld: Reset scene state for this chat** — clear the active chat's World State ledger and checkpoints.

## Settings reference

### Connection, triggers, and context

| Setting | Default | Behavior |
|---|---|---|
| Director | Off | Enables automatic calls before selected generations. |
| Connection | None | Required. Select a saved Lumiverse connection; there is no automatic fallback to your chat connection. |
| Model | Blank | Uses the selected connection’s default model unless overridden. |
| Run before | All five types | New reply, Continue, Regenerate, Swipe, and Impersonate. Quiet and background generations are excluded. |
| Character | On | Adds the active character’s context when available. |
| User persona | On | Adds the active persona’s context when available. |
| Activated World Info | Off | Adds activated World Info entries, rather than entire World Books. |
| Long-term chat memories | Off | Adds semantically recalled past conversation chunks via Lumiverse chat memory when chat vectorization is enabled. |
| Director notes | Empty | Sends extra guidance as a separate system message to the Director. Supports `{{user}}` and `{{char}}`. |

Context switches control what LumiWorld adds to the Director’s input. They do not remove context already present in the main model’s prompt. Jev has its own Character, User persona, and Activated World Info switches in the Jev view. If a Jev switch is off, its context filter preserves that source for the Director.

### Advanced settings (Director view)

| Setting | Default | Range / meaning |
|---|---|---|
| Temperature | `0.35` | `0–2`; controls variation in the Director’s response. |
| Timeout (ms) | `45000` | `1000–300000`; maximum wait for the Director call. Lumiverse caps interceptors at five minutes. |
| History messages | `12` | Most recent chat messages included in Director context. `0` excludes chat history. |
| Prompt cap (chars) | `60000` | `4000–500000`; caps the serialized history and enabled context, before custom templates and notes are added. |
| Run log limit | `12` | `0–50`; number of Director run records retained in extension storage. `0` disables retention of Director records. |

The prompt cap is measured in characters, not tokens. Large histories and custom templates still need to fit the selected model’s context window.
LumiWorld does not set a Director output limit or truncate the returned note. The selected provider or model may still impose its own limit.

### Advanced settings (Jev view)

| Setting | Default | Range / meaning |
|---|---|---|
| Decision connection | User’s default | A saved Lumiverse Decision connection. An unavailable explicit selection fails rather than silently using another connection. |
| Model | Blank | Uses the connection’s saved model. Overrides preserve exact IDs, including `~typesafe/jev-latest`. |
| State cap (chars) | `30000` | `2000–32000`; caps the projected state sent to Jev. Jev allows 32k tokens for the state. |
| History messages | `10` | Most recent chat messages included in that projection. `0` sends none. |
| Timeout (ms) | `8000` | `1000–30000`; maximum wait for a Decision evaluation. The host enforces a 30-second deadline. |
| Confidence floor | `0.55` | `0–1`; applies to every gate. An answer below it uses that gate’s fallback. |

Jev's context switches default to **Character on**, **User persona on**, and **Activated World Info off** on a fresh setup. Older Jev settings inherit the Director's existing switch values when they are first loaded with these independent controls. The derived world state is enabled by default in settings; the drawer does not currently offer a separate switch for it.

## Prompt templates

Open **Advanced settings → Prompt templates** to choose a saved pair of system
and user instructions for the Director. **Built-in default** is always available
and cannot be edited. Choose **New preset from current** to copy the selected
pair, name it, and edit its system and user templates. Switch presets from the
picker to compare versions; the selected pair is used on the next Director call.
Custom prompts saved before presets existed appear as **Previous custom prompt**.
Deleting a preset takes two clicks and returns to the built-in default.

For a simple A/B comparison, create **Variant A** from the built-in pair, edit it,
and use **Test Director** or a real reply. Select A and choose **New preset from
current** to make **Variant B**, then change just the wording you want to test.
Switch the **Active preset** between A and B before comparable turns. Wait for
**All changes saved** before generating; the selected pair is what the next
Director call uses. **Use built-in defaults** switches back without deleting A
or B.

The built-in templates ask for one forward-looking directive: concrete world changes, pressure on NPCs, what to show next, and what to leave unresolved. They discourage recaps and visible dialogue. The preferred response is:

```json
{"director_note":"Let the power fail in the west wing, forcing the caretaker to choose between protecting the visitors and concealing the locked archive."}
```

Plain text is also accepted. Only the final response content is used; a reasoning-only response does not produce a Director note.

<details>
<summary><b>Template variables</b></summary>

| Variable | Value |
|---|---|
| `{{prompt}}` | Formatted, size-limited Director context. Keep this in a template to include the selected context. |
| `{{generationType}}` | `normal`, `continue`, `regenerate`, `swipe`, or `impersonate`. |
| `{{user}}` | Resolved user/persona name, with `User` as the fallback. |
| `{{char}}` | Resolved character name, with `Character` as the fallback. |
| `{{chatId}}` | The current chat ID when available. |
| `{{connectionId}}` | Connection ID supplied by the intercepted generation; during a test, the selected Director connection ID. |
| `{{timestamp}}` | ISO timestamp for the Director request. |
| `{{maxDirectiveChars}}` | Legacy compatibility variable; now expands to `no fixed limit`. New templates should omit it. |

Director notes are always sent separately. The legacy `{{additionalNotes}}` variable expands to an empty string to avoid duplicating them.

Saving an empty system or user template restores its built-in default.

</details>

## Testing and Prompt Breakdown

**Test Director** sends a short sample scene about an ancient observatory during a storm. It uses the current draft connection, model, response settings, selected prompt preset, and Director notes. It does not load the active chat’s history, character, persona, or World Info, does not consult Jev, and does not add or change chat messages.

A successful test confirms that the connection can return a usable directive. To verify the complete chat flow:

1. Enable the Director and select a reply type.
2. Wait for **All changes saved**, then generate that type of reply in a chat.
3. Open Lumiverse’s **Prompt Breakdown** for the generation.
4. Look for the **LumiWorld Director** system block and inspect its note.

For Jev, also expand **Last recorded Jev turn** in the drawer. This shows which
decisions were sent as guidance, ignored for low confidence, used as direct
control, or only recorded. Prompt Breakdown shows the final note sent to the
chat model; it does not expose the Jev request body or each typed answer.

The drawer shows test feedback directly. It does not include a Recent activity section.

## Generation time and usage

With Jev off, an eligible reply makes one Director call before the main reply starts. With Jev on, a confident Smart Director triggering **no** can skip that call; otherwise Jev adds its decision requests alongside the Director call. A repair can add one Director regeneration and one Jev recheck. **Test Director** also makes a Director call. Provider billing follows the Director and Decision connections you selected.

The Director’s response time adds to the wait before the visible reply. History length, model choice, output budget, and enabled context affect usage and latency.

If another Director call is already running for the same user and chat, a duplicate request proceeds without an additional Director call. Separate chats can run independently. Failed, empty, or timed-out Director responses leave the original generation prompt unchanged.

## Permissions

| Permission | Used for |
|---|---|
| `interceptor` | Inspect the generation context and inject the Director system block. |
| `generation` | List saved connections and make Director calls. |
| `decisions` | Inspect saved Decision connections/models and evaluate Jev questions through the host. Only needed when Jev is enabled. |
| `chats` | Resolve the chat’s character and optionally read long-term chat memories when opted in. |
| `characters` | Read character context and identity. |
| `personas` | Read persona context and identity. |
| `world_books` | Read activated World Info metadata and entry content. |

The drawer warns when a required permission is missing. Character, persona, and World Info access supports the corresponding context options. The drawer does not require `ui_panels`, and LumiWorld no longer requests `chat_mutation`.

## Privacy and storage

LumiWorld resolves everything against the user the host attributes to each generation, so a globally installed copy cannot read another user’s settings. It uses Lumiverse’s Director and Decision connection profiles. The host handles credentials and endpoints; LumiWorld does not receive, read, or store them.

- **Sent to the Director provider:** the selected history and context, prompt templates, and your Director notes.
- **Sent to the Jev provider, when Jev is enabled:** the projected scene state (recent turns plus enabled context summaries), and in the verify phase the draft Director note. Nothing is sent when Jev is switched off, and the projection is capped by **State cap (chars)**.
- **Added to the main model’s prompt:** the resulting Director note. The private notes field is not copied directly into the injected block, but it can influence the result.
- **Stored by the extension:** user settings, named prompt presets, private notes, derived per-chat scene state, and retained run records.
- **Run records:** timestamps, statuses, connection/model details, timing, errors, World Info diagnostic counts, a directive preview of up to 360 characters, and per-turn Jev gate decisions (question ids, typed answers, probabilities, confidence, thresholds, and fallbacks). The preview may contain story details; gate records contain only the typed decisions.
- **Latest turn trace:** the latest recorded turn may also retain settings, selected chat/context inputs, Director prompts and responses, full directives, projected Jev state and Decision responses, repair text, derived state, and the visible reply. Recording a later turn removes this full text from older records; test runs do not clear the latest turn trace.
- **Credentials:** managed by Lumiverse’s connection settings, outside LumiWorld’s settings and run records.

A short directive can fit entirely inside its retained preview. Full turn traces can include story details and selected World Info content. Retained data is ordinary extension storage; “private” does not mean encrypted.

## Upgrading

### Upgrading to 0.6

- **Zero new permissions required:** v0.6 uses LumiWorld's existing permission set.
- **Cache-friendly default placement:** injection placement now defaults to **Before last user message** to keep prefix KV caches warm and improve adherence. Switch to **Top of prompt (Legacy)** under **Prompt placement & cadence** if you prefer the v0.5 behavior.
- **World State v2:** existing `chats/<chatId>/world.json` files migrate lazily to the checkpointed v2 schema on read. Existing global notes in `additionalNotes` remain under **Global Director notes**, while per-chat and one-shot notes are stored separately in `chats/<chatId>/notes.json`.
- **Newly wired Jev gates:** `time_clock`, `npc_entry_exit`, `scene_state_diff` (now a true additive delta), `user_intent_arbitration`, `contradiction_localization`, `claim_extraction`, `context_compaction`, and computed-gate enable toggles now take effect in code.

### Moving to Decision connections

- Grant the new `decisions` permission and save a Decision connection in Lumiverse. The host must advertise `decisions-v1`.
- Select that connection in the Jev view, or use your default Decision connection. Existing gate policies, confidence floors, context switches, and enabled state are preserved.
- Old provider, endpoint, and retry settings are removed. The old provider model override is cleared so the new connection’s saved model is used. Re-enter any intended override using its exact Decision model ID.
- Old extension-managed API keys are not imported or used. Configure credentials in Lumiverse’s connection settings.

### Upgrading to 0.5

Version `0.5.0-experimental` adds Jev on top of the 0.4 Director:

- The first experimental version used `cors_proxy` and extension-managed Jev keys; current versions use the host’s `decisions` permission and saved Decision connections instead.
- Jev ships **off**. With it off, behavior is identical to `0.4.0`.
- A new per-chat `chats/<chatId>/world.json` file holds the derived scene state. State persistence is enabled by default in settings, though the current drawer has no World state switch.
- Existing custom prompt text is preserved as a named preset. The built-in prompt pair remains selectable. Jev's separate context switches initially inherit the previous Director switch values.
- Existing settings and run records are preserved. Historical World Agent records are still kept as-is.

### Upgrading to 0.4

Version `0.4.0` keeps the Director and removes the former World Agent feature:

- The floating widget, World view, and duplicate settings modal are gone.
- World Agent scheduling, commands, simulation, and prompt injection no longer run.
- The public `agent_world.state.current` LumiState endpoint is no longer published.
- Existing World Agent files, settings, and historical run records remain stored for possible recovery with an older release. There is no deletion or migration of that data.
- Existing Director settings and custom prompt behavior are retained.

The technical extension identifier remains `agent_world` so existing installations retain their storage identity.

## Troubleshooting

| Symptom | What to check |
|---|---|
| **Test Director is disabled** | Select an available connection, ensure it has a default or overridden model, and grant `generation`. The hint below the button explains what is missing. |
| **Setup needed** | Check the connection/model, `interceptor` and `generation` permissions, and that at least one reply type is selected. |
| **No Director block in Prompt Breakdown** | Confirm the Director is enabled, settings have saved, and the current reply type is selected. Run Test Director to check the connection. A confident Jev skip or a failed, empty, timed-out, or duplicate Director call also leaves no block. |
| **Saved connection unavailable** | The saved profile may have been removed or become inaccessible. Select an available connection and test it again. |
| **The Director returns no final note** | Test the chosen model and review custom templates. Reasoning-only output is ignored; the Director must return final text or a `director_note` response. |
| **Replies take too long** | Reduce history or the Director output budget, choose a faster model, or shorten the timeout. |
| **Context is missing** | Check the context switches and permissions. World Info must be activated for the chat. The history limit and prompt cap can reduce the included context. |
| **Save failed** | Keep the drawer open and choose **Retry save**. Your unsaved draft remains available there. |
| **Old scene guidance appears in another chat** | Director notes are shared across your chats. Clear or replace scene-specific notes when switching stories. |
| **Test Jev is disabled** | Use a host with `decisions-v1`, grant `decisions`, and select an available Decision connection with a key and model in Lumiverse’s connection settings. |
| **Jev never seems to run** | Check the Jev header switch, the host’s Decision support, the `decisions` grant, and the selected Decision connection. Expand **Last recorded Jev turn** to see whether Jev answered, skipped, or degraded. |
| **Every turn shows Jev fallbacks** | Check the specific rows in **Last recorded Jev turn**. Low confidence or missing answers can produce individual fallbacks even when the provider worked. A rejected key, rate limit, timeout, or budget failure degrades the whole phase. |
| **The Director stopped running for quiet turns** | That is smart triggering. Turn off **Smart Director triggering** under **Decisions**, or switch Jev off entirely. |
| **Decisions look uncertain** | A yes/no probability near `0.5` means Jev has no clear read. A higher floor ignores more answers; a lower floor accepts more at the cost of reliability. You can also turn off a gate that is not useful for your story or change the context Jev sees. |

## Development

```bash
bun install
bun run typecheck
bun test
bun run build
```

### Project layout

```text
src/
  backend.ts        Director calls, interception, Jev orchestration, and storage
  frontend.ts       The drawer: Director and Jev views, decisions editor, diagnostics
  shared.ts         Defaults, settings normalization, gate types, and response parsing
  jev.ts            Host Decision API adapter, batching, and response normalization
  gates.ts          The gate catalog, phase planning, and decision resolution
  world-state.ts    Derived per-chat scene state and its projection
  types.ts          Frontend/backend message contracts
  backend.test.ts   Backend, interceptor, and Jev turn-flow tests
  frontend.test.ts  Settings normalization and autosave queue tests
  frontend.jev.test.ts  Drawer rendering tests for both views
  gates.test.ts     Decision catalog, planning, and resolution tests
  jev.test.ts       Jev request, response, and transport tests
  shared.test.ts    Context, generation selection, and prompt behavior tests
  world-state.test.ts   Scene state persistence and projection tests

dist/
  backend.js        Backend bundle loaded by Lumiverse
  frontend.js       Frontend bundle loaded by Lumiverse

spindle.json        Extension manifest and permissions
```

Commit rebuilt `dist/` files with source changes: Lumiverse loads these bundles directly. Use the main Lumiverse repository’s `developer-docs/` as the API and shared-component reference.

## License

LumiWorld is distributed under the [Lumiverse Community License, Version 2.0](./LICENSE.md).
