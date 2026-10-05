/** A photo attached to a study session (a run of back-to-back pomodoros on one task). */
export interface PhotoRecord {
  id: string;
  /** Id of the study session it belongs to (see features/history/studySessions.ts). */
  studySessionId: string;
  name: string;
  type: string;
  addedAt: string; // ISO 8601
  blob: Blob;
}
