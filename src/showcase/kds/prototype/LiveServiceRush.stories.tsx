import type { Meta, StoryObj } from '@storybook/react-vite';
import { LiveServiceRush } from '../../../kds/live/LiveServiceRush';

/**
 * **Live Service Rush** — a working prototype of the KDS during a shotgun-start
 * lunch push at *TenFore Grill — "The Turn"*, compressed into 60 seconds.
 *
 * Press play and watch a real kitchen's edge cases arrive in time order, each
 * rendered entirely from the design system:
 *
 * - **Rush burst** — three tickets fire within ~2s at 0:04
 * - **Live aging** — Table 6 crosses active → warning → late as its timer climbs
 * - **Priority bump** — the Miller group jumps the queue at 0:18 (tee time)
 * - **Large coursed order** — Table 9 (6-top) overflows with a fire timer
 * - **Allergy** — Table 1's GLUTEN callout, never truncated
 * - **Order changed** — Kiosk K12 gets a shake added / wrap removed at 0:28
 * - **Cancellation** — Cart · Hole 4 is killed at 0:38 and must be acknowledged
 * - **Recall** — Table 3's Reuben comes back for a remake at 0:48
 *
 * Scrub the timeline, change speed, or restart to replay the whole rush.
 */
const meta = {
  title: 'Prototype/Live Service Rush',
  component: LiveServiceRush,
  parameters: {
    layout: 'fullscreen',
    docs: { story: { height: '760px' } },
  },
  args: {
    mode: 'dark',
    autoPlay: true,
    cardWidth: 258,
  },
  argTypes: {
    mode: { control: 'inline-radio', options: ['dark', 'light'] },
    autoPlay: { control: 'boolean' },
    cardWidth: { control: { type: 'range', min: 220, max: 320, step: 2 } },
  },
} satisfies Meta<typeof LiveServiceRush>;
export default meta;

type Story = StoryObj<typeof meta>;

/** The full 60-second rush. Auto-plays on load. */
export const Rush: Story = { name: 'Live Service Rush' };

/** Same simulation in the light theme. */
export const LightMode: Story = { name: 'Light Mode', args: { mode: 'light' } };
