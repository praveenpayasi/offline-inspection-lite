import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { JOBS } from './data/jobs';
import { createResultRepository, type ResultRepository } from './storage';
import type { Job, SavedResult } from './types';
import { JobListScreen } from './screens/JobListScreen';
import { EditorScreen } from './screens/EditorScreen';
import { ResultScreen } from './screens/ResultScreen';

type ViewState = { name: 'list' } | { name: 'editor'; jobId: string } | { name: 'result'; jobId: string };

let defaultRepo: ResultRepository | null = null;
const getDefaultRepo = () => (defaultRepo ??= createResultRepository());

export default function App(props: { repository?: ResultRepository; jobs?: Job[] }) {
  return (
    <SafeAreaProvider>
      <AppContent {...props} />
    </SafeAreaProvider>
  );
}

function AppContent({ repository, jobs = JOBS }: { repository?: ResultRepository; jobs?: Job[] }) {
  const repo = repository ?? getDefaultRepo();
  const [results, setResults] = useState<Record<string, SavedResult>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [view, setView] = useState<ViewState>({ name: 'list' });
  const [justSaved, setJustSaved] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      setResults(await repo.loadAll(jobs.map((j) => j.id)));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [repo, jobs]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const job = view.name === 'list' ? null : (jobs.find((j) => j.id === view.jobId) ?? null);
  const current: SavedResult | undefined = job ? results[job.id] : undefined;

  // Build the next state as a typed ViewState. An inline
  // `{ name: cond ? 'result' : 'editor', jobId }` widens `name` to a union, which
  // matches no single member of the discriminated union, so TS rejects it (TS2353).
  const openJob = useCallback(
    (jobId: string) => {
      const next: ViewState = results[jobId] ? { name: 'result', jobId } : { name: 'editor', jobId };
      setView(next);
    },
    [results],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <StatusBar barStyle={Platform.OS === 'android' ? 'light-content' : 'dark-content'} />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Offline Inspection Lite
        </Text>
      </View>
      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading jobs" style={styles.spinner} />
      ) : loadError ? (
        <View style={styles.pad}>
          <Text style={styles.error} accessibilityRole="alert">
            Could not read saved results.
          </Text>
          <Text accessibilityRole="button" style={styles.link} onPress={() => void refresh()}>
            Retry
          </Text>
        </View>
      ) : view.name === 'list' || !job ? (
        <JobListScreen
          jobs={jobs}
          results={results}
          onOpen={(id) => {
            setJustSaved(false);
            openJob(id);
          }}
          // Rejections are surfaced by JobListScreen as a retryable error; the list
          // is only refreshed once the removal actually succeeded.
          onReset={async () => {
            await repo.resetDemoData();
            await refresh();
          }}
        />
      ) : view.name === 'editor' || !current ? (
        // `!current` also covers a 'result' view whose record was rejected as
        // invalid: the job reads as not started and opens in the editor.
        <EditorScreen
          job={job}
          repo={repo}
          initial={current}
          onBack={() => setView({ name: 'list' })}
          onSaved={(r) => {
            setJustSaved(true);
            setResults((prev) => ({ ...prev, [r.jobId]: r }));
            setView({ name: 'result', jobId: r.jobId });
          }}
        />
      ) : (
        <ResultScreen
          job={job}
          result={current}
          justSaved={justSaved}
          onBack={() => {
            setJustSaved(false);
            setView({ name: 'list' });
          }}
          onEdit={() => {
            setJustSaved(false);
            setView({ name: 'editor', jobId: job.id });
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { padding: 16, backgroundColor: '#12355b' },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  spinner: { marginTop: 32 },
  pad: { padding: 16 },
  error: { color: '#b00020', fontSize: 16 },
  link: { color: '#12355b', fontSize: 16, fontWeight: '700', paddingVertical: 12 },
});
