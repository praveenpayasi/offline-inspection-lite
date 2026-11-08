import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiveMessage } from '../a11y';
import type { Job, SavedResult } from '../types';
import { statusColor } from './theme';

interface Props {
  job: Job;
  result: SavedResult;
  onBack: () => void;
  onEdit: () => void;
  justSaved?: boolean;
}

// A stored record may predate a question or simply not cover it. Render the gap
// instead of reporting a missing answer as a Fail.
const answerLabel = (value: boolean | undefined) =>
  value === true ? 'Pass' : value === false ? 'Fail' : 'Not answered';

const formatSavedAt = (savedAt: string | undefined) => {
  const parsed = savedAt ? new Date(savedAt) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleString() : '—';
};

export function ResultScreen({ job, result, onBack, onEdit, justSaved = false }: Props) {
  const insets = useSafeAreaInsets();
  const answers: Partial<Record<string, boolean>> = result.answers ?? {};
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}>
      <LiveMessage tone="success" text={justSaved ? 'Inspection saved.' : null} />
      <Pressable accessibilityRole="button" accessibilityLabel="Back to jobs" onPress={onBack} style={styles.btn}>
        <Text style={styles.link}>‹ Jobs</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.h2}>
        {job.title}
      </Text>
      <Text style={[styles.status, { color: statusColor(result.status) }]}>Status: {result.status}</Text>
      <Text style={styles.sub}>Saved: {formatSavedAt(result.savedAt)}</Text>
      <View style={styles.card}>
        {job.questions.map((q) => (
          <Text key={q.id} style={styles.row}>
            {q.text}: <Text style={styles.bold}>{answerLabel(answers[q.id])}</Text>
          </Text>
        ))}
      </View>
      <Text style={styles.row}>Note: {result.note || '—'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit inspection" onPress={onEdit} style={styles.edit}>
        <Text style={styles.editText}>Edit</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  btn: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 16, color: '#12355b', fontWeight: '600' },
  h2: { fontSize: 22, fontWeight: '700', color: '#12355b' },
  status: { fontSize: 20, fontWeight: '700' },
  sub: { color: '#555' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 14, gap: 8 },
  row: { fontSize: 16, color: '#111' },
  bold: { fontWeight: '700' },
  edit: { backgroundColor: '#12355b', minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  editText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
