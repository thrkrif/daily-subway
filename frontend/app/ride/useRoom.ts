import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { ChatLine } from "@/api/chat";
import type { Cabin } from "@/car/cabin";
import { carNumberAt, toWorldX } from "@/car/layout";
import type { ServerClock } from "@/car/serverClock";
import { connectRoom, type LiveConnection, type LiveStatus } from "@/live/connection";
import { toRider, type Move, type Passenger, type ServerMessage } from "@/live/messages";
import { createReporter } from "@/live/reporter";

/** 내 움직임을 살피는 주기. 서버는 1초에 20개까지 받는다(API 5장) */
const REPORT_MS = 100;

/** 나를 뺀 승객 */
export type Person = {
  id: string;
  /** 비회원이면 null */
  publicId: string | null;
  name: string;
  carNumber: number;
  /** 창밖을 보는 중 */
  watching: boolean;
};

type Options = {
  room: string;
  /** 속도를 재는 화면에서는 혼자 탄다 */
  alone: boolean;
  cabin: RefObject<Cabin | null>;
  clock: ServerClock;
  /** 내가 창밖을 보는 중 */
  watching: boolean;
  /** 탔다. 다시 연결했을 때도 부른다 */
  onAboard(): void;
  onChat(line: ChatLine, passengerId: string | null): void;
  /** 하루가 끝나 지난 채팅이 지워졌다 */
  onChatCleared(): void;
};

/** 방에 타서 다른 승객을 객차에 태우고, 내 움직임을 알린다 */
export function useRoom({ room, alone, cabin, clock, watching, onAboard, onChat, onChatCleared }: Options) {
  const live = useRef<LiveConnection>(null);
  const watchingNow = useRef(watching);
  const [status, setStatus] = useState<LiveStatus | "connecting">("connecting");
  const [myId, setMyId] = useState<string | null>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [people, setPeople] = useState<readonly Person[]>([]);

  useEffect(() => {
    if (alone) return;
    let myId: string | null = null;
    const reporter = createReporter((message) => live.current?.send(message));
    const others = <T extends { passengerId: string }>(list: T[]) => list.filter(({ passengerId }) => passengerId !== myId);

    function board(message: ServerMessage & { type: "welcome" }) {
      const car = cabin.current;
      const me = message.passengers.find(({ passengerId }) => passengerId === message.passengerId);
      if (!car || !me) return;
      clock.sync(message.serverTime);
      if (myId === null) {
        // 처음 탔거나 새로 고쳤다. 서버가 아는 자리에서 시작한다
        const known = toRider(me);
        car.enter(known);
        reporter.reset(known);
      } else {
        // 끊긴 동안에도 걸을 수 있었으므로 내 화면의 자리를 다시 알린다
        const { x, z, facing } = car.figures[0];
        if (myId !== me.passengerId) car.enter({ id: me.passengerId, x, z, facing, seat: car.seat });
        reporter.reset();
      }
      myId = me.passengerId;
      // 끊긴 동안 바뀌었거나, 창밖을 보다가 새로 고쳤다
      if (me.watching !== watchingNow.current) live.current?.send({ type: "watch", on: watchingNow.current });
      const rest = others(message.passengers);
      car.setRiders(rest.map(toRider));
      setMyId(myId);
      setMyName(me.name);
      setPeople(rest.map(toPerson));
      onAboard();
    }

    function receive(message: ServerMessage) {
      const car = cabin.current;
      if (!car) return;
      switch (message.type) {
        case "welcome":
          return board(message);
        case "joined":
          car.placeRider(toRider(message.passenger));
          return setPeople((now) => [...now.filter(({ id }) => id !== message.passenger.passengerId), toPerson(message.passenger)]);
        case "left":
          car.removeRider(message.passengerId);
          return setPeople((now) => now.filter(({ id }) => id !== message.passengerId));
        case "moves": {
          const moves = others(message.items);
          moves.forEach((move) => car.placeRider(toRider(move)));
          return setPeople((now) => moveCars(now, moves));
        }
        case "watching":
          return setPeople((now) => now.map((person) => (person.id === message.passengerId ? { ...person, watching: message.on } : person)));
        case "renamed":
          if (message.passengerId === myId) return setMyName(message.name);
          return setPeople((now) => now.map((person) => (person.id === message.passengerId ? { ...person, name: message.name } : person)));
        case "chat": {
          const { id, publicId, name, content, sentAt, passengerId } = message;
          return onChat({ id, publicId, name, content, sentAt }, passengerId);
        }
        case "chatCleared":
          return onChatCleared();
        case "seatTaken":
          return car.refuseSeat(message.seat);
      }
    }

    const connection = connectRoom({ room, onMessage: receive, onStatus: setStatus });
    live.current = connection;
    const timer = setInterval(() => {
      const car = cabin.current;
      if (car && myId !== null) reporter.report({ ...car.figures[0], seat: car.seat });
    }, REPORT_MS);
    return () => {
      clearInterval(timer);
      connection.leave();
      live.current = null;
    };
  }, [room, alone, cabin, clock, onAboard, onChat, onChatCleared]);

  useEffect(() => {
    if (watchingNow.current === watching) return;
    watchingNow.current = watching;
    live.current?.send({ type: "watch", on: watching });
  }, [watching]);

  const leave = useCallback(() => live.current?.leave(), []);
  return { status, myId, myName, people, leave };
}

/** 연결 통로에 있으면 몇 호차인지 정하지 않는다 */
const carOf = ({ x }: Pick<Move, "x">) => carNumberAt(toWorldX(x));
const toPerson = (passenger: Passenger): Person => ({
  id: passenger.passengerId,
  publicId: passenger.publicId,
  name: passenger.name,
  carNumber: carOf(passenger) ?? 1,
  watching: passenger.watching,
});

/** 칸을 옮긴 사람이 없으면 받은 배열을 그대로 돌려줘 화면을 다시 그리지 않는다 */
function moveCars(people: readonly Person[], moves: readonly Move[]): readonly Person[] {
  const cars = new Map(moves.map((move) => [move.passengerId, carOf(move)]));
  const changed = (person: Person) => (cars.get(person.id) ?? person.carNumber) !== person.carNumber;
  return people.some(changed) ? people.map((person) => (changed(person) ? { ...person, carNumber: cars.get(person.id)! } : person)) : people;
}
