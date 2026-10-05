import { formatMinutes } from "@/lib/format";
import { AddPhotoButton, PhotoStrip } from "@/features/photos/components/PhotoStrip";
import { usePhotos } from "@/features/photos/usePhotos";
import type { StudySession } from "../studySessions";
import styles from "./HistoryView.module.css";

const timeFmt: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };

export function StudySessionCard({ session }: { session: StudySession }) {
  const photos = usePhotos(session.id);
  const pomodoros = session.timerSessionIds.length;

  return (
    <article className={styles.study}>
      <div className={styles.studyHead}>
        <h4>{session.taskTitle ?? "No task"}</h4>
        <span className={styles.studyTime}>
          {new Date(session.startedAt).toLocaleTimeString([], timeFmt)}–
          {new Date(session.endedAt).toLocaleTimeString([], timeFmt)}
        </span>
        {photos.length === 0 && <AddPhotoButton studySessionId={session.id} />}
      </div>
      <p className={styles.studyMeta}>
        {formatMinutes(session.focusSeconds)} focused · {pomodoros} pomodoro{pomodoros === 1 ? "" : "s"}
        {session.places.length > 0 && <> · {session.places.join(", ")}</>}
      </p>
      {photos.length > 0 && <PhotoStrip studySessionId={session.id} photos={photos} />}
    </article>
  );
}
