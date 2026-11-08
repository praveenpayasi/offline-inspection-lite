import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { announce, LiveMessage } from '../a11y';
import type { Job, SavedResult } from '../types';
import type { ResultRepository } from '../storage';
import { validateRequiredAnswers } from '../validation';

interface Props {
  job: Job;
  repo: ResultRepository;
  initial?: SavedResult;
  onBack: () => void;
  onSaved: (result: SavedResult) => void;
}

export function EditorScreen({ job, repo, initial, onBack, onSaved }: Props) {
  const [answers, setAnswers] = useState<Record<string, unknown>>(initial?.answers ?? {});
  const [note, setNote] = useState(initial?.note ?? '');
  const [missing, setMissing] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const insets = useSafeAreaInsets();
  // `missing` is a snapshot from the last Save attempt; only items still unanswered stay flagged.
  const stillMissing = missing.filter((id) => typeof answers[id] !== 'boolean');

  const save = async () => {
    if (inFlight.current) return; // ignore rapid repeated taps
    const v = validateRequiredAnswers(job.questions, answers);
    setMissing(v.missingIds);
    if (!v.complete || !v.status) {
      setSaveError(null);
      announce(`Answer all required items before saving. ${v.missingIds.length} not answered.`);
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setSaveError(null);
    const result: SavedResult = {
      jobId: job.id,
      answers: answers as Record<string, boolean>,
      note: note.trim(),
      status: v.status,
      savedAt: new Date().toISOString(),
    };
    try {
      await repo.save(result);
      announce(`Inspection saved. Status: ${v.status}.`);
      onSaved(result);
    } catch {
      const msg = 'Could not save. Your previous result is unchanged. Tap Save to retry.';
      setSaveError(msg);
      announce(msg);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Back to jobs" onPress={onBack} style={styles.back}>
        <Text style={styles.backText}>‹ Jobs</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.h2}>
        {job.title}
      </Text>
      {job.questions.map((q) => {
        const isMissing = stillMissing.includes(q.id);
        const value = answers[q.id];
        return (
          <View key={q.id} style={[styles.card, isMissing && styles.cardMissing]}>
            <Text style={styles.q}>{q.text}</Text>
            {isMissing && <Text style={styles.missing}>Required: choose Pass or Fail</Text>}
            <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={q.text}>
              {([true, false] as const).map((opt) => {
                const label = opt ? 'Pass' : 'Fail';
                const selected = value === opt;
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    accessibilityLabel={`${q.text}: ${label}`}
                    onPress={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                    style={[styles.opt, selected && (opt ? styles.pass : styles.fail)]}
                  >
                    <Text style={[styles.optText, selected && styles.optTextSel]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      <Text style={styles.q}>Note (optional)</Text>
      <TextInput
        accessibilityLabel="Optional note"
        value={note}
        onChangeText={setNote}
        multiline
        style={styles.input}
      />
      <LiveMessage text={saveError} />
      <LiveMessage text={stillMissing.length > 0 ? 'Answer all required items before saving.' : null} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save inspection"
        accessibilityState={{ disabled: saving }}
        onPress={() => void save()}
        style={[styles.save, saving && styles.saving]}
      >
        <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  back: { minHeight: 44, justifyContent: 'center' },
  backText: { fontSize: 16, color: '#12355b', fontWeight: '600' },
  h2: { fontSize: 22, fontWeight: '700', color: '#12355b' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 14, gap: 10, borderWidth: 2, borderColor: 'transparent' },
  cardMissing: { borderColor: '#b00020' },
  q: { fontSize: 16, color: '#111' },
  missing: { color: '#b00020', fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
  opt: { flex: 1, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: '#999', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  pass: { backgroundColor: '#1b7f3b', borderColor: '#1b7f3b' },
  fail: { backgroundColor: '#b00020', borderColor: '#b00020' },
  optText: { fontSize: 16, fontWeight: '600', color: '#222' },
  optTextSel: { color: '#fff' },
  input: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#bbb', minHeight: 72, padding: 10, fontSize: 16, textAlignVertical: 'top' },
  error: { color: '#b00020', fontSize: 15, fontWeight: '600' },
  save: { backgroundColor: '#12355b', minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  saving: { opacity: 0.6 },
  saveText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
