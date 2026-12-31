import type { Note } from "./piano";
import type { Thump } from "./joints";

/** 작은 방의 울림. 점점 잦아드는 잡음을 쓴다 */
function createRoom(context: AudioContext) {
  const room = context.createConvolver();
  const length = Math.round(context.sampleRate * 2.6);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  room.buffer = buffer;
  return room;
}

/** 소리를 이루는 배음: 파형, 음높이의 배수, 세기, 길이의 비율 */
const PARTIALS = [["sine", 1, 1, 1], ["triangle", 1.002, 0.35, 1], ["sine", 2, 0.18, 0.35], ["sine", 3, 0.05, 0.2]] as const;
const SILENCE = 0.0001;

/** 녹음 없이 만드는 피아노 소리 */
export function createPiano(context: AudioContext, output: AudioNode) {
  const room = createRoom(context);
  const echo = context.createGain();
  echo.gain.value = 0.32;
  room.connect(echo).connect(output);

  return function strike({ midi, velocity, seconds }: Note, at: number) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const gain = context.createGain(), tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.setValueAtTime(900 + 2600 * velocity, at);
    tone.frequency.exponentialRampToValueAtTime(700, at + seconds * 0.6);
    gain.gain.setValueAtTime(SILENCE, at);
    gain.gain.exponentialRampToValueAtTime(0.1 * velocity, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(SILENCE, at + seconds);
    tone.connect(gain);
    gain.connect(output);
    gain.connect(room);
    for (const [type, multiple, level, share] of PARTIALS) {
      const oscillator = context.createOscillator(), partial = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency * multiple;
      partial.gain.setValueAtTime(level, at);
      partial.gain.exponentialRampToValueAtTime(SILENCE, at + seconds * share);
      oscillator.connect(partial).connect(tone);
      oscillator.start(at);
      oscillator.stop(at + seconds * share + 0.05);
    }
  };
}

/** 달리는 소리와 이음매를 밟는 소리 */
export function createTrain(context: AudioContext, output: AudioNode) {
  const length = context.sampleRate * 4;
  const noise = context.createBuffer(1, length, context.sampleRate);
  const samples = noise.getChannelData(0);
  let value = 0;
  for (let i = 0; i < length; i++) {
    value = (value + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    samples[i] = value * 3.5;
  }
  const rumble = context.createBufferSource(), tone = context.createBiquadFilter(), gain = context.createGain();
  rumble.buffer = noise;
  rumble.loop = true;
  tone.type = "lowpass";
  tone.frequency.value = 160;
  gain.gain.value = 0;
  rumble.connect(tone).connect(gain).connect(output);
  rumble.start();

  /** 짧게 울렸다 사라지는 소리 */
  function burst(source: AudioScheduledSourceNode, through: AudioNode, at: number, level: number, attack: number, seconds: number) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(SILENCE, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, at + seconds);
    through.connect(envelope).connect(output);
    source.start(at);
    source.stop(at + 0.4);
  }

  return {
    /** 속도는 가장 빠를 때를 1 로 잰다. 다리 위에서는 더 울린다 */
    run(speed: number, onBridge: boolean) {
      gain.gain.setTargetAtTime(0.015 + 0.2 * speed, context.currentTime, 0.3);
      tone.frequency.setTargetAtTime((onBridge ? 240 : 150) + 120 * speed, context.currentTime, 0.4);
    },
    thump({ after, strength }: Thump, onBridge: boolean) {
      const at = context.currentTime + 0.02 + after;
      const body = context.createOscillator();
      body.frequency.setValueAtTime(onBridge ? 95 : 78, at);
      body.frequency.exponentialRampToValueAtTime(42, at + 0.14);
      burst(body, body, at, strength, 0.004, onBridge ? 0.32 : 0.22);
      // 쇠가 부딪히는 짧은 소리
      const steel = context.createBufferSource(), ring = context.createBiquadFilter();
      steel.buffer = noise;
      ring.type = "bandpass";
      ring.frequency.value = onBridge ? 480 : 620;
      ring.Q.value = onBridge ? 4 : 1.4;
      steel.connect(ring);
      burst(steel, ring, at, strength * 0.22, 0.006, onBridge ? 0.16 : 0.06);
    },
  };
}
