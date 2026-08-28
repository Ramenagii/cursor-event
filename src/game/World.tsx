"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, PerspectiveCamera } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group, PerspectiveCamera as Cam } from "three";
import { SLICES } from "./casino";
import { LowPolyRobot } from "./LowPolyRobot";
import type { Pose, Screen } from "./types";

type WorldProps = {
  screen: Screen;
  wheelRot: number;
  poses: [Pose, Pose];
  dashPos: [number, number] | number[];
  dashSpd?: [number, number] | number[];
  liftCharge: [number, number] | number[];
  putCharge?: [number, number] | number[];
  putDist?: [number, number] | number[];
  putThrown?: [boolean, boolean] | boolean[];
  p1: { name: string; color: string };
  p2: { name: string; color: string };
};

function CameraRig({
  screen,
  look,
}: {
  screen: Screen;
  look: [number, number, number];
}) {
  const cam = useRef<Cam>(null);
  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    const goal =
      screen === "dash"
        ? { x: look[0] * 0.35 + 1.5, y: 5.6, z: 12.5 }
        : screen === "lift"
          ? { x: 0, y: 4.4, z: 8.5 }
          : screen === "put"
            ? { x: 2.5, y: 5.2, z: 13 }
            : { x: 0.4, y: 5.2, z: 10.5 };
    c.position.x += (goal.x - c.position.x) * Math.min(1, dt * 3);
    c.position.y += (goal.y - c.position.y) * Math.min(1, dt * 3);
    c.position.z += (goal.z - c.position.z) * Math.min(1, dt * 3);
    c.lookAt(look[0], look[1], look[2]);
  });
  return <PerspectiveCamera ref={cam} makeDefault fov={42} position={[0, 5.4, 11]} />;
}

function PrizeWheel({ rot }: { rot: number }) {
  const g = useRef<Group>(null);
  const n = SLICES.length;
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
        {SLICES.map((s, i) => (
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

function Track() {
  const marks = useMemo(() => Array.from({ length: 9 }, (_, i) => i), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 18]} />
        <meshStandardMaterial color="#14532d" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[24, 4.6]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
      {marks.map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-10 + i * 2.5, 0.03, 0]}>
          <planeGeometry args={[0.08, 4.6]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      <mesh position={[11.2, 0.9, 0]} castShadow>
        <boxGeometry args={[0.2, 1.8, 4.8]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
    </group>
  );
}

function LiftStage({ charge }: { charge: number[] }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 16]} />
        <meshStandardMaterial color="#1e1b4b" />
      </mesh>
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[8, 0.3, 4]} />
        <meshStandardMaterial color="#44403c" />
      </mesh>
      {[-1.6, 1.6].map((x, i) => (
        <mesh key={x} position={[x, 0.55 + (charge[i] ?? 0) * 0.018, 0.35]} castShadow>
          <boxGeometry args={[1.8, 0.08, 0.08]} />
          <meshStandardMaterial color="#a8a29e" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function ShotBall({
  start,
  dist,
  thrown,
  color,
}: {
  start: [number, number, number];
  dist: number;
  thrown: boolean;
  color: string;
}) {
  const mesh = useRef<Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    if (!mesh.current) return;
    if (!thrown) {
      t.current = 0;
      mesh.current.position.set(start[0] + 0.35, start[1] + 1.15, start[2]);
      return;
    }
    t.current = Math.min(1, t.current + dt * 1.15);
    const u = t.current;
    const meters = (dist / 100) * 14;
    const x = start[0] + 0.4 + meters * u;
    const y = start[1] + 1.2 + Math.sin(u * Math.PI) * (1.2 + dist * 0.012) * (dist < 12 ? 0.2 : 1);
    mesh.current.position.set(x, Math.max(0.18, y), start[2]);
  });
  return (
    <group ref={mesh}>
      <mesh castShadow>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color={color} metalness={0.7} roughness={0.25} />
      </mesh>
    </group>
  );
}

function PutField() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[36, 18]} />
        <meshStandardMaterial color="#3f2e1a" />
      </mesh>
      {[4, 8, 12].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[-5 + r * 0.15, 0.03, 0]}>
          <ringGeometry args={[r - 0.06, r, 48]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      <mesh position={[-6.2, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[1.1, 1.1, 0.12, 24]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
    </group>
  );
}

function Scene({
  screen,
  wheelRot,
  poses,
  dashPos,
  dashSpd = [0, 0],
  liftCharge,
  putCharge = [0, 0],
  putDist = [0, 0],
  putThrown = [false, false],
  p1,
  p2,
}: WorldProps) {
  const p0 = ((dashPos[0] ?? 0) / 100) * 20 - 10;
  const p1x = ((dashPos[1] ?? 0) / 100) * 20 - 10;
  const hub = screen === "title" || screen === "hub" || screen === "spin" || screen === "round" || screen === "final";
  const look: [number, number, number] =
    screen === "dash" ? [(p0 + p1x) / 2, 1.1, 0] : screen === "put" ? [2, 1.1, 0] : [0, 1.25, 0];

  return (
    <>
      <CameraRig screen={screen} look={look} />
      <hemisphereLight args={["#fde68a", "#1e1b4b", 0.55]} />
      <directionalLight position={[8, 12, 6]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
      <ambientLight intensity={0.25} />

      {hub && (
        <>
          <CasinoFloor />
          <PrizeWheel rot={wheelRot} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-2.3, 0, 2.2]}
            facing={0.25}
            name={p1.name}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[2.3, 0, 2.2]}
            facing={-0.25}
            name={p2.name}
          />
        </>
      )}

      {screen === "dash" && (
        <>
          <Track />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[p0, 0, -0.9]}
            facing={Math.PI / 2}
            name={p1.name}
            speed={dashSpd[0] ?? 0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[p1x, 0, 0.9]}
            facing={Math.PI / 2}
            name={p2.name}
            speed={dashSpd[1] ?? 0}
          />
        </>
      )}

      {screen === "put" && (
        <>
          <PutField />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-6.2, 0, -1.1]}
            facing={Math.PI / 2}
            name={p1.name}
            charge={putCharge[0] ?? 0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[-6.2, 0, 1.1]}
            facing={Math.PI / 2}
            name={p2.name}
            charge={putCharge[1] ?? 0}
          />
          <ShotBall
            start={[-6.2, 0, -1.1]}
            dist={putDist[0] ?? 0}
            thrown={!!putThrown[0]}
            color="#cbd5e1"
          />
          <ShotBall
            start={[-6.2, 0, 1.1]}
            dist={putDist[1] ?? 0}
            thrown={!!putThrown[1]}
            color="#e2e8f0"
          />
        </>
      )}

      {screen === "lift" && (
        <>
          <LiftStage charge={liftCharge as number[]} />
          <LowPolyRobot
            color={p1.color}
            pose={poses[0]}
            position={[-1.6, 0.3, 0]}
            name={p1.name}
            charge={liftCharge[0] ?? 0}
          />
          <LowPolyRobot
            color={p2.color}
            pose={poses[1]}
            position={[1.6, 0.3, 0]}
            name={p2.name}
            charge={liftCharge[1] ?? 0}
          />
        </>
      )}

      <ContactShadows opacity={0.45} scale={22} blur={2.2} far={8} />
      <Environment preset="night" />
    </>
  );
}

export function World(props: WorldProps) {
  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        shadows
        gl={{ antialias: true }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <color attach="background" args={["#12081a"]} />
        <fog attach="fog" args={["#12081a", 14, 38]} />
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
