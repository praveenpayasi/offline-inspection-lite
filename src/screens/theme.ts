export const statusColor = (status: string) =>
  status === 'Passed' ? '#1b7f3b' : status === 'Needs attention' ? '#b45309' : '#555555';
