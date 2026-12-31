import { useId, useState, type FormEvent } from "react";
import { ApiError } from "@/api/request";
import ui from "@/app/_ui/ui.module.css";
import styles from "./member.module.css";

/** PRD P-02 */
const MAX_LENGTH = 10;

type Props = {
  label: string;
  submit: string;
  current: string | null;
  onSave(name: string): Promise<void>;
};

export function NameForm({ label, submit, current, onSave }: Props) {
  const id = useId();
  const [name, setName] = useState(current ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    // 이모지도 한 글자로 센다. 서버와 같다
    const length = [...name.trim()].length;
    if (length < 1 || length > MAX_LENGTH) {
      setError(`이름은 1자에서 ${MAX_LENGTH}자까지 쓸 수 있어요`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(name);
    } catch (e) {
      setError(reasonOf(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.nameForm} onSubmit={save} noValidate>
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          id={id}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          aria-invalid={error !== null}
          aria-describedby={`${id}-error`}
        />
        <button type="submit" className={`${ui.button} ${ui.ink}`}>{submit}</button>
      </div>
      <p id={`${id}-error`} role="status">{error}</p>
    </form>
  );
}

function reasonOf(error: unknown): string {
  switch (error instanceof ApiError ? error.code : null) {
    case "VALIDATION_FAILED":
      return "쓸 수 없는 글자가 들어 있어요";
    case "UNAUTHENTICATED":
      return "로그인이 끝났어요. 첫 화면에서 다시 로그인해 주세요";
    default:
      return "저장하지 못했어요. 잠시 뒤에 다시 해 주세요";
  }
}
