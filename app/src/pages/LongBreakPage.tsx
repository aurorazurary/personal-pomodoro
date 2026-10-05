import { TimerView } from "@/features/timer/TimerView";
import { RelaxPanel } from "@/features/relax/components/RelaxPanel";

export default function LongBreakPage() {
  return (
    <TimerView mode="long">
      <RelaxPanel mode="long" />
    </TimerView>
  );
}
