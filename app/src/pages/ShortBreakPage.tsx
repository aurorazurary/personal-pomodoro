import { TimerView } from "@/features/timer/TimerView";
import { RelaxPanel } from "@/features/relax/components/RelaxPanel";

export default function ShortBreakPage() {
  return (
    <TimerView mode="short">
      <RelaxPanel mode="short" />
    </TimerView>
  );
}
