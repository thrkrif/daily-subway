import * as THREE from "three";
import { expect, test } from "vitest";
import type { Figure } from "./figure";
import { createInsideMaterials } from "./insideMaterial";
import { lookOf } from "./look";
import { createPassengers, inSight } from "./passengers";

const figure = (id: string, x: number): Figure => ({ id, look: { ...lookOf(id), hairStyle: "short" }, x, z: 0, facing: 0, seated: 0, walking: 0, stride: 0 });
const people = [figure("a", -10), figure("b", 0), figure("c", 10)];

test("보이는 승객만 그리고, 셔츠 색은 그 승객을 따라간다", () => {
  const passengers = createPassengers(createInsideMaterials());
  passengers.setFigures(people);
  /** 몸통마다 그 자리와 색 */
  const torsos = () => {
    const mesh = passengers.group.children.find((child) => child.name === "torso") as THREE.InstancedMesh;
    return Array.from({ length: mesh.count }, (_, i) => {
      const matrix = new THREE.Matrix4(), color = new THREE.Color();
      mesh.getMatrixAt(i, matrix);
      mesh.getColorAt(i, color);
      return [Math.round(matrix.elements[12]), `#${color.getHexString()}`];
    });
  };
  const expected = (list: Figure[]) => list.map(({ x, look }) => [x, look.shirt]);

  passengers.pose(0, () => true);
  expect(torsos()).toEqual(expected(people));
  passengers.pose(0, ({ id }) => id !== "a");
  expect(torsos()).toEqual(expected(people.slice(1)));
  passengers.pose(0, () => true);
  expect(torsos()).toEqual(expected(people));
});

test("화면 밖의 승객은 뺀다. 그림자가 화면에 걸리는 승객은 남긴다", () => {
  const camera = new THREE.PerspectiveCamera(39, 0.5, 0.1, 700);
  camera.position.set(0, 5, 12);
  camera.lookAt(0, 0.7, 0);
  const seen = inSight(camera);

  expect(people.filter(seen).map(({ id }) => id)).toEqual(["b"]);
  expect(seen(figure("그림자", -3.4))).toBe(true);
});
