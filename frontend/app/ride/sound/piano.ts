/** 음 하나. `midi` 는 음높이(60 이 가온 다), `at` 은 마디 첫머리에서 잰 초 */
export type Note = { midi: number; at: number; velocity: number; seconds: number };
export type Bar = { notes: Note[]; seconds: number };

type Random = () => number;
type Player = {
  random: Random;
  pick<T>(from: readonly T[]): T;
  /** 앞 음에서 가까운 음으로 옮겨 가는 가락 */
  walk(tune: readonly number[]): number;
};
type Piece = {
  barSeconds: number;
  chords: number[][];
  tune: number[];
  /** `tune` 은 이 화음과 부딪히지 않는 음만 남긴 것 */
  play(chord: number[], tune: number[], bar: number, player: Player): Note[];
};

/** 한 곡에서 화음을 도는 횟수와, 곡 사이에 쉬는 시간(초) */
const PASSES = 2, REST = 2.5;

/** 화음의 음과 반음 차이가 나면 거슬린다 */
export const clashes = (midi: number, chord: readonly number[]) =>
  chord.some((c) => [1, 11].includes((((midi - c) % 12) + 12) % 12));

const note = (midi: number, at: number, velocity: number, seconds: number): Note => ({ midi, at, velocity, seconds });

/** 느리고 조용한 네 곡. 화음은 정해져 있고 가락은 칠 때마다 달라진다. 시안에서 옮겼다 */
export const PIECES: Piece[] = [
  { // 바장조. 한 마디에 화음 하나를 굴려 치고 가락을 몇 음 얹는다
    barSeconds: 4,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60, 64], [46, 53, 57, 60], [45, 52, 55, 60], [50, 53, 57, 60], [43, 50, 53, 58], [48, 53, 55, 58, 62]],
    tune: [65, 67, 69, 72, 74, 77, 79, 81],
    play(chord, tune, _, { random, pick }) {
      const beats = [1, 1.5, 2, 2.5, 3], melody: Note[] = [];
      for (let left = pick([0, 1, 2, 2, 3]); left > 0; left--) {
        const [beat] = beats.splice(Math.floor(random() * beats.length), 1);
        melody.push(note(pick(tune), beat, 0.4 + random() * 0.15, 3.2));
      }
      return [
        note(chord[0] - 12, 0, 0.5, 5),
        ...chord.map((midi, i) => note(midi, 0.05 + i * 0.07 + random() * 0.02, 0.32 + random() * 0.08, 4.5)),
        ...melody,
      ];
    },
  },
  { // 라장조의 느린 왈츠. 첫 박에 낮은음, 둘째와 셋째 박에 화음
    barSeconds: 4.5,
    chords: [[50, 57, 61, 66], [47, 54, 57, 61], [43, 54, 59, 62], [52, 55, 59, 62], [54, 57, 61, 64], [47, 54, 57, 62], [43, 54, 57, 59, 62], [45, 52, 55, 62]],
    tune: [66, 69, 71, 73, 74, 76, 78, 81],
    play(chord, tune, _, { random, pick, walk }) {
      const upper = chord.slice(1);
      const beats = pick([[0], [1.5], [0, 3], [0, 2.25], [1.5, 3], []]);
      return [
        note(chord[0] - 12, 0, 0.48, 5.5),
        ...upper.map((midi, i) => note(midi, 1.5 + i * 0.03, 0.24 + random() * 0.05, 2.6)),
        ...upper.map((midi, i) => note(midi, 3 + i * 0.03, 0.2 + random() * 0.05, 2.6)),
        ...beats.map((beat) => note(walk(tune), beat + 0.02, 0.4 + random() * 0.12, 4)),
      ];
    },
  },
  { // 내림마장조. 화음을 하나씩 오르내리고 가끔 높은음을 얹는다
    barSeconds: 4,
    chords: [[51, 55, 58, 62], [48, 55, 58, 62], [44, 51, 55, 60], [46, 53, 56, 60], [43, 53, 58, 62], [48, 55, 58, 63], [44, 51, 55, 58, 60], [46, 53, 55, 62]],
    tune: [65, 67, 70, 72, 75, 77, 79],
    play(chord, tune, _, { random, pick, walk }) {
      const upper = [...chord.slice(1), chord[1] + 12];
      const run = [chord[0], ...upper, ...upper.slice(0, -1).reverse()].slice(0, 8);
      const notes = run.map((midi, i) => note(midi, i * 0.5 + random() * 0.03, (i % 4 ? 0.2 : 0.27) + random() * 0.05, 2.4));
      if (random() < 0.45) notes.push(note(walk(tune), pick([0, 2]) + 0.01, 0.36 + random() * 0.1, 3.6));
      return [note(chord[0] - 12, 0, 0.42, 4.8), ...notes];
    },
  },
  { // 사장조. 화음을 길게 누르고, 네 마디마다 한 번은 거의 쉰다
    barSeconds: 5,
    chords: [[43, 50, 57, 59], [48, 52, 55, 59], [52, 55, 59, 62], [48, 55, 62, 64], [45, 52, 55, 60], [50, 55, 57, 62], [47, 54, 57, 62], [50, 54, 57, 62]],
    tune: [67, 69, 71, 74, 76, 79, 81],
    play(chord, tune, bar, { random, walk }) {
      const bass = note(chord[0] - 12, 0, 0.45, 6);
      if (bar % 4 === 3) return [bass, note(walk(tune), 0.4, 0.34, 4.5)];
      const notes = [bass, ...chord.map((midi, i) => note(midi, i * 0.012, 0.26 + random() * 0.05, 5.2)), note(walk(tune), 0.02, 0.38 + random() * 0.08, 4.4)];
      if (random() < 0.6) notes.push(note(walk(tune), 2.5, 0.32 + random() * 0.08, 3.6));
      return notes;
    },
  },
];

/** 끝없이 이어지는 피아노. 부를 때마다 다음 마디를 준다 */
export function createPianist(random: Random = Math.random): () => Bar {
  const pick = <T,>(from: readonly T[]) => from[Math.floor(random() * from.length)];
  let last: number | null = null;
  const player: Player = {
    random,
    pick,
    walk(tune) {
      const near = tune.filter((midi) => last !== null && midi !== last && Math.abs(midi - last) <= 4);
      return (last = pick(near.length ? near : tune));
    },
  };
  let piece = Math.floor(random() * PIECES.length), bar = 0;

  return () => {
    const { barSeconds, chords, tune, play } = PIECES[piece];
    const chord = chords[bar % chords.length];
    const notes = play(chord, tune.filter((midi) => !clashes(midi, chord)), bar, player);
    if (++bar < chords.length * PASSES) return { notes, seconds: barSeconds };
    // 잠깐 쉬고, 방금 것이 아닌 다른 곡으로 넘어간다
    bar = 0;
    last = null;
    piece = (piece + 1 + Math.floor(random() * (PIECES.length - 1))) % PIECES.length;
    return { notes, seconds: barSeconds + REST };
  };
}
