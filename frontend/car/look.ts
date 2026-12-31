import { hash, hashText } from "./random";

export type HairStyle = "short" | "long" | "cap";

export type Look = {
  skin: string;
  /** 머리 색. 모자를 쓰면 모자 색 */
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  pants: string;
  /** 가방 색. 없으면 메지 않는다 */
  bag?: string;
};

const SKINS = ["#efc9a4", "#e4b48c", "#f3d5b7"];
const HAIRS = ["#221d1a", "#8d6a45", "#4e3426", "#2b2522", "#a9adb3"];
const CAPS = ["#2f4a7a", "#8c3b36", "#3d6b4f"];
const SHIRTS = ["#4a5f9c", "#e7e1d3", "#6c9a78", "#c7a56a", "#b5677a", "#5f6b78", "#d98a4a"];
const PANTS = ["#3a4a63", "#33302d", "#7c8793", "#5b4b3d"];
const STYLES: HairStyle[] = ["short", "long", "short", "cap", "long"];

/** 승객의 모습은 번호로만 정한다(API 5.2). */
export function lookOf(passengerId: string): Look {
  const key = hashText(passengerId);
  const pick = <T>(list: T[], salt: number) => list[Math.floor(hash(key, salt) * list.length)];
  const hairStyle = pick(STYLES, 4);
  const pants = pick(PANTS, 3);
  return {
    skin: pick(SKINS, 0),
    hair: hairStyle === "cap" ? pick(CAPS, 1) : pick(HAIRS, 1),
    hairStyle,
    shirt: pick(SHIRTS, 2),
    pants,
    bag: hash(key, 5) < 0.3 ? pants : undefined,
  };
}

/** 내 캐릭터. 시험판과 같은 모습이라 다른 승객 사이에서 알아볼 수 있다 */
export const MY_LOOK: Look = { skin: "#efc9a4", hair: "#3b2a20", hairStyle: "short", shirt: "#c2512c", pants: "#27313d", bag: "#34573a" };
