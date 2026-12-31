import { useEffect, useRef, useState } from "react";
import { loadSound, saveSound } from "./settings";
import type { Recording } from "./sound/recordings";
import { createSound, isOn, type Sound, type SoundChoice } from "./sound/sound";

const OFF: SoundChoice = { music: "none", train: false };

/** 고른 소리를 틀고 기기에 저장한다. 끄고 켜기를 되풀이하면 마지막에 켜 둔 소리로 돌아온다 */
export function useSound() {
  const sound = useRef<Sound>(null);
  const [choice, setChoice] = useState(loadSound);
  const [lastOn, setLastOn] = useState<SoundChoice>(() => (isOn(choice) ? choice : { ...OFF, train: true }));
  const [recording, setRecording] = useState<Recording | null>(null);

  useEffect(() => {
    const made = createSound(setRecording);
    sound.current = made;
    return () => made.dispose();
  }, []);
  useEffect(() => sound.current?.play(choice), [choice]);

  function choose(next: SoundChoice) {
    setChoice(next);
    if (isOn(next)) setLastOn(next);
    saveSound(next);
  }
  return { sound, choice, recording, choose, toggle: () => choose(isOn(choice) ? OFF : lastOn) };
}
