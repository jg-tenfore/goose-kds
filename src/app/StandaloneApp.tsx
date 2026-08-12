import { useEffect, useState, type ReactNode } from 'react';
import { Box, Card, CardActionArea, CssBaseline, Stack, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import type { SvgIconComponent } from '@mui/icons-material';
import { createKdsTheme } from '../kds/theme';
import { LiveServiceRush } from '../kds/live';
import { KdsAppShell } from '../kds/components/KdsAppShell';
import { seedTickets, completedTickets } from '../kds/fixtures';

/**
 * Standalone KDS application — the "living" prototype, outside Storybook.
 *
 * It renders the *same* `src/kds/**` components Storybook documents, so any edit
 * to a component or to the KDS theme shows up here and in Storybook at once —
 * one source of truth, two front doors.
 *
 * A tiny hash router keeps deep links working (`#/rush`, `#/board`,
 * `#/completed`) and lets the browser back button return home.
 */

type View = 'home' | 'rush' | 'board' | 'completed';

const ROUTES: View[] = ['rush', 'board', 'completed'];

function parseHash(): View {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as string[]).includes(h) ? (h as View) : 'home';
}

const homeTheme = createKdsTheme('dark');

interface LaunchTile {
  view: Exclude<View, 'home'>;
  title: string;
  blurb: string;
  icon: SvgIconComponent;
  accent?: boolean;
}

const TILES: LaunchTile[] = [
  { view: 'rush', title: 'Live Service Rush', blurb: '60-second live rush · 8 kitchen edge cases play out in time order', icon: PlayArrowRoundedIcon, accent: true },
  { view: 'board', title: 'Board · Open', blurb: 'The active line — tickets, states, allergies, courses & fire timers', icon: DashboardRoundedIcon },
  { view: 'completed', title: 'Board · Completed', blurb: 'Recently bumped tickets — the entry point to recall', icon: CheckCircleRoundedIcon },
];

function go(view: View) {
  window.location.hash = view === 'home' ? '/' : `/${view}`;
}

/** Floating control to jump back to the app home from a full-screen view. */
function HomeFab() {
  return (
    <Box
      component="button"
      onClick={() => go('home')}
      aria-label="Back to home"
      sx={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        zIndex: 1400,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.5,
        py: 1,
        border: 'none',
        borderRadius: 999,
        cursor: 'pointer',
        color: '#fff',
        bgcolor: 'rgba(20,20,20,0.82)',
        boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
        backdropFilter: 'blur(4px)',
        '&:hover': { bgcolor: 'rgba(40,40,40,0.92)' },
      }}
    >
      <HomeRoundedIcon sx={{ fontSize: 20 }} />
      <Typography variant="body2" sx={{ fontWeight: 800, color: '#fff' }}>
        Home
      </Typography>
    </Box>
  );
}

function Home() {
  const { palette } = homeTheme;
  return (
    <ThemeProvider theme={homeTheme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: palette.board.canvas,
          color: palette.text.primary,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          px: 3,
          py: 6,
        }}
      >
        <Stack spacing={1} sx={{ textAlign: 'center', mb: 5 }}>
          <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -0.5 }}>
            🪿 Goose KDS
          </Typography>
          <Typography variant="h6" sx={{ color: palette.text.secondary, fontWeight: 500 }}>
            Kitchen Display System — TenFore Grill · The Turn
          </Typography>
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gap: 2,
            width: '100%',
            maxWidth: 960,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
          }}
        >
          {TILES.map((tile) => {
            const Icon = tile.icon;
            const accent = tile.accent ? palette.status.priority : palette.board.cardBorder;
            return (
              <Card
                key={tile.view}
                sx={{
                  bgcolor: palette.board.card,
                  borderRadius: 2,
                  border: `1px solid ${palette.board.cardBorder}`,
                  borderTop: `4px solid ${accent}`,
                }}
              >
                <CardActionArea onClick={() => go(tile.view)} sx={{ p: 2.5, height: '100%', display: 'block' }}>
                  <Stack spacing={1.25} sx={{ height: '100%' }}>
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: 1.5,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: tile.accent ? palette.status.priority : 'rgba(0,0,0,0.06)',
                        color: tile.accent ? '#fff' : palette.board.cardText,
                      }}
                    >
                      <Icon />
                    </Box>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: palette.board.cardText }}>
                      {tile.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: palette.board.cardTextMuted }}>
                      {tile.blurb}
                    </Typography>
                  </Stack>
                </CardActionArea>
              </Card>
            );
          })}
        </Box>

        {/* Link back to the design system (Storybook at the site root). */}
        <Box
          component="a"
          href=".."
          sx={{
            mt: 5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            color: palette.text.secondary,
            textDecoration: 'none',
            '&:hover': { color: palette.text.primary },
          }}
        >
          <AutoAwesomeRoundedIcon sx={{ fontSize: 18 }} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Design System & Storybook
          </Typography>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

function ViewHost({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <HomeFab />
    </>
  );
}

export function StandaloneApp() {
  const [view, setView] = useState<View>(() => (typeof window === 'undefined' ? 'home' : parseHash()));

  useEffect(() => {
    const onHash = () => setView(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (view === 'rush') {
    return (
      <ViewHost>
        <LiveServiceRush />
      </ViewHost>
    );
  }
  if (view === 'board') {
    return (
      <ViewHost>
        <KdsAppShell openTickets={seedTickets} completedTickets={completedTickets} initialView="open" />
      </ViewHost>
    );
  }
  if (view === 'completed') {
    return (
      <ViewHost>
        <KdsAppShell openTickets={seedTickets} completedTickets={completedTickets} initialView="completed" />
      </ViewHost>
    );
  }
  return <Home />;
}
