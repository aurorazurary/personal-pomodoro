import type { ModeId } from "@/features/timer/modes";

export interface BreathPhase {
  label: string;
  seconds: number;
  /** Target size of the guide circle, 0–1. */
  scale: number;
}

export interface Evidence {
  /** How strong the support is, shown as a badge. */
  level: "Randomised trial" | "Systematic review" | "Meta-analysis" | "Experiment" | "Guideline";
  summary: string;
  citation: string;
  url: string;
}

export interface RelaxActivity {
  id: string;
  title: string;
  minutes: string;
  blurb: string;
  steps: string[];
  /** If set, the activity shows an animated breathing guide with these phases on loop. */
  breathing?: BreathPhase[];
  evidence: Evidence;
  /** Break types this works well for; it's listed first on those pages. */
  bestFor: Exclude<ModeId, "focus">[];
}

/** Break activities. To add one, append an entry here; the UI picks it up automatically. */
export const RELAX_ACTIVITIES: RelaxActivity[] = [
  {
    id: "cyclic-sighing",
    title: "Cyclic sighing",
    minutes: "2–5 min",
    blurb: "Double inhale through the nose, then a long, slow exhale through the mouth.",
    steps: [
      "Sit comfortably and let your shoulders drop.",
      "Inhale through your nose until your lungs feel mostly full.",
      "Take a second short sip of air through the nose to top up.",
      "Exhale slowly through your mouth, longer than the inhales together.",
      "Repeat. If you feel light-headed, breathe normally for a while.",
    ],
    breathing: [
      { label: "Inhale", seconds: 2.5, scale: 0.85 },
      { label: "Top-up inhale", seconds: 1, scale: 1 },
      { label: "Long exhale", seconds: 6, scale: 0.35 },
    ],
    evidence: {
      level: "Randomised trial",
      summary:
        "5 min a day of exhale-focused cyclic sighing improved mood and lowered breathing rate more than mindfulness meditation over a month.",
      citation: "Balban et al. (2023), Cell Reports Medicine",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/",
    },
    bestFor: ["short", "long"],
  },
  {
    id: "slow-breathing",
    title: "Slow paced breathing",
    minutes: "3–5 min",
    blurb: "Breathe at about 6 breaths a minute: 5 seconds in, 5 seconds out.",
    steps: [
      "Breathe in gently through your nose as the circle grows.",
      "Breathe out slowly as it shrinks.",
      "Keep it relaxed. Don't force big breaths.",
    ],
    breathing: [
      { label: "Breathe in", seconds: 5, scale: 1 },
      { label: "Breathe out", seconds: 5, scale: 0.35 },
    ],
    evidence: {
      level: "Systematic review",
      summary:
        "Breathing below 10 breaths/min raised heart-rate variability and was linked to more relaxation and less anxiety and arousal.",
      citation: "Zaccaro et al. (2018), Frontiers in Human Neuroscience",
      url: "https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2018.00353/full",
    },
    bestFor: ["short", "long"],
  },
  {
    id: "nature-view",
    title: "Look at nature",
    minutes: "1 min",
    blurb: "Look at greenery out a window, or at a nature photo, for about 40 seconds.",
    steps: [
      "Find the greenest thing you can see: trees, plants, sky, a nature photo.",
      "Let your eyes rest on it and wander slowly. No need to think about anything.",
      "Stay with it for about 40 seconds or longer.",
    ],
    evidence: {
      level: "Experiment",
      summary:
        "Students who looked at a flowering green roof for 40 s made fewer attention errors afterwards than those who saw a concrete roof.",
      citation: "Lee et al. (2015), Journal of Environmental Psychology",
      url: "https://ltl.org.uk/resource/40-second-green-roof-views-sustain-attention-the-role-of-micro-breaks-in-attention-restoration/",
    },
    bestFor: ["short"],
  },
  {
    id: "move",
    title: "Stretch or take a short walk",
    minutes: "5–15 min",
    blurb: "Stand up, stretch your neck, shoulders and back, or walk around, outdoors if you can.",
    steps: [
      "Stand up and roll your shoulders back a few times.",
      "Slowly tilt your head side to side, holding each side for a few breaths.",
      "Reach up tall, then fold forward gently.",
      "On a long break, walk for a few minutes, outside if possible.",
    ],
    evidence: {
      level: "Meta-analysis",
      summary:
        "Across 22 studies, short breaks raised energy (vigor) and lowered fatigue. Effects were small; demanding work may need longer breaks.",
      citation: "Albulescu et al. (2022), PLOS ONE",
      url: "https://doi.org/10.1371/journal.pone.0272460",
    },
    bestFor: ["long", "short"],
  },
  {
    id: "body-scan",
    title: "Mini body scan",
    minutes: "3–5 min",
    blurb: "Move your attention slowly through your body and notice sensations without judging them.",
    steps: [
      "Close your eyes or soften your gaze.",
      "Notice your feet on the floor, then your legs and hips.",
      "Move up through your belly, chest, shoulders, arms and hands.",
      "Notice your jaw, face and forehead. Let them soften.",
      "If your mind wanders, gently come back to wherever you left off.",
    ],
    evidence: {
      level: "Randomised trial",
      summary:
        "Mindfulness meditation improved mood in the same trial as cyclic sighing, though breathwork did a little better.",
      citation: "Balban et al. (2023), Cell Reports Medicine",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/",
    },
    bestFor: ["long"],
  },
  {
    id: "eye-rest",
    title: "20-20-20 eye rest",
    minutes: "1 min",
    blurb: "Look at something about 20 feet (6 m) away for 20 seconds.",
    steps: [
      "Look away from the screen to something far away.",
      "Hold your gaze there for at least 20 seconds and blink normally.",
      "Repeat a few times.",
    ],
    evidence: {
      level: "Guideline",
      summary: "A common eye-care recommendation for digital eye strain. It eases discomfort but isn't a stress-relief technique.",
      citation: "American Academy of Ophthalmology",
      url: "https://www.aao.org/eye-health/tips-prevention/computer-usage",
    },
    bestFor: ["short"],
  },
];

export function activitiesFor(mode: Exclude<ModeId, "focus">): RelaxActivity[] {
  const rank = (a: RelaxActivity) => (a.bestFor[0] === mode ? 0 : a.bestFor.includes(mode) ? 1 : 2);
  return [...RELAX_ACTIVITIES].sort((a, b) => rank(a) - rank(b));
}

export const findActivity = (id: string | null) => RELAX_ACTIVITIES.find((a) => a.id === id) ?? null;
