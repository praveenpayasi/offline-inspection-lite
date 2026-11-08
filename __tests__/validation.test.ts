import { validateRequiredAnswers } from '../src/validation';

const qs = [
  { id: 'a', text: 'A' },
  { id: 'b', text: 'B' },
];

describe('validateRequiredAnswers', () => {
  it('treats true and false as completed', () => {
    const r = validateRequiredAnswers(qs, { a: true, b: false });
    expect(r.complete).toBe(true);
    expect(r.status).toBe('Needs attention');
  });
  it('all true is Passed', () => {
    expect(validateRequiredAnswers(qs, { a: true, b: true }).status).toBe('Passed');
  });
  it('missing, null and non-boolean are incomplete', () => {
    const r = validateRequiredAnswers(qs, { a: null, b: 'true' });
    expect(r.complete).toBe(false);
    expect(r.missingIds).toEqual(['a', 'b']);
    expect(validateRequiredAnswers(qs, { a: true }).missingIds).toEqual(['b']);
    expect(validateRequiredAnswers(qs, { a: 1, b: 0 }).complete).toBe(false);
    expect(validateRequiredAnswers(qs, undefined).missingIds).toEqual(['a', 'b']);
  });
  it('extra ids do not satisfy required questions', () => {
    const r = validateRequiredAnswers(qs, { a: true, x: true, y: false });
    expect(r.complete).toBe(false);
    expect(r.missingIds).toEqual(['b']);
  });
});
