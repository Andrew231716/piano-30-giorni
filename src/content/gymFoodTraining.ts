export type GymDay = 'A' | 'B' | 'C'
type Exercise = { machine: string; alternative: string; reps: string; rest: number };

function exercise(machine: string, alternative: string, reps = "10–12", rest = 75): Exercise {
  return { machine, alternative, reps, rest };
}
export const plans: Record<GymDay, Exercise[]> = {
  A: [
    exercise("Leg press", "Hack squat", "10–12", 90),
    exercise("Leg curl seduto", "Leg curl sdraiato"),
    exercise("Chest press", "Chest press inclinata"),
    exercise("Low row", "Rematore al cavo"),
    exercise("Lat machine presa neutra", "Lat machine presa larga"),
    exercise("Calf alla macchina", "Calf alla pressa", "12–15", 60),
    exercise("Crunch alla macchina", "Crunch al cavo", "12–15", 60),
  ],
  B: [
    exercise("Hack squat", "Leg press", "10–12", 90),
    exercise("Kickback glutei alla macchina", "Glute machine"),
    exercise("Leg curl sdraiato", "Leg curl seduto"),
    exercise("Chest press inclinata", "Chest press"),
    exercise("Lat machine presa larga", "Lat machine presa neutra"),
    exercise("Shoulder press", "Alzate laterali alla macchina"),
    exercise("Crunch al cavo", "Crunch alla macchina", "12–15", 60),
  ],
  C: [
    exercise("Leg press", "Hack squat", "10–12", 90),
    exercise("Leg extension", "Leg press"),
    exercise("Leg curl seduto", "Leg curl sdraiato"),
    exercise("Pec deck", "Chest press"),
    exercise("Rematore al cavo", "Low row"),
    exercise("Reverse pec deck", "Alzate posteriori al cavo"),
    exercise("Calf alla macchina", "Calf alla pressa", "12–15", 60),
    exercise("Crunch alla macchina", "Crunch al cavo", "12–15", 60),
  ],
};

