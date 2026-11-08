export type Answers = Record<string, unknown>;
export type JobStatus = 'Passed' | 'Needs attention';

export interface Question {
  id: string;
  text: string;
}

export interface Job {
  id: string;
  title: string;
  location: string;
  questions: Question[];
}

export interface SavedResult {
  jobId: string;
  answers: Record<string, boolean>;
  note: string;
  status: JobStatus;
  savedAt: string;
}
