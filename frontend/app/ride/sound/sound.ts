import { createPiano, createTrain } from "./instruments";
import { createJoints } from "./joints";
import { createPianist } from "./piano";
import { createRecordings, type Recording } from "./recordings";

export const MUSIC = ["none", "piano", "recordings"] as const;
export type Music = (typeof MUSIC)[number];
/** 고른 소리(PRD FR-0507) */
export type SoundChoice = { music: Music; train: boolean };

export const isOn = ({ music, train }: SoundChoice) => train || music !== "none";

export type Sound = {
  play(choice: SoundChoice): void;
  /** 화면을 그릴 때마다 부른다. 속도는 가장 빠를 때를 1 로 잰다 */
  ride(speed: number, onBridge: boolean, dt: number): void;
  fadeOut(seconds: number): void;
  dispose(): void;
};

const VOLUME = 0.8;
/** 앞으로 이만큼(초)의 피아노를 미리 예약한다 */
const LOOKAHEAD = 1.5;

/**
 * 지하철 소리와 음악. 브라우저는 사람이 화면을 누르기 전에는 소리를 막으므로, 그때까지 기다렸다가 튼다.
 *
 * @param onRecording 틀고 있는 연주곡이 바뀌면 부른다. 연주곡이 아니면 null
 */
export function createSound(onRecording: (now: Recording | null) => void): Sound {
  let choice: SoundChoice = { music: "none", train: false };
  let mixer: ReturnType<typeof createMixer> | null = null;
  let touched = navigator.userActivation?.hasBeenActive ?? false;
  const listening = new AbortController();
  const { signal } = listening;

  function apply() {
    if (!mixer && !isOn(choice)) return;
    mixer ??= createMixer(onRecording);
    mixer.play(choice);
  }
  function wake() {
    touched = true;
    if (isOn(choice)) apply();
  }
  addEventListener("click", wake, { signal, capture: true });
  addEventListener("keydown", wake, { signal, capture: true });
  // 보이지 않는 탭에서는 소리를 멈추고, 돌아오면 이어서 튼다
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) mixer?.pause();
    else if (touched && isOn(choice)) apply();
  }, { signal });

  return {
    play(next) {
      choice = next;
      if (touched) apply();
    },
    ride(speed, onBridge, dt) {
      if (choice.train) mixer?.ride(speed, onBridge, dt);
    },
    fadeOut: (seconds) => mixer?.fadeOut(seconds),
    dispose() {
      listening.abort();
      mixer?.dispose();
    },
  };
}

function createMixer(onRecording: (now: Recording | null) => void) {
  const context = new AudioContext();
  const channel = (level: number, output: AudioNode) => {
    const gain = context.createGain();
    gain.gain.value = level;
    gain.connect(output);
    return gain;
  };
  const master = channel(VOLUME, context.destination);
  const trainChannel = channel(0, master), pianoChannel = channel(0, master);
  const train = createTrain(context, trainChannel), advance = createJoints();
  const strike = createPiano(context, pianoChannel), nextBar = createPianist();
  const recordings = createRecordings(context, master, onRecording);
  const fade = (gain: GainNode, level: number, seconds: number) => gain.gain.setTargetAtTime(level, context.currentTime, seconds);

  let nextBarAt = 0;
  let pianoTimer: ReturnType<typeof setInterval> | undefined;
  function schedulePiano() {
    // 멈췄다가 돌아왔으면 지난 마디를 한꺼번에 치지 않는다
    nextBarAt = Math.max(nextBarAt, context.currentTime + 0.15);
    while (nextBarAt < context.currentTime + LOOKAHEAD) {
      const { notes, seconds } = nextBar();
      for (const note of notes) strike(note, nextBarAt + note.at);
      nextBarAt += seconds;
    }
  }

  return {
    play(choice: SoundChoice) {
      if (context.state !== "running") context.resume().catch(() => {});
      fade(trainChannel, choice.train ? 1 : 0, 0.4);
      fade(pianoChannel, choice.music === "piano" ? 0.9 : 0, 0.6);
      clearInterval(pianoTimer);
      if (choice.music === "piano") {
        schedulePiano();
        pianoTimer = setInterval(schedulePiano, 250);
      }
      if (choice.music === "recordings") recordings.play();
      else recordings.stop();
    },
    ride(speed: number, onBridge: boolean, dt: number) {
      train.run(speed, onBridge);
      for (const thump of advance(speed, dt)) train.thump(thump, onBridge);
    },
    pause() {
      context.suspend().catch(() => {});
      recordings.pause();
    },
    fadeOut: (seconds: number) => fade(master, 0, seconds / 4),
    dispose() {
      clearInterval(pianoTimer);
      recordings.pause();
      context.close().catch(() => {});
    },
  };
}
