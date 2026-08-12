import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, IconButton, LinearProgress, Slider, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ThemeProvider, useTheme } from '@mui/material/styles';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import TouchAppRoundedIcon from '@mui/icons-material/TouchAppRounded';
import { KdsTopBar } from '../components/KdsTopBar';
import { KdsTicketCard } from '../components/KdsTicketCard';
import { KdsChangeTicketCard } from '../ingestion/KdsChangeTicketCard';
import { KdsCancelledTicketCard } from '../ingestion/KdsCancelledTicketCard';
import { createKdsTheme, type KdsThemeMode } from '../theme';
import {
  computeBoard,
  formatClock,
  ticketItemIds,
  wallClock,
  SIM_DURATION,
  SIM_EVENTS,
  type EventTone,
  type LiveEntry,
  type Overrides,
} from './simulation';

export interface LiveServiceRushProps {
  mode?: KdsThemeMode;
  /** Card width in px. */
  cardWidth?: number;
  /** Start playing immediately. */
  autoPlay?: boolean;
}

type BoardView = 'open' | 'completed';

const TICK_MS = 200;

/** The contextual action bar shown inside a selected card. */
function ActionBar({
  view,
  prioritized,
  onBump,
  onPrioritize,
  onRecall,
}: {
  view: BoardView;
  prioritized: boolean;
  onBump: () => void;
  onPrioritize: () => void;
  onRecall: () => void;
}) {
  const { palette } = useTheme();
  const base = { flex: 1, fontWeight: 800, minHeight: 40, borderRadius: 1.5, textTransform: 'none' as const };

  if (view === 'completed') {
    return (
      <Button fullWidth variant="contained" startIcon={<ReplayRoundedIcon />} onClick={onRecall} sx={{ ...base, bgcolor: palette.status.recalled, '&:hover': { bgcolor: '#7d3fc0' } }}>
        Recall to line
      </Button>
    );
  }

  return (
    <Stack direction="row" spacing={1}>
      <Button
        variant={prioritized ? 'contained' : 'outlined'}
        startIcon={<ArrowUpwardRoundedIcon />}
        onClick={onPrioritize}
        sx={{
          ...base,
          ...(prioritized
            ? { bgcolor: palette.status.priority, color: '#fff', '&:hover': { bgcolor: '#2668c9' } }
            : { color: palette.status.priority, borderColor: palette.status.priority }),
        }}
      >
        {prioritized ? 'Prioritized' : 'Prioritize'}
      </Button>
      <Button variant="contained" startIcon={<CheckRoundedIcon />} onClick={onBump} sx={{ ...base, bgcolor: palette.status.normal, '&:hover': { bgcolor: '#256829' } }}>
        Bump
      </Button>
    </Stack>
  );
}

/** One board card — routes to the design-system component for the ticket's kind. */
function LiveCard({
  entry,
  width,
  selected,
  onSelect,
  onItemToggle,
  actions,
}: {
  entry: LiveEntry;
  width: number;
  selected: boolean;
  onSelect: () => void;
  onItemToggle?: (itemId: string) => void;
  actions?: React.ReactNode;
}) {
  if (entry.kind === 'cancelled' && entry.cancelledTicket) {
    // Cancelled cards own their acknowledge flow — left non-selectable on purpose.
    return <KdsCancelledTicketCard ticket={entry.cancelledTicket} width={width} />;
  }
  if (entry.kind === 'change' && entry.changeTicket) {
    return <KdsChangeTicketCard ticket={entry.changeTicket} width={width} selected={selected} onSelect={onSelect} actions={actions} />;
  }
  if (entry.ticket) {
    return <KdsTicketCard ticket={entry.ticket} width={width} selected={selected} onSelect={onSelect} onItemToggle={onItemToggle} actions={actions} />;
  }
  return null;
}

function Annunciator({ t }: { t: number }) {
  const { palette } = useTheme();
  const toneColor: Record<EventTone, string> = {
    neutral: palette.text.secondary,
    rush: palette.status.priority,
    allergy: palette.status.late,
    warning: palette.status.warning,
    late: palette.status.late,
    priority: palette.status.priority,
    change: '#3f6fd1',
    cancel: '#c0392b',
    recall: palette.status.recalled,
    success: palette.status.normal,
  };

  const current = useMemo(() => {
    const passed = SIM_EVENTS.filter((e) => e.at <= t);
    return passed.length ? passed[passed.length - 1] : SIM_EVENTS[0];
  }, [t]);

  const color = toneColor[current.tone];

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1, bgcolor: palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)', borderBottom: `1px solid ${palette.divider}`, borderLeft: `4px solid ${color}` }}>
      <CampaignRoundedIcon sx={{ fontSize: 20, color }} />
      <Typography variant="caption" sx={{ fontWeight: 800, color, letterSpacing: 0.4, minWidth: 42 }}>
        {formatClock(current.at)}
      </Typography>
      <Typography variant="body2" sx={{ color: palette.text.primary, fontWeight: 600 }} noWrap>
        {current.text}
      </Typography>
    </Box>
  );
}

function Legend() {
  const { palette } = useTheme();
  const items: [string, string][] = [
    ['Active', palette.status.normal],
    ['Late', palette.status.late],
    ['Priority', palette.status.priority],
    ['Changed', '#3f6fd1'],
    ['Cancelled', '#c0392b'],
    ['Recalled', palette.status.recalled],
  ];
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mr: 1 }}>
        <TouchAppRoundedIcon sx={{ fontSize: 16, color: palette.text.secondary }} />
        <Typography variant="caption" sx={{ color: palette.text.secondary, fontWeight: 700 }}>
          Tap a ticket to manage it
        </Typography>
      </Box>
      {items.map(([label, color]) => (
        <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color }} />
          <Typography variant="caption" sx={{ color: palette.text.secondary }}>
            {label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Live service-rush prototype (TenFore Grill — "The Turn").
 *
 * A scripted 60-second rush you can *work*: tap a ticket to select it, mark
 * items done as you cook, and bump / prioritize / recall to manage the line.
 * New tickets keep firing and aging on the timeline (the "live shift"); your
 * actions layer on top as `overrides`. Every card is a design-system component.
 */
export function LiveServiceRush({ mode = 'dark', cardWidth = 258, autoPlay = true }: LiveServiceRushProps) {
  const theme = useMemo(() => createKdsTheme(mode), [mode]);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [runId, setRunId] = useState(0);
  const [overrides, setOverrides] = useState<Overrides>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<BoardView>('open');
  const rafElapsed = useRef(elapsed);
  rafElapsed.current = elapsed;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const next = Math.min(SIM_DURATION, rafElapsed.current + (TICK_MS / 1000) * speed);
      rafElapsed.current = next;
      setElapsed(next);
      if (next >= SIM_DURATION) setPlaying(false);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [playing, speed]);

  const restart = () => {
    setElapsed(0);
    rafElapsed.current = 0;
    setOverrides({});
    setSelectedId(null);
    setView('open');
    setRunId((r) => r + 1);
    setPlaying(true);
  };

  const togglePlay = () => {
    if (elapsed >= SIM_DURATION) return restart();
    setPlaying((p) => !p);
  };

  const board = useMemo(() => computeBoard(elapsed, overrides), [elapsed, overrides]);
  const entries = view === 'open' ? board.open : board.completed;
  const progress = (elapsed / SIM_DURATION) * 100;

  /* ---- interaction handlers ---- */
  const select = (id: string) => setSelectedId((cur) => (cur === id ? null : id));

  const bump = (id: string) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], bumped: true, bumpedAt: rafElapsed.current, recalled: false } }));
    setSelectedId(null);
  };

  const prioritize = (id: string) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], priority: !o[id]?.priority } }));
  };

  const recall = (id: string) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], recalled: true, recalledAt: rafElapsed.current, bumped: false } }));
    setSelectedId(null);
    setView('open');
  };

  const toggleItem = (id: string, itemId: string) => {
    const cur = overrides[id] ?? {};
    const done = { ...(cur.done ?? {}) };
    done[itemId] = !done[itemId];
    const ids = ticketItemIds(id);
    const allDone = ids.length > 0 && ids.every((i) => done[i]);
    setOverrides((o) => ({ ...o, [id]: { ...(o[id] ?? {}), done, ...(allDone ? { bumped: true, bumpedAt: rafElapsed.current } : {}) } }));
    if (allDone) setSelectedId(null);
  };

  const chromeBtn = {
    color: theme.palette.text.primary,
    bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.06)',
    borderRadius: 1.5,
    '&:hover': { bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.1)' },
  };

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: theme.palette.board.canvas, color: theme.palette.text.primary }}>
        <KdsTopBar time={wallClock(elapsed)} stationName="TenFore Grill — The Turn" orderSources={7} online />

        {/* Transport / control bar */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1, bgcolor: mode === 'dark' ? '#000' : '#fff', borderBottom: `1px solid ${theme.palette.divider}` }}>
          <IconButton sx={chromeBtn} onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
          </IconButton>
          <IconButton sx={chromeBtn} onClick={restart} aria-label="Restart">
            <ReplayRoundedIcon />
          </IconButton>

          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            onChange={(_, v) => v && setView(v)}
            sx={{
              bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
              borderRadius: 2,
              p: 0.5,
              '& .MuiToggleButton-root': { border: 'none', borderRadius: '8px !important', color: theme.palette.text.secondary, px: 2, py: 0.25, fontWeight: 800 },
              '& .Mui-selected': { bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.16)' : '#fff', color: `${theme.palette.text.primary} !important` },
            }}
          >
            <ToggleButton value="open">{board.open.length} Open</ToggleButton>
            <ToggleButton value="completed">{board.completed.length} Done</ToggleButton>
          </ToggleButtonGroup>

          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Slider
              value={elapsed}
              min={0}
              max={SIM_DURATION}
              step={0.2}
              onChange={(_, v) => {
                setPlaying(false);
                const next = Array.isArray(v) ? v[0] : v;
                rafElapsed.current = next;
                setElapsed(next);
              }}
              aria-label="Timeline scrubber"
              sx={{ color: theme.palette.status.priority }}
            />
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, whiteSpace: 'nowrap', minWidth: 78 }}>
              {formatClock(elapsed)} / {formatClock(SIM_DURATION)}
            </Typography>
          </Box>

          <ToggleButtonGroup
            exclusive
            size="small"
            value={speed}
            onChange={(_, v) => v && setSpeed(v)}
            sx={{
              bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
              borderRadius: 2,
              p: 0.5,
              '& .MuiToggleButton-root': { border: 'none', borderRadius: '8px !important', color: theme.palette.text.secondary, px: 1.5, py: 0.25 },
              '& .Mui-selected': { bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.16)' : '#fff', color: `${theme.palette.text.primary} !important` },
            }}
          >
            <ToggleButton value={1}>1×</ToggleButton>
            <ToggleButton value={2}>2×</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <LinearProgress variant="determinate" value={progress} sx={{ height: 3, '& .MuiLinearProgress-bar': { bgcolor: theme.palette.status.priority }, bgcolor: 'transparent' }} />

        <Annunciator t={elapsed} />

        {/* Board */}
        <Box
          key={runId}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
          sx={{ flex: 1, minHeight: 0, p: 1.5, display: 'flex', flexDirection: 'column', flexWrap: 'wrap', alignContent: 'flex-start', gap: 1.5, overflow: 'auto' }}
        >
          {entries.length === 0 && (
            <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.palette.text.secondary }}>
              <Typography variant="h6">{view === 'open' ? 'Board clear — nice work' : 'Nothing bumped yet'}</Typography>
            </Box>
          )}
          {entries.map((entry) => {
            const isSelected = selectedId === entry.id;
            const canManage = entry.kind !== 'cancelled';
            const actions = isSelected && canManage ? (
              <ActionBar
                view={view}
                prioritized={Boolean(overrides[entry.id]?.priority)}
                onBump={() => bump(entry.id)}
                onPrioritize={() => prioritize(entry.id)}
                onRecall={() => recall(entry.id)}
              />
            ) : undefined;
            return (
              <LiveCard
                key={entry.id}
                entry={entry}
                width={cardWidth}
                selected={isSelected}
                onSelect={canManage ? () => select(entry.id) : () => {}}
                onItemToggle={view === 'open' && entry.kind === 'normal' ? (itemId) => toggleItem(entry.id, itemId) : undefined}
                actions={actions}
              />
            );
          })}
        </Box>

        {/* Footer legend */}
        <Box sx={{ px: 2, py: 1, bgcolor: mode === 'dark' ? '#000' : '#fff', borderTop: `1px solid ${theme.palette.divider}` }}>
          <Legend />
        </Box>
      </Box>
    </ThemeProvider>
  );
}
