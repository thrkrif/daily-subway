import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Figure } from "./figure";
import type { InsideMaterials } from "./insideMaterial";
import { merge, Parts } from "./parts";
import { hash, hashText } from "./random";
import { buildContactShadow, createSoftShadowMaterial } from "./softShadow";

export type Passengers = {
  group: THREE.Group;
  setFigures(figures: readonly Figure[]): void;
  /** 자세를 다시 계산한다. `figures` 의 값을 바꾼 뒤 프레임마다 부른다. `isShown` 인 승객만 그린다 */
  pose(time: number, isShown: (figure: Figure) => boolean): void;
};

type PartName = "skull" | "face" | "short" | "long" | "cap" | "torso" | "bag" | "arm" | "hand" | "thigh" | "shin" | "shoe";
const PAIRED: PartName[] = ["arm", "hand", "thigh", "shin", "shoe"];
const NO_SHADOW: PartName[] = ["face", "hand", "shoe"];
const SHOES = "#f1f1ee";
/** 승객과 바닥에 진 그림자를 함께 감싸는 공. 그림자는 해의 반대쪽(x, z 가 커지는 쪽)으로 진다(`light.ts`) */
const REACH = { x: 0.4, y: 0.7, z: 0.85, radius: 1.8 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 화면에 들어오는 승객인지. 휴대폰에는 객차의 일부만 보여, 나머지를 빼면 그릴 것이 크게 준다 */
export function inSight(camera: THREE.Camera): (figure: Figure) => boolean {
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const sphere = new THREE.Sphere(undefined, REACH.radius);
  return ({ x, z }) => {
    sphere.center.set(x + REACH.x, REACH.y, z + REACH.z);
    return frustum.intersectsSphere(sphere);
  };
}

/** 승객을 몸의 부분마다 한 번에 모두 그린다. 승객이 늘어도 그리는 횟수는 그대로다(ARCHITECTURE 4.5). */
export function createPassengers(inside: InsideMaterials): Passengers {
  const group = new THREE.Group();
  const geometries = buildBody();
  const names = Object.keys(geometries) as PartName[];
  const rig = createRig();
  const zero = () => Object.fromEntries(names.map((name) => [name, 0])) as Record<PartName, number>;
  let figures: readonly Figure[] = [];
  let sways = new Map<string, number>();
  /** 색을 칠해 둔 승객. 그리는 차례가 바뀌면 다시 칠한다 */
  let painted: readonly Figure[] = [];
  let capacity = 32;
  let meshes = allocate();
  const contactGeometry = buildContactShadow(), contactMaterial = createSoftShadowMaterial();
  let contacts = allocateContacts();

  function allocateContacts() {
    const mesh = new THREE.InstancedMesh(contactGeometry, contactMaterial, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }

  function allocate() {
    group.clear();
    return Object.fromEntries(
      names.map((name) => {
        const count = capacity * (PAIRED.includes(name) ? 2 : 1);
        const mesh: THREE.InstancedMesh = new THREE.InstancedMesh(geometries[name], name === "face" ? inside.painted : inside.plain, count);
        mesh.name = name;
        mesh.castShadow = !NO_SHADOW.includes(name);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        group.add(mesh);
        return [name, mesh];
      }),
    ) as Record<PartName, THREE.InstancedMesh>;
  }

  function paint(shown: readonly Figure[]) {
    painted = shown;
    const used = zero();
    const color = new THREE.Color();
    const add = (name: PartName, value: string) => meshes[name].setColorAt(used[name]++, color.set(value));
    for (const { look } of shown) {
      add("skull", look.skin);
      used.face++;
      add(look.hairStyle, look.hair);
      add("torso", look.shirt);
      if (look.bag) add("bag", look.bag);
      for (let i = 0; i < 2; i++) {
        add("arm", look.shirt);
        add("hand", look.skin);
        add("thigh", look.pants);
        add("shin", look.pants);
        add("shoe", SHOES);
      }
    }
    contacts.count = shown.length;
    for (const name of names) {
      const mesh = meshes[name];
      mesh.count = used[name];
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    group,
    setFigures(next) {
      figures = next;
      sways = new Map(next.map(({ id }) => [id, hash(hashText(id), 8) * 6]));
      if (next.length > capacity) {
        capacity = next.length * 2;
        for (const mesh of [...Object.values(meshes), contacts]) mesh.dispose();
        meshes = allocate();
        contacts = allocateContacts();
        painted = [];
      }
    },
    pose(time, isShown) {
      const shown = figures.filter(isShown);
      if (shown.length !== painted.length || shown.some((figure, i) => figure !== painted[i])) paint(shown);
      const used = zero();
      const put = (name: PartName, joint: THREE.Object3D) => meshes[name].setMatrixAt(used[name]++, joint.matrixWorld);
      shown.forEach((figure, i) => {
        poseRig(rig, figure, time, sways.get(figure.id) ?? 0);
        contacts.setMatrixAt(i, placeContact(figure));
        put("skull", rig.head);
        put("face", rig.head);
        put(figure.look.hairStyle, rig.head);
        put("torso", rig.torso);
        if (figure.look.bag) put("bag", rig.torso);
        for (let side = 0; side < 2; side++) {
          put("arm", rig.arms[side]);
          put("hand", rig.arms[side]);
          put("thigh", rig.thighs[side]);
          put("shin", rig.shins[side]);
          put("shoe", rig.shins[side]);
        }
      });
      for (const mesh of [...Object.values(meshes), contacts]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 앉으면 그림자가 방석 위로 올라간다 */
const CUSHION_TOP = 0.39;
const contact = new THREE.Matrix4();
function placeContact({ x, z, seated }: Figure) {
  const size = mix(1, 0.86, seated);
  return contact.makeScale(size, 1, size).setPosition(x, mix(0.014, CUSHION_TOP, seated), z);
}

type Rig = ReturnType<typeof createRig>;

/** 자세를 계산하는 뼈대. 하나를 모두가 돌려 쓴다 */
function createRig() {
  const joint = (parent: THREE.Object3D | null, x = 0, y = 0, z = 0) => {
    const object = new THREE.Object3D();
    object.position.set(x, y, z);
    parent?.add(object);
    return object;
  };
  const root = joint(null);
  const hip = joint(root, 0, 0.47);
  const torso = joint(hip);
  const thighs = [-1, 1].map((s) => joint(hip, s * 0.088));
  return {
    root,
    hip,
    torso,
    head: joint(torso, 0, 0.62),
    arms: [-1, 1].map((s) => joint(torso, s * 0.205, 0.33)),
    thighs,
    shins: thighs.map((thigh) => joint(thigh, 0, -0.21)),
  };
}

function poseRig(rig: Rig, { x, z, facing, seated, walking, stride }: Figure, time: number, sway: number) {
  const swing = Math.sin(stride) * 0.62 * walking;
  const standing = 1 - seated;
  rig.root.position.set(x, 0, z);
  rig.root.rotation.y = facing;
  rig.hip.position.y = mix(0.465, 0.455, seated) + Math.abs(Math.sin(stride)) * 0.035 * walking;
  rig.hip.rotation.z = Math.sin(time * 1.1 + sway) * 0.012 * standing;
  rig.torso.rotation.x = 0.07 * walking - 0.05 * seated;
  rig.torso.scale.y = 1 + Math.sin(time * 1.6 + sway) * 0.008;
  rig.head.rotation.x = -0.03 * walking;
  rig.head.rotation.y = Math.sin(time * 0.35 + sway) * 0.28 * (1 - walking);
  [-1, 1].forEach((side, i) => {
    rig.thighs[i].rotation.x = side * swing * standing - 1.5 * seated;
    rig.shins[i].rotation.x = Math.max(0, -side * Math.sin(stride + 0.6)) * 0.8 * walking * standing + 1.45 * seated;
    rig.arms[i].rotation.x = -side * swing * 0.9 - 0.75 * seated;
    rig.arms[i].rotation.z = side * mix(0.13, -0.1, seated);
  });
  rig.root.updateMatrixWorld(true);
}

function buildBody(): Record<PartName, THREE.BufferGeometry> {
  /** 색을 승객마다 따로 입히는 부분 */
  const plain = (...geometries: THREE.BufferGeometry[]) => merge(geometries).deleteAttribute("uv");
  const limb = (radius: number, length: number) => new THREE.CapsuleGeometry(radius, length, 2, 8).translate(0, -length / 2, 0);
  const dome = () => new THREE.SphereGeometry(0.292, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.53).rotateX(-0.5);
  const ear = (side: number) => new THREE.SphereGeometry(0.052, 7, 5).translate(side * 0.262, -0.02, -0.01);

  const face = new Parts();
  for (const side of [-1, 1]) {
    face.add(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1.35, 0.55).translate(side * 0.098, 0, 0.243), "#2a211c");
    face.add(new THREE.SphereGeometry(0.04, 8, 5).scale(1, 0.62, 0.4).translate(side * 0.158, -0.075, 0.2), "#e9998a");
  }
  face.add(new THREE.TorusGeometry(0.03, 0.008, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, -0.078, 0.245), "#a35a4a");

  return {
    skull: plain(new THREE.SphereGeometry(0.27, 18, 12).scale(1, 0.94, 0.95), ear(-1), ear(1)),
    face: face.build(),
    short: plain(dome(), new THREE.SphereGeometry(0.12, 12, 8).scale(1.5, 0.55, 0.6).translate(0.05, 0.165, 0.17)),
    long: plain(
      dome(),
      new RoundedBoxGeometry(0.5, 0.42, 0.2, 2, 0.09).translate(0, -0.13, -0.17),
      new THREE.SphereGeometry(0.13, 12, 8).scale(1.6, 0.5, 0.55).translate(-0.05, 0.17, 0.165),
    ),
    cap: plain(
      new THREE.SphereGeometry(0.298, 18, 7, 0, Math.PI * 2, 0, Math.PI * 0.46),
      new THREE.CylinderGeometry(0.19, 0.19, 0.022, 18).scale(1, 1, 0.95).translate(0, 0.055, 0.22),
    ),
    torso: plain(new RoundedBoxGeometry(0.36, 0.42, 0.25, 2, 0.1).translate(0, 0.2, 0)),
    bag: plain(new RoundedBoxGeometry(0.28, 0.32, 0.15, 2, 0.06).translate(0, 0.22, -0.185)),
    arm: plain(limb(0.058, 0.2)),
    hand: plain(new THREE.SphereGeometry(0.056, 8, 6).translate(0, -0.27, 0)),
    thigh: plain(limb(0.082, 0.2)),
    shin: plain(limb(0.07, 0.15)),
    shoe: plain(new RoundedBoxGeometry(0.135, 0.085, 0.215, 2, 0.038).translate(0, -0.2, 0.03)),
  };
}
