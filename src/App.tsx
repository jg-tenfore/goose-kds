import { StandaloneApp } from './app/StandaloneApp';

/**
 * App entry — the standalone KDS prototype (Home → Live Service Rush / Board).
 * It shares the same `src/kds/**` components as Storybook, so design-system
 * edits flow to both. Run it with `npm run dev`.
 */
function App() {
  return <StandaloneApp />;
}

export default App;
