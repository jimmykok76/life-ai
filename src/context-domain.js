export const RESUME_CONTEXT_ID = 'current';

export function createResumeContext({ resumeNote, nextAction, updatedAt = Date.now() }) {
  if (typeof resumeNote !== 'string' || typeof nextAction !== 'string') {
    throw new TypeError('Resume note and next action must be text.');
  }
  const normalizedNote = resumeNote.trim();
  const normalizedAction = nextAction.trim();
  if (!normalizedNote && !normalizedAction) {
    throw new TypeError('Add a resume note or a next action before saving.');
  }
  if (normalizedNote.length > 3000 || normalizedAction.length > 500) {
    throw new RangeError('Resume context is longer than the allowed limit.');
  }
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) {
    throw new TypeError('Resume context requires a valid update timestamp.');
  }
  return { id: RESUME_CONTEXT_ID, resumeNote: normalizedNote, nextAction: normalizedAction, updatedAt };
}
