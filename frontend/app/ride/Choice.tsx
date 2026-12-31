import { useId } from "react";

type Props<T> = {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange(value: T): void;
};

/** 여럿 가운데 하나를 고르는 칸 */
export function Choice<T extends string | number>({ legend, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
