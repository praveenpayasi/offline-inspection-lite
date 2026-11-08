import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../src/App';
import { createResultRepository, KEY_PREFIX } from '../src/storage';
import { memoryStore } from './helpers';

const EQUIPMENT_KEY = `${KEY_PREFIX}equipment-walkthrough`;
const SITE_KEY = `${KEY_PREFIX}site-safety-walkthrough`;

const pressAnswer = (q: string, label: 'Pass' | 'Fail') =>
  fireEvent.press(screen.getByLabelText(`${q}: ${label}`));

async function openJob(title: RegExp) {
  await waitFor(() => screen.getByLabelText(title));
  fireEvent.press(screen.getByLabelText(title));
}

describe('save flow UI', () => {
  it('exposes radio groups with selection state and announces validation and save through live regions', async () => {
    render(<App repository={createResultRepository(memoryStore())} />);
    await openJob(/^Equipment Walkthrough/);
    expect(screen.getByLabelText('All safety guards are fitted').props.accessibilityRole).toBe('radiogroup');
    fireEvent.press(screen.getByLabelText('Save inspection'));
    const banner = screen.getByText('Answer all required items before saving.');
    expect(banner.parent?.parent?.props.accessibilityLiveRegion).toBe('polite');
    pressAnswer('Power switch works and equipment shuts down', 'Pass');
    expect(screen.getByLabelText('Power switch works and equipment shuts down: Pass').props.accessibilityState).toEqual({ selected: true, checked: true });
    pressAnswer('All safety guards are fitted', 'Pass');
    pressAnswer('Warning labels are readable', 'Pass');
    fireEvent.press(screen.getByLabelText('Save inspection'));
    const saved = await screen.findByText('Inspection saved.');
    expect(saved.parent?.parent?.props.accessibilityLiveRegion).toBe('polite');
  });

  it('clears required-item errors as each item is answered', async () => {
    render(<App repository={createResultRepository(memoryStore())} />);
    await openJob(/^Equipment Walkthrough/);
    fireEvent.press(screen.getByLabelText('Save inspection'));
    expect(screen.getAllByText('Required: choose Pass or Fail')).toHaveLength(3);

    pressAnswer('Power switch works and equipment shuts down', 'Pass');
    expect(screen.getAllByText('Required: choose Pass or Fail')).toHaveLength(2);
    pressAnswer('All safety guards are fitted', 'Fail');
    pressAnswer('Warning labels are readable', 'Pass');
    expect(screen.queryByText('Required: choose Pass or Fail')).toBeNull();
    expect(screen.queryByText('Answer all required items before saving.')).toBeNull();
  });

  it('blocks incomplete save, saves Needs attention, restores after remount, keeps jobs separate', async () => {
    const store = memoryStore();
    const first = render(<App repository={createResultRepository(store)} />);
    await openJob(/^Equipment Walkthrough/);
    fireEvent.press(screen.getByLabelText('Save inspection'));
    expect(screen.getByText('Answer all required items before saving.')).toBeTruthy();
    expect(store.data.size).toBe(0);

    pressAnswer('Power switch works and equipment shuts down', 'Pass');
    pressAnswer('All safety guards are fitted', 'Fail');
    pressAnswer('Warning labels are readable', 'Pass');
    fireEvent.press(screen.getByLabelText('Save inspection'));
    await waitFor(() => screen.getByText('Status: Needs attention'));
    first.unmount();

    render(<App repository={createResultRepository(store)} />);
    await waitFor(() => screen.getByLabelText(/Equipment Walkthrough.*Needs attention/));
    expect(screen.getByLabelText(/Site Safety Walkthrough.*Not started/)).toBeTruthy();
  });

  it('all Pass saves as Passed', async () => {
    render(<App repository={createResultRepository(memoryStore())} />);
    await openJob(/^Site Safety Walkthrough/);
    pressAnswer('Emergency exits are clear', 'Pass');
    pressAnswer('Fire extinguisher is in place', 'Pass');
    pressAnswer('First aid kit is stocked', 'Pass');
    fireEvent.press(screen.getByLabelText('Save inspection'));
    await waitFor(() => screen.getByText('Status: Passed'));
  });

  it('failed write shows retryable error, then retry succeeds', async () => {
    const store = memoryStore();
    render(<App repository={createResultRepository(store)} />);
    await openJob(/^Site Safety Walkthrough/);
    pressAnswer('Emergency exits are clear', 'Pass');
    pressAnswer('Fire extinguisher is in place', 'Pass');
    pressAnswer('First aid kit is stocked', 'Pass');
    store.failWrites = true;
    fireEvent.press(screen.getByLabelText('Save inspection'));
    await waitFor(() => screen.getByText(/Could not save/));
    expect(screen.queryByText('Status: Passed')).toBeNull();
    store.failWrites = false;
    fireEvent.press(screen.getByLabelText('Save inspection'));
    await waitFor(() => screen.getByText('Status: Passed'));
  });
});

describe('corrupt or partial saved records', () => {
  it('ignores a malformed record: job list renders and the job opens in the editor', async () => {
    const store = memoryStore();
    // Valid jobId, everything else unusable.
    store.data.set(EQUIPMENT_KEY, JSON.stringify({ jobId: 'equipment-walkthrough', note: null }));
    render(<App repository={createResultRepository(store)} />);
    await waitFor(() => screen.getByLabelText(/Equipment Walkthrough.*Not started/));

    fireEvent.press(screen.getByLabelText(/^Equipment Walkthrough/));
    expect(screen.getByLabelText('Save inspection')).toBeTruthy();
  });

  it('renders a valid record that does not cover every question', async () => {
    const store = memoryStore();
    store.data.set(
      SITE_KEY,
      JSON.stringify({
        jobId: 'site-safety-walkthrough',
        answers: { 'exits-clear': false },
        note: '',
        status: 'Needs attention',
        savedAt: '2026-01-01T09:00:00.000Z',
      }),
    );
    render(<App repository={createResultRepository(store)} />);
    await openJob(/^Site Safety Walkthrough/);
    await waitFor(() => screen.getByText('Status: Needs attention'));
    expect(screen.getAllByText('Not answered')).toHaveLength(2);
  });
});

describe('reset demo data', () => {
  const seeded = () => {
    const store = memoryStore();
    store.data.set(
      EQUIPMENT_KEY,
      JSON.stringify({
        jobId: 'equipment-walkthrough',
        answers: { 'power-off': true, 'guards-fitted': false, 'labels-readable': true },
        note: '',
        status: 'Needs attention',
        savedAt: '2026-01-01T09:00:00.000Z',
      }),
    );
    return store;
  };

  const renderSeeded = async (store: ReturnType<typeof seeded>) => {
    render(<App repository={createResultRepository(store)} />);
    await waitFor(() => screen.getByLabelText(/Equipment Walkthrough.*Needs attention/));
  };

  it('asks for confirmation; cancel keeps the data and the list', async () => {
    const store = seeded();
    await renderSeeded(store);

    fireEvent.press(screen.getByLabelText('Reset demo data'));
    expect(screen.queryByLabelText('Reset demo data')).toBeNull();

    fireEvent.press(screen.getByLabelText('Cancel reset'));
    expect(store.data.has(EQUIPMENT_KEY)).toBe(true);
    expect(screen.getByLabelText(/Equipment Walkthrough.*Needs attention/)).toBeTruthy();
    expect(screen.getByLabelText('Reset demo data')).toBeTruthy();
  });

  it('confirm clears only app keys and refreshes the list', async () => {
    const store = seeded();
    store.data.set('other:key', 'keep');
    await renderSeeded(store);

    fireEvent.press(screen.getByLabelText('Reset demo data'));
    fireEvent.press(screen.getByLabelText('Confirm reset demo data'));

    await waitFor(() => screen.getByLabelText(/Equipment Walkthrough.*Not started/));
    expect(store.data.has(EQUIPMENT_KEY)).toBe(false);
    expect(store.data.get('other:key')).toBe('keep');
  });

  it('failing reset shows a retryable error and keeps the data; retry succeeds', async () => {
    const store = seeded();
    store.failRemovals = true;
    await renderSeeded(store);

    fireEvent.press(screen.getByLabelText('Reset demo data'));
    fireEvent.press(screen.getByLabelText('Confirm reset demo data'));
    await waitFor(() => screen.getByText('Could not reset demo data. Tap Reset to retry.'));
    expect(store.data.has(EQUIPMENT_KEY)).toBe(true);
    expect(screen.getByLabelText(/Equipment Walkthrough.*Needs attention/)).toBeTruthy();

    store.failRemovals = false;
    fireEvent.press(screen.getByLabelText('Reset demo data'));
    fireEvent.press(screen.getByLabelText('Confirm reset demo data'));
    await waitFor(() => screen.getByLabelText(/Equipment Walkthrough.*Not started/));
    expect(screen.queryByText('Could not reset demo data. Tap Reset to retry.')).toBeNull();
  });
});
