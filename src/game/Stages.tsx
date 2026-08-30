"use client";

import { Html, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { HURDLE_MARKS } from "./sports";

export function Ground({ color, w = 40, d = 18 }: { color: string; w?: number; d?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export function Track({ hurdles = false }: { hurdles?: boolean }) {
  const marks = useMemo(() => Array.from({ length: 9 }, (_, i) => i), []);
  return (
    <group>
      <Ground color="#14532d" />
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
      {hurdles &&
        HURDLE_MARKS.map((m) => {
          const x = (m / 100) * 20 - 10;
          return (
            <group key={m} position={[x, 0, 0]}>
              {[-0.9, 0.9].map((z) => (
                <group key={z} position={[0, 0, z]}>
                  <mesh position={[0, 0.5, -0.52]} castShadow>
                    <boxGeometry args={[0.12, 1, 0.12]} />
                    <meshStandardMaterial color="#f8fafc" />
                  </mesh>
                  <mesh position={[0, 0.5, 0.52]} castShadow>
                    <boxGeometry args={[0.12, 1, 0.12]} />
                    <meshStandardMaterial color="#f8fafc" />
                  </mesh>
                  <mesh position={[0, 0.82, 0]} castShadow>
                    <boxGeometry args={[0.28, 0.12, 1.2]} />
                    <meshStandardMaterial color="#f97316" />
                  </mesh>
                </group>
              ))}
            </group>
          );
        })}
      <mesh position={[-12, 2.2, -7]} castShadow>
        <boxGeometry args={[4, 4.4, 0.4]} />
        <meshStandardMaterial color="#166534" />
      </mesh>
    </group>
  );
}

export function LiftStage({ charge }: { charge: number[] }) {
  return (
    <group>
      <Ground color="#1e1b4b" w={22} d={16} />
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[8, 0.3, 4]} />
        <meshStandardMaterial color="#44403c" />
      </mesh>
      {[-4.2, 4.2].map((x) => (
        <mesh key={x} position={[x, 1.4, -3]} castShadow>
          <boxGeometry args={[1.6, 2.8, 0.5]} />
          <meshStandardMaterial color="#312e81" />
        </mesh>
      ))}
      {[-1.6, 1.6].map((x, i) => (
        <mesh key={x} position={[x, 0.55 + (charge[i] ?? 0) * 0.018, 0.35]} castShadow>
          <boxGeometry args={[1.8, 0.08, 0.08]} />
          <meshStandardMaterial color="#a8a29e" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

export function putLandX(dist: number) {
  return -5.6 + (Math.max(dist, 4) / 100) * 16;
}

export function ShotBall({
  start,
  dist,
  thrown,
  color,
  label,
  shape = "ball",
}: {
  start: [number, number, number];
  dist: number;
  thrown: boolean;
  color: string;
  label: string;
  shape?: "ball" | "spear" | "hammer";
}) {
  const mesh = useRef<Group>(null);
  const t = useRef(0);
  const landX = putLandX(dist);
  useFrame((_, dt) => {
    if (!mesh.current) return;
    if (!thrown) {
      t.current = 0;
      mesh.current.position.set(start[0] + 0.55, start[1] + 1.25, start[2]);
      mesh.current.rotation.set(0, 0, shape === "spear" ? -0.4 : 0);
      mesh.current.visible = true;
      return;
    }
    t.current = Math.min(1, t.current + dt * 0.55);
    const u = t.current;
    const x = start[0] + 0.55 + (landX - start[0] - 0.55) * u;
    const arc = dist < 12 ? 0.35 : 2.4 + dist * 0.02;
    const y = 0.22 + Math.sin(u * Math.PI) * arc;
    mesh.current.position.set(x, y, start[2]);
    if (shape === "spear") mesh.current.rotation.z = -0.5 + u * 0.2;
    if (shape === "hammer") mesh.current.rotation.z = u * 12;
  });
  return (
    <group>
      <group ref={mesh}>
        {shape === "spear" ? (
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.05, 0.09, 1.8, 8]} />
            <meshStandardMaterial color={color} metalness={0.4} />
          </mesh>
        ) : shape === "hammer" ? (
          <group>
            <mesh>
              <sphereGeometry args={[0.28, 12, 12]} />
              <meshStandardMaterial color="#78716c" metalness={0.7} />
            </mesh>
            <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.04, 0.04, 0.9, 8]} />
              <meshStandardMaterial color="#a8a29e" />
            </mesh>
          </group>
        ) : (
          <mesh castShadow>
            <sphereGeometry args={[0.38, 16, 16]} />
            <meshStandardMaterial color={color} metalness={0.55} roughness={0.2} emissive={color} emissiveIntensity={0.35} />
          </mesh>
        )}
        {thrown && <Sparkles count={16} scale={1.4} size={6} speed={3} color="#fff7ed" />}
      </group>
      {thrown && (
        <group position={[landX, 0, start[2]]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.1, 8]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[0.28, 0.95, 0]}>
            <boxGeometry args={[0.55, 0.28, 0.04]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <Html position={[0, 1.45, 0]} center distanceFactor={12} occlude={false}>
            <div className="rounded-md bg-black/80 px-2 py-1 text-center font-mono text-xs font-bold text-white whitespace-nowrap">
              {label} · {Math.round(dist)}
              {shape === "ball" || shape === "spear" || shape === "hammer" ? "m" : ""}
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}

export function PutField() {
  const ticks = [25, 50, 75, 100];
  return (
    <group>
      <Ground color="#3f2e1a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, 0.02, 0]} receiveShadow>
        <planeGeometry args={[22, 6]} />
        <meshStandardMaterial color="#4a3724" />
      </mesh>
      {ticks.map((m) => {
        const x = putLandX(m);
        return (
          <group key={m} position={[x, 0, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
              <planeGeometry args={[0.08, 6]} />
              <meshStandardMaterial color="#fde68a" />
            </mesh>
            <Html position={[0, 0.35, 3.4]} center distanceFactor={14} occlude={false}>
              <span className="font-mono text-[10px] text-amber-200">{m}m</span>
            </Html>
          </group>
        );
      })}
      <mesh position={[-6.2, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[1.2, 1.2, 0.14, 24]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
    </group>
  );
}

export function JavelinField() {
  return (
    <group>
      <Ground color="#166534" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1, 0.02, 0]} receiveShadow>
        <planeGeometry args={[26, 5.2]} />
        <meshStandardMaterial color="#15803d" />
      </mesh>
      {[-2.6, 2.6].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[1, 0.03, z]}>
          <planeGeometry args={[26, 0.08]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      ))}
      <mesh position={[-7.2, 0.08, 0]} receiveShadow>
        <boxGeometry args={[6, 0.12, 1.4]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
    </group>
  );
}

export function LongJumpPit({ board = 78 }: { board?: number }) {
  const boardX = (board / 100) * 16 - 8;
  return (
    <group>
      <Ground color="#14532d" w={32} d={14} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2, 0.02, 0]} receiveShadow>
        <planeGeometry args={[14, 2.4]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6.2, 0.03, 0]} receiveShadow>
        <planeGeometry args={[8, 3.2]} />
        <meshStandardMaterial color="#eab308" />
      </mesh>
      <mesh position={[boardX, 0.08, 0]}>
        <boxGeometry args={[0.35, 0.12, 2.6]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
    </group>
  );
}

export function HighJumpMats({ bar = 1.8, fallen = false }: { bar?: number; fallen?: boolean }) {
  return (
    <group>
      <Ground color="#1e3a5f" w={22} d={16} />
      <mesh position={[1.4, 0.45, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.9, 3.4]} />
        <meshStandardMaterial color="#2563eb" />
      </mesh>
      {[-1.6, 1.6].map((z) => (
        <mesh key={z} position={[-1.1, 1.2, z]} castShadow>
          <boxGeometry args={[0.12, 2.4, 0.12]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      <mesh
        position={fallen ? [-0.35, 0.12, 0.15] : [-1.1, bar, 0]}
        rotation={fallen ? [0.15, 0.4, 1.12] : [0, 0, 0]}
        castShadow
      >
        <boxGeometry args={[0.08, 0.06, 3.4]} />
        <meshStandardMaterial color="#f43f5e" />
      </mesh>
    </group>
  );
}

export function HammerCage() {
  return (
    <group>
      <Ground color="#3f3f46" w={28} d={18} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, 0.02, 0]} receiveShadow>
        <circleGeometry args={[8, 32]} />
        <meshStandardMaterial color="#52525b" />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = -0.9 + (i / 9) * 1.8;
        return (
          <mesh key={i} position={[-2.4 + Math.cos(a) * 3.2, 1.6, Math.sin(a) * 3.2]} castShadow>
            <boxGeometry args={[0.1, 3.2, 0.1]} />
            <meshStandardMaterial color="#a1a1aa" metalness={0.6} />
          </mesh>
        );
      })}
      <mesh position={[-6.2, 0.1, 0]}>
        <cylinderGeometry args={[1.4, 1.4, 0.12, 24]} />
        <meshStandardMaterial color="#292524" />
      </mesh>
    </group>
  );
}

function LoosedArrow({ z, fly }: { z: number; fly: boolean }) {
  const ref = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    if (!fly) {
      t0.current = null;
      g.visible = false;
      return;
    }
    if (t0.current === null) t0.current = state.clock.elapsedTime;
    const u = Math.min(1, (state.clock.elapsedTime - t0.current) / 0.62);
    g.visible = true;
    g.position.set(-4.6 + u * 12.9, 1.18 + Math.sin(u * Math.PI) * 0.55, z);
  });
  return (
    <group ref={ref} rotation={[0, 0, Math.PI / 2]} visible={false}>
      <mesh>
        <cylinderGeometry args={[0.035, 0.035, 0.95, 6]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <coneGeometry args={[0.07, 0.16, 6]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
    </group>
  );
}

export function ArcheryRange({ loosed = [false, false] }: { loosed?: boolean[] }) {
  return (
    <group>
      <Ground color="#14532d" w={36} d={16} />
      {[-1.2, 1.2].map((z, i) => (
        <group key={z} position={[8.5, 0, z]}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 2.2, 8]} />
            <meshStandardMaterial color="#a8a29e" />
          </mesh>
          <mesh position={[0, 1.7, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.7, 0.7, 0.1, 24]} />
            <meshStandardMaterial color="#fafafa" />
          </mesh>
          <mesh position={[-0.06, 1.7, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.5, 0.5, 0.08, 24]} />
            <meshStandardMaterial color={i === 0 ? "#f97316" : "#38bdf8"} />
          </mesh>
          <mesh position={[-0.11, 1.7, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.22, 0.22, 0.07, 20]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>
      ))}
      <LoosedArrow z={-1.2} fly={!!loosed[0]} />
      <LoosedArrow z={1.2} fly={!!loosed[1]} />
      <mesh position={[-6, 0.04, 0]} receiveShadow>
        <boxGeometry args={[3, 0.08, 4]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
    </group>
  );
}

export function VaultRunway({ bar = 2.2 }: { bar?: number }) {
  return (
    <group>
      <Ground color="#0f172a" w={32} d={14} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.02, 0]} receiveShadow>
        <planeGeometry args={[18, 2.2]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
      <mesh position={[5.4, 0.5, 0]} receiveShadow>
        <boxGeometry args={[4, 1, 3.2]} />
        <meshStandardMaterial color="#4f46e5" />
      </mesh>
      {[-1.3, 1.3].map((z) => (
        <mesh key={z} position={[3.2, 1.6, z]} castShadow>
          <boxGeometry args={[0.12, 3.2, 0.12]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      <mesh position={[3.2, bar, 0]}>
        <boxGeometry args={[0.08, 0.07, 2.8]} />
        <meshStandardMaterial color="#fbbf24" />
      </mesh>
    </group>
  );
}
