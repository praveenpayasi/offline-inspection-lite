import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiveMessage } from '../a11y';
import type { Job, SavedResult } from '../types';
import { statusColor } from './theme';

interface Props {
  jobs: Job[];
  results: Record<string, SavedResult>;
  onOpen: (jobId: string) => void;
  /** Must reject when the data could not be cleared, so the error stays visible. */
  onReset: () => Promise<void>;
}

const RESET_ERROR = 'Could not reset demo data. Tap Reset to retry.';

export function JobListScreen({ jobs, results, onOpen, onReset }: Props) {
  const insets = useSafeAreaInsets();
  const [confirming, setConfirming] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  // Synchronous guard: state updates are batched, so two taps in the same frame
  // would both still observe `resetting === false`.
  const inFlight = useRef(false);

  const confirmReset = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setResetting(true);
    setResetError(null);
    try {
      await onReset();
      setConfirming(false);
    } catch {
      // Nothing is cleared from the UI here: the list keeps showing whatever the
      // last successful load produced, and the user can start the flow again.
      setConfirming(false);
      setResetError(RESET_ERROR);
    } finally {
      inFlight.current = false;
      setResetting(false);
    }
  };

  const cancelReset = () => {
    if (inFlight.current) return;
    setConfirming(false);
  };

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}>
      <Text accessibilityRole="header" style={styles.h2}>
        Jobs
      </Text>
      {jobs.map((job) => {
        const status = results[job.id]?.status ?? 'Not started';
        return (
          <Pressable
            key={job.id}
            accessibilityRole="button"
            accessibilityLabel={`${job.title}, ${job.location}, status ${status}`}
            onPress={() => onOpen(job.id)}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>{job.title}</Text>
            <Text style={styles.sub}>{job.location}</Text>
            <Text style={[styles.badge, { color: statusColor(status) }]}>{status}</Text>
          </Pressable>
        );
      })}
      <LiveMessage text={resetError} />
      {/* In-app confirmation rather than Alert.alert, which degrades to a blocking
          window.confirm (or a no-op) on react-native-web and is not testable. */}
      {confirming ? (
        <View style={styles.confirm}>
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.confirmText}>
            Delete all saved inspection results on this device? This cannot be undone.
          </Text>
          <View style={styles.confirmRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel reset"
              accessibilityState={{ disabled: resetting }}
              onPress={cancelReset}
              style={styles.cancel}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Confirm reset demo data"
              accessibilityState={{ disabled: resetting, busy: resetting }}
              onPress={() => void confirmReset()}
              style={[styles.danger, resetting && styles.busy]}
            >
              <Text style={styles.dangerText}>{resetting ? 'Resetting…' : 'Confirm reset'}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset demo data"
          onPress={() => {
            setResetError(null);
            setConfirming(true);
          }}
          style={styles.reset}
        >
          <Text style={styles.resetText}>Reset demo data</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  h2: { fontSize: 22, fontWeight: '700', color: '#12355b' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 16, minHeight: 48, elevation: 1 },
  cardTitle: { fontSize: 18, fontWeight: '600', color: '#111' },
  sub: { fontSize: 14, color: '#555', marginTop: 2 },
  badge: { fontSize: 15, fontWeight: '700', marginTop: 8 },
  reset: { padding: 14, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  resetText: { color: '#555', textDecorationLine: 'underline' },
  confirm: { backgroundColor: '#fff', borderRadius: 10, padding: 14, gap: 12, borderWidth: 1, borderColor: '#b00020' },
  confirmText: { fontSize: 16, color: '#111' },
  confirmRow: { flexDirection: 'row', gap: 10 },
  cancel: { flex: 1, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: '#999', alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 16, fontWeight: '600', color: '#222' },
  danger: { flex: 1, minHeight: 48, borderRadius: 8, backgroundColor: '#b00020', alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  busy: { opacity: 0.6 },
});

