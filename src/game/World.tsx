"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, PerspectiveCamera, Text } from "@react-three/drei";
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
    const studio = screen === "title" || screen === "hub" || screen === "spin" || screen === "round" || screen === "final";
    const goal =
      screen === "dash" || screen === "hurdles"
        ? { x: look[0] * 0.35 + 1.5, y: 5.6, z: 12.5, fov: 42 }
        : screen === "lift"
          ? { x: 0, y: 4.4, z: 8.5, fov: 42 }
          : screen === "put" || screen === "javelin" || screen === "hammer"
            ? { x: 3.2, y: 6.2, z: 16, fov: 42 }
            : screen === "longjump"
              ? { x: look[0] * 0.3, y: 5.4, z: 12, fov: 42 }
              : screen === "highjump"
                ? { x: 0.6, y: 4.6, z: 10, fov: 42 }
                : screen === "archery"
                  ? { x: 1.2, y: 5.5, z: 15.2, fov: 50 }
                  : screen === "vault"
                    ? { x: 1.5, y: 5.5, z: 13, fov: 42 }
                    : studio
                      ? { x: 0, y: 3.15, z: 11.4, fov: 42 }
                      : { x: 0.4, y: 5.2, z: 10.5, fov: 42 };
    c.position.x += (goal.x - c.position.x) * Math.min(1, dt * 3);
    c.position.y += (goal.y - c.position.y) * Math.min(1, dt * 3);
    c.position.z += (goal.z - c.position.z) * Math.min(1, dt * 3);
    c.fov += (goal.fov - c.fov) * Math.min(1, dt * 3);
    c.updateProjectionMatrix();
    c.lookAt(look[0], look[1], look[2]);
  });
  return <PerspectiveCamera ref={cam} makeDefault fov={42} position={[0, 5.4, 11]} />;
}

function wheelCaption(label: string) {
  if (label === "HOUSE WINS") return "BUST";
  if (label === "YEET LIFT") return "LIFT";
  if (label === "SHOT PUT") return "PUT";
  if (label === "LONG JUMP") return "LONG";
  if (label === "HIGH JUMP") return "HIGH";
  if (label === "POLE VAULT") return "VAULT";
  if (label === "100m DASH") return "DASH";
  return label.replace("100m ", "");
}

function PrizeWheel({ rot, slices }: { rot: number; slices: Slice[] }) {
  const g = useRef<Group>(null);
  const flap = useRef<Group>(null);
  const vel = useRef(0);
  const n = Math.max(1, slices.length);
  const R = 3.22;
  const step = (Math.PI * 2) / n;

  useFrame((_, dt) => {
    if (!g.current) return;
    const target = (rot * Math.PI) / 180;
    const cur = g.current.rotation.z;
    const next = cur + (target - cur) * Math.min(1, dt * 1.35);
    vel.current = (next - cur) / Math.max(0.001, dt);
    g.current.rotation.z = next;
    if (flap.current) {
      const peg = Math.abs(Math.sin(next * n));
      const kick = Math.min(0.38, Math.abs(vel.current) * 0.03) * peg;
      flap.current.rotation.z = -kick;
    }
  });

  return (
    <group position={[0, 3.28, -1.55]}>
      <mesh position={[0, -1.7, -0.55]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 3.4, 12]} />
        <meshStandardMaterial color="#78716c" metalness={0.45} roughness={0.4} />
      </mesh>

      <group ref={g}>
        {slices.map((s, i) => {
          const start = Math.PI / 2 + i * step;
          const mid = start + step / 2;
          return (
            <group key={s.id}>
              <mesh position={[0, 0, 0.04]}>
                <circleGeometry args={[R, 48, start - 0.003, step + 0.006]} />
                <meshStandardMaterial color={s.color} metalness={0.08} roughness={0.45} />
              </mesh>
              <Text
                position={[Math.cos(mid) * R * 0.62, Math.sin(mid) * R * 0.62, 0.08]}
                rotation={[0, 0, Math.cos(mid) < 0 ? mid + Math.PI : mid]}
                fontSize={0.17}
                color="#111827"
                outlineWidth={0.008}
                outlineColor="#fffbeb"
                anchorX="center"
                anchorY="middle"
                maxWidth={1.35}
                textAlign="center"
              >
                {wheelCaption(s.label)}
              </Text>
              <mesh position={[Math.cos(start) * (R - 0.04), Math.sin(start) * (R - 0.04), 0.1]}>
                <sphereGeometry args={[0.07, 10, 8]} />
                <meshStandardMaterial color="#fde68a" metalness={0.7} roughness={0.25} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0, 0.07]}>
          <circleGeometry args={[0.42, 28]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>

      <mesh position={[0, 0, 0.05]}>
        <torusGeometry args={[R + 0.04, 0.08, 10, 64]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.18} />
      </mesh>

      <group ref={flap} position={[0, R + 0.22, 0.14]}>
        <mesh rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.16, 0.42, 16]} />
          <meshStandardMaterial color="#e11d48" metalness={0.25} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function CasinoFloor() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[36, 22]} />
        <meshStandardMaterial color="#1e1033" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 1.2]} receiveShadow>
        <circleGeometry args={[4.4, 48]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <spotLight position={[0, 9.5, 5]} angle={0.42} penumbra={0.55} intensity={2.4} color="#fff4cc" />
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
            : screen === "vault"
              ? [2.5, 1.55, 0]
              : screen === "archery"
                ? [1.6, 1.45, 0]
                : hub
                  ? [0, 2.85, -1.15]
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
          <LowPolyRobot color={p1.color} pose={poses[0]} position={[-4.35, 0, 2.35]} facing={0.35} name={p1.name} />
          <LowPolyRobot color={p2.color} pose={poses[1]} position={[4.35, 0, 2.35]} facing={-0.35} name={p2.name} />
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
            released={!!thrown[0]}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-6.2, 0, 1.1]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
            released={!!thrown[1]}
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
          <ArcheryRange loosed={[!!thrown[0], !!thrown[1]]} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-6, 0, -1.2]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={charge[0] ?? 0}
            released={!!thrown[0]}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-6, 0, 1.2]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
            released={!!thrown[1]}
          />
        </>
      )}

      {screen === "vault" && (
        <>
          <VaultRunway bar={Math.min(2.15, 1.42 + Math.max(charge[0] ?? 0, charge[1] ?? 0) * 0.01)} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[0.2, 0, -0.85]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={charge[0] ?? 0}
            jumpPower={Math.max(1.2, dist[0] ?? 2)}
            jumpTravel={5.8}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[0.2, 0, 0.85]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={charge[1] ?? 0}
            jumpPower={Math.max(1.2, dist[1] ?? 2)}
            jumpTravel={5.8}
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
        <fog attach="fog" args={[sky, 32, 72]} />
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
