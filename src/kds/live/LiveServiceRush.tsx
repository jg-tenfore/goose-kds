import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Chip, IconButton, LinearProgress, Slider, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ThemeProvider, useTheme } from '@mui/material/styles';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import { KdsTopBar } from '../components/KdsTopBar';
import { KdsTicketCard } from '../components/KdsTicketCard';
import { KdsChangeTicketCard } from '../ingestion/KdsChangeTicketCard';
import { KdsCancelledTicketCard } from '../ingestion/KdsCancelledTicketCard';
import { createKdsTheme, type KdsThemeMode } from '../theme';
import { computeBoard, formatClock, wallClock, SIM_DURATION, SIM_EVENTS, type EventTone, type LiveEntry } from './simulation';

export interface LiveServiceRushProps {
  mode?: KdsThemeMode;
  /** Card width in px. */
  cardWidth?: number;
  /** Start playing immediately. */
  autoPlay?: boolean;
}

const TICK_MS = 200;

/** One board card — chooses the design-system component for the ticket's kind. */
function LiveCard({ entry, width }: { entry: LiveEntry; width: number }) {
  if (entry.kind === 'cancelled' && entry.cancelledTicket) {
    return <KdsCancelledTicketCard ticket={entry.cancelledTicket} width={width} />;
  }
  if (entry.kind === 'change' && entry.changeTicket) {
    return <KdsChangeTicketCard ticket={entry.changeTicket} width={width} />;
  }
  if (entry.ticket) {
    return <KdsTicketCard ticket={entry.ticket} width={width} />;
  }
  return null;
}

/** Annunciator strip that narrates the most recent event. */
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
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        px: 2,
        py: 1,
        bgcolor: palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
        borderBottom: `1px solid ${palette.divider}`,
        borderLeft: `4px solid ${color}`,
      }}
    >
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

/** Small state legend so the colour language reads at a glance. */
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
 * A scripted lunch push compressed into 60 seconds. Tickets fire, age, get
 * prioritized, changed, cancelled and recalled in real time — every card is a
 * design-system component. Transport controls (play / pause / restart / scrub /
 * speed) are MUI + KDS-theme primitives.
 */
export function LiveServiceRush({ mode = 'dark', cardWidth = 258, autoPlay = true }: LiveServiceRushProps) {
  const theme = useMemo(() => createKdsTheme(mode), [mode]);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [runId, setRunId] = useState(0);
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
    setRunId((r) => r + 1);
    setPlaying(true);
  };

  const togglePlay = () => {
    if (elapsed >= SIM_DURATION) return restart();
    setPlaying((p) => !p);
  };

  const entries = useMemo(() => computeBoard(elapsed), [elapsed]);
  const openCount = entries.filter((e) => e.kind !== 'cancelled').length;
  const progress = (elapsed / SIM_DURATION) * 100;

  const chromeBtn = {
    color: theme.palette.text.primary,
    bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.06)',
    borderRadius: 1.5,
    '&:hover': { bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.1)' },
  };

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: theme.palette.board.canvas, color: theme.palette.text.primary }}>
        <KdsTopBar time={wallClock(elapsed)} stationName='TenFore Grill — The Turn' orderSources={7} online />

        {/* Transport / control bar */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: 2,
            py: 1,
            bgcolor: mode === 'dark' ? '#000' : '#fff',
            borderBottom: `1px solid ${theme.palette.divider}`,
          }}
        >
          <IconButton sx={chromeBtn} onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
          </IconButton>
          <IconButton sx={chromeBtn} onClick={restart} aria-label='Restart'>
            <ReplayRoundedIcon />
          </IconButton>

          <Chip
            label={`${openCount} Open`}
            sx={{ height: 28, fontWeight: 800, bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)', color: theme.palette.text.primary }}
          />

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
              aria-label='Timeline scrubber'
              sx={{ color: theme.palette.status.priority }}
            />
            <Typography variant='body2' sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, whiteSpace: 'nowrap', minWidth: 78 }}>
              {formatClock(elapsed)} / {formatClock(SIM_DURATION)}
            </Typography>
          </Box>

          <ToggleButtonGroup
            exclusive
            size='small'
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

        <LinearProgress variant='determinate' value={progress} sx={{ height: 3, '& .MuiLinearProgress-bar': { bgcolor: theme.palette.status.priority }, bgcolor: 'transparent' }} />

        <Annunciator t={elapsed} />

        {/* Board */}
        <Box
          key={runId}
          sx={{
            flex: 1,
            minHeight: 0,
            p: 1.5,
            display: 'flex',
            flexDirection: 'column',
            flexWrap: 'wrap',
            alignContent: 'flex-start',
            gap: 1.5,
            overflow: 'auto',
          }}
        >
          {entries.map((entry) => (
            <LiveCard key={entry.id} entry={entry} width={cardWidth} />
          ))}
        </Box>

        {/* Footer legend */}
        <Box sx={{ px: 2, py: 1, bgcolor: mode === 'dark' ? '#000' : '#fff', borderTop: `1px solid ${theme.palette.divider}` }}>
          <Legend />
        </Box>
      </Box>
    </ThemeProvider>
  );
}
