"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, PerspectiveCamera } from "@react-three/drei";
import { useRef } from "react";
import type { Group, PerspectiveCamera as Cam } from "three";
import type { Slice } from "./casino";
import { LowPolyRobot } from "./LowPolyRobot";
import {
  ArcheryRange,
  HammerCage,
  HighJumpMats,
  JavelinField,
  LiftStage,
  LongJumpPit,
  PutField,
  ShotBall,
  Track,
  VaultRunway,
  putLandX,
} from "./Stages";
import type { EventId } from "./events";
import type { Pose, Screen } from "./types";
import { isSport } from "./types";

type WorldProps = {
  screen: Screen;
  slices: Slice[];
  wheelRot: number;
  poses: [Pose, Pose];
  dashPos: [number, number] | number[];
  dashSpd?: [number, number] | number[];
  charge: [number, number] | number[];
  dist?: [number, number] | number[];
  thrown?: [boolean, boolean] | boolean[];
  p1: { name: string; color: string };
  p2: { name: string; color: string };
};

const SPORT_SKY = {
  dash: "#082f16",
  hurdles: "#052e16",
  lift: "#0b1026",
  put: "#1c140c",
  javelin: "#063d1a",
  longjump: "#14532d",
  highjump: "#0c4a6e",
  hammer: "#18181b",
  archery: "#0f3d24",
  vault: "#020617",
} as const satisfies Record<EventId, string>;

const SKY: Partial<Record<Screen, string>> = {
  title: "#12081a",
  hub: "#12081a",
  spin: "#12081a",
  round: "#12081a",
  final: "#12081a",
  ...SPORT_SKY,
};

function CameraRig({ screen, look }: { screen: Screen; look: [number, number, number] }) {
  const cam = useRef<Cam>(null);
  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    const goal =
      screen === "dash" || screen === "hurdles"
        ? { x: look[0] * 0.35 + 1.5, y: 5.6, z: 12.5 }
        : screen === "lift"
          ? { x: 0, y: 4.4, z: 8.5 }
          : screen === "put" || screen === "javelin" || screen === "hammer"
            ? { x: 3.2, y: 6.2, z: 16 }
            : screen === "longjump"
              ? { x: look[0] * 0.3, y: 5.4, z: 12 }
              : screen === "highjump"
                ? { x: 0.6, y: 4.6, z: 10 }
                : screen === "archery"
                  ? { x: 1, y: 5.2, z: 14 }
                  : screen === "vault"
                    ? { x: 1.5, y: 5.5, z: 13 }
                    : { x: 0.4, y: 5.2, z: 10.5 };
    c.position.x += (goal.x - c.position.x) * Math.min(1, dt * 3);
    c.position.y += (goal.y - c.position.y) * Math.min(1, dt * 3);
    c.position.z += (goal.z - c.position.z) * Math.min(1, dt * 3);
    c.lookAt(look[0], look[1], look[2]);
  });
  return <PerspectiveCamera ref={cam} makeDefault fov={42} position={[0, 5.4, 11]} />;
}

function PrizeWheel({ rot, slices }: { rot: number; slices: Slice[] }) {
  const g = useRef<Group>(null);
  const n = Math.max(1, slices.length);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = (rot * Math.PI) / 180;
    const cur = g.current.rotation.z;
    g.current.rotation.z += (target - cur) * Math.min(1, dt * 2.2);
  });
  return (
    <group position={[0, 2.35, -1.4]}>
      <mesh position={[0, 0, -0.2]} castShadow>
        <boxGeometry args={[0.18, 2.4, 0.18]} />
        <meshStandardMaterial color="#92400e" />
      </mesh>
      <group ref={g} rotation={[Math.PI / 2, 0, 0]}>
        {slices.map((s, i) => (
          <mesh key={s.id} rotation={[0, 0, (i / n) * Math.PI * 2]} castShadow>
            <cylinderGeometry args={[2.05, 2.05, 0.28, 16, 1, false, 0, (Math.PI * 2) / n]} />
            <meshStandardMaterial color={s.color} metalness={0.2} roughness={0.45} />
          </mesh>
        ))}
        <mesh>
          <cylinderGeometry args={[0.28, 0.28, 0.34, 12]} />
          <meshStandardMaterial color="#fff7ed" metalness={0.6} />
        </mesh>
      </group>
      <mesh position={[0, 2.15, 0.05]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.16, 0.38, 3]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
    </group>
  );
}

function CasinoFloor() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#3b0764" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[5.2, 32]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      <mesh position={[-5.5, 1.6, -3]} castShadow>
        <boxGeometry args={[1.2, 3.2, 1.2]} />
        <meshStandardMaterial color="#7c2d12" />
      </mesh>
      <mesh position={[5.5, 1.6, -3]} castShadow>
        <boxGeometry args={[1.2, 3.2, 1.2]} />
        <meshStandardMaterial color="#7c2d12" />
      </mesh>
    </>
  );
}

function laneX(pos: number) {
  return ((pos ?? 0) / 100) * 20 - 10;
}

function Scene({
  screen,
  slices,
  wheelRot,
  poses,
  dashPos,
  dashSpd = [0, 0],
  charge,
  dist = [0, 0],
  thrown = [false, false],
  p1,
  p2,
}: WorldProps) {
  const p0 = laneX(dashPos[0] ?? 0);
  const p1x = laneX(dashPos[1] ?? 0);
  const hub = !isSport(screen);
  const throwEvent = screen === "put" || screen === "javelin" || screen === "hammer";
  const look: [number, number, number] =
    screen === "dash" || screen === "hurdles"
      ? [(p0 + p1x) / 2, 1.1, 0]
      : throwEvent
        ? [
            thrown[0] || thrown[1]
              ? (putLandX(dist[0] ?? 0) + putLandX(dist[1] ?? 0)) / 2
              : -1.5,
            1.2,
            0,
          ]
        : screen === "longjump"
          ? [((p0 + p1x) / 2 + 2) * 0.7, 1.1, 0]
          : screen === "highjump"
            ? [-0.4, 1.7, 0]
            : [0, 1.25, 0];

  const throwShape = screen === "javelin" ? "spear" : screen === "hammer" ? "hammer" : "ball";

  return (
    <>
      <CameraRig screen={screen} look={look} />
      <hemisphereLight args={["#fde68a", "#1e1b4b", 0.55]} />
      <directionalLight position={[8, 12, 6]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
      <ambientLight intensity={0.25} />

      {hub && (
        <>
          <CasinoFloor />
          <PrizeWheel rot={wheelRot} slices={slices} />
          <LowPolyRobot color={p1.color} pose={poses[0]} position={[-2.3, 0, 2.2]} facing={0.25} name={p1.name} />
          <LowPolyRobot color={p2.color} pose={poses[1]} position={[2.3, 0, 2.2]} facing={-0.25} name={p2.name} />
        </>
      )}

      {(screen === "dash" || screen === "hurdles") && (
        <>
          <Track hurdles={screen === "hurdles"} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[p0, 0, -0.9]}
            facing={Math.PI / 2}
            name={p1.name}
            speed={dashSpd[0] ?? 0}
            jumpTravel={0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[p1x, 0, 0.9]}
            facing={Math.PI / 2}
            name={p2.name}
            speed={dashSpd[1] ?? 0}
            jumpTravel={0}
          />
        </>
      )}

      {throwEvent && (
        <>
          {screen === "put" && <PutField />}
          {screen === "javelin" && <JavelinField />}
          {screen === "hammer" && <HammerCage />}
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-6.2, 0, -1.1]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={charge[0] ?? 0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-6.2, 0, 1.1]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
          />
          <ShotBall
            start={[-6.2, 0, -1.1]}
            dist={dist[0] ?? 0}
            thrown={!!thrown[0]}
            color="#f97316"
            label={p1.name}
            shape={throwShape}
          />
          <ShotBall
            start={[-6.2, 0, 1.1]}
            dist={dist[1] ?? 0}
            thrown={!!thrown[1]}
            color="#38bdf8"
            label={p2.name}
            shape={throwShape}
          />
        </>
      )}

      {screen === "lift" && (
        <>
          <LiftStage charge={charge as number[]} />
          <LowPolyRobot color={p1.color} pose={poses[0]} position={[-1.6, 0.3, 0]} name={p1.name} charge={charge[0] ?? 0} />
          <LowPolyRobot color={p2.color} pose={poses[1]} position={[1.6, 0.3, 0]} name={p2.name} charge={charge[1] ?? 0} />
        </>
      )}

      {screen === "longjump" && (
        <>
          <LongJumpPit />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[((dashPos[0] ?? 0) / 100) * 16 - 8, 0, -0.7]}
            facing={Math.PI / 2}
            name={p1.name}
            speed={dashSpd[0] ?? 0}
            jumpTravel={2.4}
            jumpPower={dist[0] ?? 2}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[((dashPos[1] ?? 0) / 100) * 16 - 8, 0, 0.7]}
            facing={Math.PI / 2}
            name={p2.name}
            speed={dashSpd[1] ?? 0}
            jumpTravel={2.4}
            jumpPower={dist[1] ?? 2}
          />
        </>
      )}

      {screen === "highjump" && (
        <>
          <HighJumpMats
            bar={1.72}
            fallen={poses.some((p) => p === "stumble") && !poses.some((p) => p === "jump")}
          />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-2.55, 0, -1.15]}
            facing={Math.PI / 2}
            name={p1.name}
            jumpPower={dist[0] ?? 2}
            jumpTravel={4.4}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-2.55, 0, 1.15]}
            facing={Math.PI / 2}
            name={p2.name}
            jumpPower={dist[1] ?? 2}
            jumpTravel={4.4}
          />
        </>
      )}

      {screen === "archery" && (
        <>
          <ArcheryRange />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-6, 0, -1.2]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={charge[0] ?? 0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-6, 0, 1.2]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
          />
        </>
      )}

      {screen === "vault" && (
        <>
          <VaultRunway bar={1.6 + Math.max(charge[0] ?? 0, charge[1] ?? 0) * 0.018} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-4.5, 0, -0.8]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={charge[0] ?? 0}
            jumpPower={dist[0] ?? 2}
            jumpTravel={3.4}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-4.5, 0, 0.8]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
            jumpPower={dist[1] ?? 2}
            jumpTravel={3.4}
          />
        </>
      )}

      <ContactShadows opacity={0.45} scale={22} blur={2.2} far={8} />
      <Environment preset="night" />
    </>
  );
}

export function World(props: WorldProps) {
  const sky = SKY[props.screen] ?? "#12081a";
  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas shadows gl={{ antialias: true }} style={{ width: "100%", height: "100%", display: "block" }}>
        <color attach="background" args={[sky]} />
        <fog attach="fog" args={[sky, 22, 55]} />
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
