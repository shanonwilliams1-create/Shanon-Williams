import { Component, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

type Reported = { error: unknown; where: string };

const describe = (e: unknown) =>
  e instanceof Error ? `${e.name}: ${e.message}\n\n${e.stack ?? ''}` : String(e);

let lastFatal: Reported | null = null;
const listeners = new Set<(r: Reported) => void>();

/**
 * Replaces React Native's default fatal handler (which kills a release app)
 * with one that records the error and shows it on screen.
 */
export function installGlobalErrorHandler() {
  const g = globalThis as { ErrorUtils?: { setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } };
  g.ErrorUtils?.setGlobalHandler((error, isFatal) => {
    console.error('[bvjax] uncaught', isFatal ? '(fatal)' : '', error);
    if (!isFatal) return;
    lastFatal = { error, where: 'runtime' };
    listeners.forEach((l) => l(lastFatal!));
  });
}

export function useFatalError(): Reported | null {
  const [err, setErr] = useState(lastFatal);
  useEffect(() => {
    listeners.add(setErr);
    return () => void listeners.delete(setErr);
  }, []);
  return err;
}

export function ErrorScreen({ error, where }: Reported) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Brantvale Jax hit an error</Text>
      <Text style={styles.sub}>
        Please screenshot this screen and send it to Brantvale. ({where})
      </Text>
      <Text selectable style={styles.mono}>
        {describe(error)}
      </Text>
    </ScrollView>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    if (this.state.error) return <ErrorScreen error={this.state.error} where="render" />;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, paddingTop: 64, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#b42318' },
  sub: { fontSize: 14, color: '#334155' },
  mono: { fontFamily: 'monospace', fontSize: 12, color: '#0f172a' },
});
