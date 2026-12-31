/**
 * 피아노 연주곡. 모두 Wikimedia Commons 에 퍼블릭 도메인으로 표시된 녹음이다(2026-12-31 확인).
 *
 * - Erik Satie - gymnopedies - la 1 ere. lent et douloureux.ogg
 * - Robert Schumann - scenes from childhood, op. 15 - vii. dreaming.ogg
 * - Clair de lune (Claude Debussy) Suite bergamasque.ogg
 */
export const RECORDINGS = [
  { src: "/audio/gymnopedie-1.m4a", title: "짐노페디 1번", composer: "에릭 사티", player: "Robin Alciatore" },
  { src: "/audio/traumerei.m4a", title: "트로이메라이", composer: "로베르트 슈만", player: "Musopen" },
  { src: "/audio/clair-de-lune.m4a", title: "달빛", composer: "클로드 드뷔시", player: "Laurens Goedhart" },
] as const;
export type Recording = (typeof RECORDINGS)[number];

const FADE_MS = 1500;

/** 녹음을 차례로 튼다. 파일은 처음 틀 때 받는다 */
export function createRecordings(context: AudioContext, output: AudioNode, onChange: (now: Recording | null) => void) {
  const audio = new Audio();
  const gain = context.createGain();
  gain.gain.value = 0;
  context.createMediaElementSource(audio).connect(gain).connect(output);
  let index = Math.floor(Math.random() * RECORDINGS.length);
  let playing = false;

  // 브라우저가 막으면 조용히 두고, 다음에 화면을 누를 때 다시 튼다
  const start = () => void audio.play().catch(() => {});
  audio.addEventListener("ended", () => {
    index = (index + 1) % RECORDINGS.length;
    audio.src = RECORDINGS[index].src;
    start();
    onChange(RECORDINGS[index]);
  });

  return {
    play() {
      if (!audio.src) audio.src = RECORDINGS[index].src;
      if (audio.paused) start();
      if (playing) return;
      playing = true;
      gain.gain.setTargetAtTime(0.75, context.currentTime, 0.6);
      onChange(RECORDINGS[index]);
    },
    stop() {
      if (!playing) return;
      playing = false;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.3);
      setTimeout(() => {
        if (!playing) audio.pause();
      }, FADE_MS);
      onChange(null);
    },
    pause: () => audio.pause(),
  };
}
