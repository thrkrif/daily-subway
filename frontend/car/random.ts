/** 같은 값을 넣으면 언제나 같은 0 이상 1 미만의 수가 나온다. 모두에게 같은 모습으로 보여야 하는 것에 쓴다. */
export function hash(key: number, salt = 0): number {
  let h = Math.imul(key | 0, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

/** 글자를 `hash` 에 넣을 수로 바꾼다. */
export function hashText(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return h;
}
