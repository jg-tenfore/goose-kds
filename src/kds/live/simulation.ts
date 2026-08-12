/**
 * Live "service rush" simulation model (prototype).
 *
 * Setting: **TenFore Grill — "The Turn"** during a shotgun-start rush. A real
 * golf-diner lunch push is compressed into a single 60-second timeline so every
 * kitchen edge case the design system models can be *watched happening*, not
 * just seen as a static state.
 *
 * The board is a **pure function of elapsed time** (`computeBoard(t)`): tickets
 * fire, age, get prioritized, changed, cancelled, and recalled purely from `t`.
 * That keeps play / pause / restart / scrub trivial and deterministic — there is
 * no accumulating mutable state to get out of sync.
 *
 * Every card rendered is a design-system component:
 *  - `KdsTicketCard`          — active / warning / late / priority / recalled
 *  - `KdsChangeTicketCard`    — order changed after firing (added/removed/changed)
 *  - `KdsCancelledTicketCard` — hard-stop cancel with forced acknowledgement
 */
import type { Course, Ticket } from '../types';
import type { CancelledTicket, ChangeCourse, ChangeTicket } from '../ingestion/types';

/** Total simulated service window, in seconds. */
export const SIM_DURATION = 60;

/** Wall-clock the service "opened" at — advances with the sim. */
const OPEN_HOUR = 11;
const OPEN_MIN = 42;

/* -------------------------------------------------------------------------- */
/* Timeline definition                                                        */
/* -------------------------------------------------------------------------- */

type BaseTicket = Pick<Ticket, 'label' | 'server' | 'source' | 'fulfillment' | 'courses'>;

interface Entry {
  id: string;
  /** Sim-second the ticket lands on the board. */
  firedAt: number;
  /** Sim-second the ticket leaves the board (bumped / cleared). */
  goneAt?: number;
  base: BaseTicket;
  /** Age (seconds since firedAt) at which it flips to warning / late. */
  warnAt?: number;
  lateAt?: number;
  /** Absolute sim-second it gets prioritized (jumps the queue). */
  priorityAt?: number;
  /** Absolute sim-second it comes back as a recall. */
  recallAt?: number;
  /** Absolute sim-second an after-fire change lands (renders a change card). */
  change?: { at: number; courses: ChangeCourse[] };
  /** Absolute sim-second a cancel lands (renders the hard-stop cancel card). */
  cancel?: { at: number; prepStarted?: boolean; reason?: string };
}

/**
 * The scripted rush. Times are chosen so all eight edge cases surface inside the
 * 60-second window, spaced far enough apart to read one at a time on the board.
 */
const TIMELINE: Entry[] = [
  // Mobile order-ahead already up when the window opens; bumped away late in the
  // rush to show the board breathing again.
  {
    id: 'a47',
    firedAt: 0,
    goneAt: 52,
    base: {
      label: 'Mobile A47 · Ortiz',
      server: 'Turn Window',
      source: 'online',
      fulfillment: 'to-go',
      courses: [
        {
          name: '',
          items: [
            { id: 'a47-1', quantity: 2, name: 'Hot Dog', glyph: '🌭' },
            { id: 'a47-2', quantity: 1, name: 'Cheeseburger', glyph: '🍔', modifiers: [{ label: 'No Onion', kind: 'no' }, { label: 'Add Bacon', kind: 'add' }] },
            { id: 'a47-3', quantity: 1, name: 'Basket Fries' },
          ],
        },
      ],
    },
  },

  // EDGE: live aging — fires at open, visibly crosses active → warning → late.
  {
    id: 't6',
    firedAt: 0,
    warnAt: 15,
    lateAt: 30,
    base: {
      label: 'Table 6 · Riley',
      server: 'Grill',
      source: 'pos',
      fulfillment: 'for-here',
      courses: [
        {
          name: '',
          items: [
            { id: 't6-1', quantity: 1, name: 'Clubhouse Burger', modifiers: [{ label: 'Medium', kind: 'option' }, { label: 'Add Bacon', kind: 'add' }] },
            { id: 't6-2', quantity: 1, name: 'Patty Melt' },
            { id: 't6-3', quantity: 1, name: 'Onion Rings' },
          ],
        },
      ],
    },
  },

  // EDGE: order modified after firing — becomes a change card at 0:28.
  {
    id: 'k12',
    firedAt: 0,
    warnAt: 34,
    base: {
      label: 'Kiosk K12',
      server: 'Kiosk',
      source: 'kiosk',
      fulfillment: 'for-here',
      courses: [
        {
          name: '',
          items: [
            { id: 'k12-1', quantity: 1, name: 'Chicken Tenders', modifiers: [{ label: 'Kids', kind: 'option' }] },
            { id: 'k12-2', quantity: 1, name: 'Caesar Wrap', modifiers: [{ label: 'Add Chicken', kind: 'add' }] },
          ],
        },
      ],
    },
    change: {
      at: 28,
      courses: [
        {
          name: '',
          items: [
            { id: 'k12-1', quantity: 1, name: 'Chicken Tenders', modifiers: [{ label: 'Kids', kind: 'option' }] },
            { id: 'k12-2', quantity: 1, name: 'Caesar Wrap', change: 'removed', modifiers: [{ label: 'Add Chicken', kind: 'add' }] },
            { id: 'k12-3', quantity: 1, name: 'Chocolate Shake', glyph: '🥤', change: 'added' },
          ],
        },
      ],
    },
  },

  // EDGE: rush burst — these three fire within ~2s of each other at 0:04–0:06.
  // EDGE: priority bump — the shotgun group gets pushed up at 0:18 (tee time).
  {
    id: 'miller',
    firedAt: 4,
    priorityAt: 18,
    base: {
      label: 'Shotgun · Miller Grp',
      server: 'Turn Window',
      source: 'phone',
      fulfillment: 'to-go',
      courses: [
        {
          name: '',
          items: [
            { id: 'mg-1', quantity: 6, name: 'Egg & Cheese Biscuit' },
            { id: 'mg-2', quantity: 6, name: 'Coffee', glyph: '☕' },
            { id: 'mg-3', quantity: 3, name: 'Blueberry Muffin' },
          ],
        },
      ],
    },
  },

  // EDGE: cancellation — bev-cart order to a hole, gets killed at 0:38 after prep
  // started, so it needs an explicit acknowledgement.
  {
    id: 'cart4',
    firedAt: 5,
    warnAt: 12,
    lateAt: 24,
    base: {
      label: 'Cart · Hole 4',
      server: 'Bev Cart',
      source: 'phone',
      fulfillment: 'delivery',
      courses: [
        {
          name: '',
          items: [
            { id: 'c4-1', quantity: 4, name: 'Bratwurst' },
            { id: 'c4-2', quantity: 1, name: 'Soft Pretzel', glyph: '🥨' },
            { id: 'c4-3', quantity: 4, name: 'Coors Light' },
          ],
        },
      ],
    },
    cancel: { at: 38, prepStarted: true, reason: 'Guest left the hole' },
  },

  {
    id: 'walsh',
    firedAt: 6,
    base: {
      label: 'Turn · Walsh',
      server: 'Turn Window',
      source: 'online',
      fulfillment: 'to-go',
      courses: [
        {
          name: '',
          items: [
            { id: 'w-1', quantity: 1, name: 'Hot Dog', glyph: '🌭' },
            { id: 'w-2', quantity: 1, name: 'Soft Pretzel', glyph: '🥨' },
            { id: 'w-3', quantity: 1, name: 'Lemonade' },
          ],
        },
      ],
    },
  },

  // EDGE: large coursed order — 6-top, Starters + Mains + fire timer, overflows.
  {
    id: 't9',
    firedAt: 9,
    warnAt: 20,
    base: {
      label: 'Table 9 · Thompson (6)',
      server: 'Grill',
      source: 'pos',
      fulfillment: 'for-here',
      courses: [
        {
          name: 'Starters',
          fireLabel: 'Fire now',
          items: [
            { id: 't9-1', quantity: 1, name: 'Wings (12)', modifiers: [{ label: 'Buffalo', kind: 'option' }] },
            { id: 't9-2', quantity: 1, name: 'Loaded Nachos', modifiers: [{ label: 'Add Jalapeño', kind: 'add' }] },
          ],
        },
        {
          name: 'Mains',
          items: [
            { id: 't9-3', quantity: 3, name: 'Clubhouse Burger', modifiers: [{ label: 'Medium Well', kind: 'option' }] },
            { id: 't9-4', quantity: 1, name: 'Cobb Salad' },
            { id: 't9-5', quantity: 1, name: 'Fish & Chips' },
          ],
        },
      ],
    },
  },

  // EDGE: allergy — never truncated, elevated red callout.
  {
    id: 't1',
    firedAt: 11,
    warnAt: 32,
    base: {
      label: 'Table 1 · Sunrise',
      server: 'Grill',
      source: 'pos',
      fulfillment: 'for-here',
      courses: [
        {
          name: '',
          items: [
            { id: 't1-1', quantity: 2, name: 'Breakfast Platter', modifiers: [{ label: 'Eggs Over Easy', kind: 'option' }] },
            { id: 't1-2', quantity: 1, name: 'Avocado Toast', allergy: 'GLUTEN — sub GF bread' },
            { id: 't1-3', quantity: 2, name: 'Coffee', glyph: '☕' },
          ],
        },
      ],
    },
  },

  // EDGE: recall — a completed Reuben comes back for a remake at 0:48.
  {
    id: 't3',
    firedAt: 48,
    recallAt: 48,
    base: {
      label: 'Table 3 · Dana',
      server: 'Grill',
      source: 'pos',
      fulfillment: 'for-here',
      courses: [
        {
          name: '',
          items: [
            { id: 't3-1', quantity: 1, name: 'Reuben', modifiers: [{ label: 'Rye — not Wheat', kind: 'note' }], note: 'Remake — wrong bread' },
            { id: 't3-2', quantity: 1, name: 'Fries' },
          ],
        },
      ],
    },
  },
];

/* -------------------------------------------------------------------------- */
/* Annunciator feed — the latest event whose time has passed is shown          */
/* -------------------------------------------------------------------------- */

export type EventTone = 'neutral' | 'rush' | 'allergy' | 'warning' | 'late' | 'priority' | 'change' | 'cancel' | 'recall' | 'success';

export interface SimEvent {
  at: number;
  tone: EventTone;
  text: string;
}

/** Narration strip. Keeps a viewer oriented to which edge case just landed. */
export const SIM_EVENTS: SimEvent[] = [
  { at: 0, tone: 'neutral', text: 'Service open · The Turn — three tickets on the line' },
  { at: 4, tone: 'rush', text: 'Rush — shotgun group, bev cart and a walk-up all firing together' },
  { at: 9, tone: 'neutral', text: 'Table 9 fired — 6-top, coursed: Starters → Mains' },
  { at: 11, tone: 'allergy', text: 'ALLERGY · Table 1 — GLUTEN, sub gluten-free bread' },
  { at: 15, tone: 'warning', text: 'Table 6 running late — past the wait window' },
  { at: 18, tone: 'priority', text: 'Prioritized · Miller Grp — tee time at the turn, push it up' },
  { at: 24, tone: 'late', text: 'Cart · Hole 4 now late — 4 brats still down' },
  { at: 28, tone: 'change', text: 'Order changed · Kiosk K12 — + Chocolate Shake, − Caesar Wrap' },
  { at: 30, tone: 'late', text: 'Table 6 LATE — remake pressure building' },
  { at: 38, tone: 'cancel', text: 'Cancelled · Cart Hole 4 — guest left, prep started · acknowledge to clear' },
  { at: 48, tone: 'recall', text: 'Recalled · Table 3 — remake Reuben, wrong bread' },
  { at: 52, tone: 'success', text: 'Bumped · Mobile A47 — away to the window' },
  { at: 57, tone: 'neutral', text: 'Rush easing — board catching up' },
];

/* -------------------------------------------------------------------------- */
/* Board computation                                                          */
/* -------------------------------------------------------------------------- */

export type LiveCardKind = 'normal' | 'change' | 'cancelled';

export interface LiveEntry {
  id: string;
  kind: LiveCardKind;
  /** Display sort rank (lower = earlier / more urgent). */
  rank: number;
  /** Sim-second the ticket was bumped/completed (completed list ordering). */
  bumpedAt?: number;
  ticket?: Ticket;
  changeTicket?: ChangeTicket;
  cancelledTicket?: CancelledTicket;
}

/** A user's manual actions on a ticket, layered over the scripted timeline. */
export interface TicketOverride {
  bumped?: boolean;
  bumpedAt?: number;
  priority?: boolean;
  recalled?: boolean;
  recalledAt?: number;
  /** itemId -> marked done. */
  done?: Record<string, boolean>;
}

export type Overrides = Record<string, TicketOverride>;

export interface Board {
  open: LiveEntry[];
  completed: LiveEntry[];
}

/** Base line-item ids for a ticket (used to detect "all items done"). */
export function ticketItemIds(id: string): string[] {
  const e = TIMELINE.find((x) => x.id === id);
  return e ? e.base.courses.flatMap((c) => c.items.map((it) => it.id)) : [];
}

/** mm:ss for an age/elapsed value. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${m}:${ss}`;
}

/** Advancing wall clock label, e.g. "11:42:14". */
export function wallClock(t: number): string {
  const total = OPEN_HOUR * 3600 + OPEN_MIN * 60 + Math.floor(t);
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function agoLabel(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return s <= 1 ? 'just now' : `${s}s ago`;
}

const RANK: Record<string, number> = { cancelled: 0, priority: 1, recalled: 2, late: 3, warning: 4, active: 5, change: 3 };

/**
 * The board at simulated time `t`, with the user's manual `overrides` layered on
 * top of the scripted timeline (the "live shift" model). Returns the **open**
 * line (sorted cancels → prioritized → by wait) and the **completed** list
 * (most-recently bumped first). Bump/prioritize/recall/mark-done all flow
 * through `overrides`, so the board stays a deterministic projection.
 */
export function computeBoard(t: number, overrides: Overrides = {}): Board {
  const open: LiveEntry[] = [];
  const completed: LiveEntry[] = [];

  for (const e of TIMELINE) {
    if (t < e.firedAt) continue;

    const ov = overrides[e.id] ?? {};
    const age = t - e.firedAt;
    const elapsedLabel = formatClock(age);
    const common = {
      id: e.id,
      label: e.base.label,
      server: e.base.server,
      source: e.base.source,
      fulfillment: e.base.fulfillment,
      elapsedLabel,
    };

    // Completed — user bumped it, or the script auto-bumps it (goneAt) — unless
    // it has since been recalled back to the line.
    const scriptGone = e.goneAt != null && t >= e.goneAt;
    if (!ov.recalled && (ov.bumped || scriptGone)) {
      const bumpedAt = ov.bumpedAt ?? e.goneAt ?? t;
      if (t < bumpedAt) {
        // user hasn't bumped yet and script time not reached — fall through
      } else {
        const courses: Course[] = e.base.courses.map((c) => ({ ...c, items: c.items.map((it) => ({ ...it, state: 'complete' as const })) }));
        const ticket: Ticket = { ...common, elapsedLabel: `Bumped · ${agoLabel(t - bumpedAt)}`, state: 'completed', stateSince: agoLabel(t - bumpedAt), courses };
        completed.push({ id: e.id, kind: 'normal', rank: -bumpedAt, bumpedAt, ticket });
        continue;
      }
    }

    // Cancelled — hard stop, stays until acknowledged (card owns its own ack).
    if (e.cancel && t >= e.cancel.at && !ov.bumped && !ov.recalled) {
      const cancelledTicket: CancelledTicket = {
        ...common,
        state: 'cancelled',
        courses: e.base.courses,
        prepStarted: e.cancel.prepStarted,
        cancelReason: e.cancel.reason,
        cancelledSince: agoLabel(t - e.cancel.at),
      };
      open.push({ id: e.id, kind: 'cancelled', rank: RANK.cancelled, cancelledTicket });
      continue;
    }

    // Order changed after firing.
    if (e.change && t >= e.change.at && !ov.recalled) {
      const markDone = <T extends { id: string }>(items: T[]) => items.map((it) => (ov.done?.[it.id] ? { ...it, state: 'complete' as const } : it));
      const changeTicket: ChangeTicket = {
        ...common,
        state: 'active',
        courses: e.change.courses.map((c) => ({ ...c, items: markDone(c.items) })),
        changeSince: agoLabel(t - e.change.at),
      };
      open.push({ id: e.id, kind: 'change', rank: ov.priority ? RANK.priority : RANK.change, changeTicket });
      continue;
    }

    // Normal card — resolve the live state (user overrides win).
    let state: Ticket['state'] = 'active';
    let stateSince: string | undefined;
    if (ov.recalled) {
      state = 'recalled';
      stateSince = agoLabel(t - (ov.recalledAt ?? t));
    } else if (ov.priority) {
      state = 'priority';
      stateSince = 'you';
    } else if (e.recallAt != null && t >= e.recallAt) {
      state = 'recalled';
      stateSince = agoLabel(t - e.recallAt);
    } else if (e.priorityAt != null && t >= e.priorityAt) {
      state = 'priority';
      stateSince = agoLabel(t - e.priorityAt);
    } else if (e.lateAt != null && age >= e.lateAt) {
      state = 'late';
    } else if (e.warnAt != null && age >= e.warnAt) {
      state = 'warning';
    }

    // Live fire-timer + user "mark item done" strikes.
    const courses: Course[] = e.base.courses.map((c) => ({
      ...c,
      fireLabel: c.fireLabel ? (age >= 20 ? 'FIRE' : formatClock(age)) : undefined,
      items: c.items.map((it) => (ov.done?.[it.id] ? { ...it, state: 'complete' as const } : it)),
    }));

    const ticket: Ticket = { ...common, state, stateSince, courses, continued: e.base.courses.length > 1 };
    open.push({ id: e.id, kind: 'normal', rank: RANK[state] ?? RANK.active, ticket });
  }

  open.sort((a, b) => a.rank - b.rank);
  completed.sort((a, b) => (b.bumpedAt ?? 0) - (a.bumpedAt ?? 0));
  return { open, completed };
}
