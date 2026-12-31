import { Choice } from "./Choice";
import { MenuButton } from "./MenuButton";
import styles from "./ride.module.css";
import type { Recording } from "./sound/recordings";
import { isOn, type Music, type SoundChoice } from "./sound/sound";

const MUSIC_OPTIONS: { value: Music; label: string }[] = [
  { value: "none", label: "없음" },
  { value: "piano", label: "잔잔한 피아노" },
  { value: "recordings", label: "피아노 연주곡" },
];

type Props = { choice: SoundChoice; recording: Recording | null; onChange(choice: SoundChoice): void };

/** 음악과 지하철 소리 고르기(PRD FR-0507) */
export function SoundMenu({ choice, recording, onChange }: Props) {
  const on = isOn(choice);
  return (
    <MenuButton
      icon={on ? "soundOn" : "soundOff"}
      label="소리"
      pressed={on}
      shortcut="N"
      classNames={{ root: styles.sound, button: styles.tool, menu: styles.soundMenu }}
    >
      <Choice legend="음악" options={MUSIC_OPTIONS} value={choice.music} onChange={(music) => onChange({ ...choice, music })} />
      {recording && (
        <p className={styles.nowPlaying}>
          <strong>{recording.composer}, {recording.title}</strong>
          연주 {recording.player}, 퍼블릭 도메인
        </p>
      )}
      <label>
        <input type="checkbox" checked={choice.train} onChange={(e) => onChange({ ...choice, train: e.target.checked })} />
        <span>지하철 소리</span>
      </label>
    </MenuButton>
  );
}
