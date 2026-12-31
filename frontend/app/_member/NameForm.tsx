import { useId, useState, type FormEvent } from "react";
import ui from "@/app/_ui/ui.module.css";
import styles from "./member.module.css";
import { lengthOf, reasonOf } from "./reasons";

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
    const length = lengthOf(name);
    if (length < 1 || length > MAX_LENGTH) {
      setError(`이름은 1자에서 ${MAX_LENGTH}자까지 쓸 수 있어요`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(name);
    } catch (e) {
      setError(reasonOf(e, "저장하지 못했어요. 잠시 뒤에 다시 해 주세요"));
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
