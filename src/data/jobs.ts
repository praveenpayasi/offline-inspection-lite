import type { Job } from '../types';

// CUSTOMIZE: replace these fictitious jobs and questions with your own.
// Keep job ids and question ids stable once data has been saved on devices.
export const JOBS: Job[] = [
  {
    id: 'equipment-walkthrough',
    title: 'Equipment Walkthrough',
    location: 'Demo Workshop (fictitious)',
    questions: [
      { id: 'power-off', text: 'Power switch works and equipment shuts down' },
      { id: 'guards-fitted', text: 'All safety guards are fitted' },
      { id: 'labels-readable', text: 'Warning labels are readable' },
    ],
  },
  {
    id: 'site-safety-walkthrough',
    title: 'Site Safety Walkthrough',
    location: 'Sample Warehouse (fictitious)',
    questions: [
      { id: 'exits-clear', text: 'Emergency exits are clear' },
      { id: 'extinguisher', text: 'Fire extinguisher is in place' },
      { id: 'first-aid', text: 'First aid kit is stocked' },
    ],
  },
];
