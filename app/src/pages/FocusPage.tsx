import { TimerView } from "@/features/timer/TimerView";
import { TaskPanel } from "@/features/tasks/components/TaskPanel";

export default function FocusPage() {
  return (
    <TimerView mode="focus">
      <TaskPanel />
    </TimerView>
  );
}
