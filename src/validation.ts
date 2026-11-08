import type { Answers, JobStatus, Question } from './types';

export interface ValidationResult {
  complete: boolean;
  missingIds: string[];
  status: JobStatus | null;
}

// true and false are both completed answers; anything else is incomplete.
// Ids not in `questions` are ignored, so they can never satisfy a required one.
export function validateRequiredAnswers(
  questions: Question[],
  answers: Answers | null | undefined,
): ValidationResult {
  const source = answers ?? {};
  const missingIds = questions
    .filter((q) => !Object.prototype.hasOwnProperty.call(source, q.id) || typeof source[q.id] !== 'boolean')
    .map((q) => q.id);
  const complete = missingIds.length === 0;
  const anyFail = questions.some((q) => source[q.id] === false);
  return {
    complete,
    missingIds,
    status: complete ? (anyFail ? 'Needs attention' : 'Passed') : null,
  };
}
