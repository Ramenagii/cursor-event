"use client";

import { Html, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import type { Pose } from "./types";
import { sampleJump } from "./jumpClip";

type Props = {
  color: string;
  pose: Pose;
  position: [number, number, number];
  facing?: number;
  name?: string;
  speed?: number;
  charge?: number;
  jumpPower?: number;
  /** World units to travel during a jump clip. 0 = vertical hurdle hop. */
  jumpTravel?: number;
  released?: boolean;
};

function damp(cur: number, target: number, dt: number, speed: number) {
  return cur + (target - cur) * (1 - Math.exp(-speed * dt));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

export function LowPolyRobot({
  color,
  pose,
  position,
  facing = 0,
  name,
  speed = 0,
  charge = 0,
  jumpPower = 2,
  jumpTravel = 4.4,
  released = false,
}: Props) {
  const root = useRef<Group>(null);
  const hips = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const anim = useRef({
    pose,
    age: 0,
    hop: 2.4,
    hopT: 0,
    hopY: 0,
    dust: 0,
    released: false,
    releaseAge: 0,
  });

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const a = anim.current;
    if (a.pose !== pose) {
      a.pose = pose;
      a.age = 0;
    }
    a.age += dt;

    const g = root.current;
    if (!g) return;

    const run = pose === "run";
    const idle = pose === "idle";
    const stumble = pose === "stumble";
    const lift = pose === "lift";
    const win = pose === "win";
    const sad = pose === "sad";
    const sprint = run && speed > 16;
    const cadence = run ? 7.5 + Math.min(11, Math.max(0, speed) * 0.38) : 0;

    a.hop -= dt;
    if (idle && a.hop <= 0) {
      a.hop = 3.2 + Math.random() * 2.6;
      a.hopT = 0.48;
    }
    if (a.hopT > 0) a.hopT -= dt;
    const idleHop = a.hopT > 0 ? Math.sin((1 - a.hopT / 0.48) * Math.PI) : 0;
    a.hopY = pose === "jump" ? 0 : damp(a.hopY, idleHop * 0.42, dt, 12);

    if (a.released !== released) {
      a.released = released;
      a.releaseAge = 0;
    }
    if (released) a.releaseAge += dt;

    let bob = 0;
    let extraFwd = 0;
    let leanX = 0;
    let leanZ = 0;
    let yaw = facing;
    let hipY = 0;
    let lLeg = 0;
    let rLeg = 0;
    let lArm = 0.15;
    let rArm = 0.15;
    let lArmZ = 0.12;
    let rArmZ = -0.12;
    let headX = 0;
    let headY = 0;
    let torsoX = 0;

    if (idle) {
      bob = Math.sin(t * 1.6) * 0.028 + idleHop * 0.08;
      hipY = Math.sin(t * 0.9) * 0.12;
      lArm = 0.22 + Math.sin(t * 1.15) * 0.1;
      rArm = 0.22 + Math.cos(t * 1.05) * 0.1;
      lArmZ = 0.18 + Math.sin(t * 0.8) * 0.06;
      rArmZ = -0.18 - Math.cos(t * 0.8) * 0.06;
      headY = Math.sin(t * 0.45) * 0.35;
      headX = Math.sin(t * 0.33) * 0.08;
      if (a.hopT > 0) {
        lLeg = -0.85 * idleHop;
        rLeg = 0.25 * idleHop;
        lArm = -1.05 * idleHop;
        rArm = -0.35 * idleHop;
        leanX = -0.12 * idleHop;
      } else {
        lLeg = 0.08 + Math.sin(t * 1.6) * 0.04;
        rLeg = 0.08 - Math.sin(t * 1.6) * 0.04;
      }
    } else if (run) {
      const swing = Math.sin(t * cadence);
      const plant = Math.abs(Math.sin(t * cadence));
      bob = plant * (sprint ? 0.14 : 0.08);
      leanX = sprint ? -0.32 : -0.16;
      hipY = swing * 0.22;
      lLeg = swing * (sprint ? 1.05 : 0.78);
      rLeg = -swing * (sprint ? 1.05 : 0.78);
      lArm = -swing * (sprint ? 1.15 : 0.82);
      rArm = swing * (sprint ? 1.15 : 0.82);
      lArmZ = 0.22 + plant * 0.12;
      rArmZ = -0.22 - plant * 0.12;
      torsoX = swing * 0.1;
      headY = -swing * 0.08;
      a.dust = plant > 0.94 ? 1 : a.dust * 0.88;
    } else if (stumble) {
      const fall = Math.min(1, a.age / 0.34);
      const settle = Math.min(1, Math.max(0, (a.age - 0.34) / 0.4));
      leanX = 1.15 * fall - 0.25 * settle;
      leanZ = Math.sin(Math.min(a.age, 0.4) * 22) * 0.35 * (1 - settle);
      yaw = facing + Math.sin(Math.min(1, a.age / 0.3) * Math.PI) * 0.45;
      bob = -0.32 * fall + 0.06 * settle;
      lLeg = 0.85 * fall;
      rLeg = -0.25 + 0.4 * fall;
      lArm = -1.45;
      rArm = 0.75;
      headX = 0.35 * fall;
      a.dust = fall < 1 ? 1 : a.dust * 0.9;
    } else if (lift) {
      const squat = (charge / 100) * 0.52;
      const shake = charge > 50 ? Math.sin(t * 42) * 0.03 * (charge / 100) : 0;
      bob = -squat + shake;
      lLeg = 0.5 + squat;
      rLeg = 0.5 + squat;
      const press = 0.35 + (charge / 100) * 2.25;
      lArm = -press;
      rArm = -press;
      lArmZ = 0.2 + squat * 0.15;
      rArmZ = -0.2 - squat * 0.15;
      torsoX = squat * 0.55;
      headX = squat * 0.4;
      leanX = squat * 0.15;
    } else if (pose === "jump") {
      const j = sampleJump(a.age, jumpTravel, jumpPower);
      bob = j.bob;
      extraFwd = j.extraFwd;
      leanX = j.leanX;
      lLeg = j.lLeg;
      rLeg = j.rLeg;
      lArm = j.lArm;
      rArm = j.rArm;
      lArmZ = j.lArmZ;
      rArmZ = j.rArmZ;
      torsoX = j.torsoX;
      headX = j.headX;
    } else if (pose === "throw") {
      const wind = Math.min(1, charge / 100);
      if (!released) {
        leanX = -0.12 - wind * 0.38;
        rArm = 0.35 + wind * 1.55;
        rArmZ = 0.55 + wind * 0.7;
        lArm = -0.35 - wind * 0.4;
        lLeg = 0.4 * wind;
        rLeg = -0.28 * wind;
        torsoX = wind * 0.22;
        headX = -wind * 0.1;
      } else {
        const u = Math.min(1, a.releaseAge / 0.38);
        const snap = Math.sin(Math.min(1, u * 1.2) * Math.PI);
        leanX = lerp(-0.5, 0.35, u);
        rArm = lerp(1.8, -0.9, Math.min(1, u * 1.4));
        rArmZ = lerp(1.2, 0.15, u);
        lArm = lerp(-0.7, 0.35, u);
        lLeg = lerp(0.4, -0.15, u);
        rLeg = lerp(-0.28, 0.45, u);
        torsoX = lerp(0.22, -0.2, u);
        extraFwd = snap * 0.18;
        a.dust = u < 0.45 ? 1 : a.dust * 0.9;
      }
    } else if (win) {
      const pump = 0.5 + 0.5 * Math.sin(t * 5.2);
      bob = Math.abs(Math.sin(t * 5.2)) * 0.16;
      yaw = facing + Math.sin(t * 1.8) * 0.25;
      lArm = -1.55 - pump * 0.55;
      rArm = -1.35 - (1 - pump) * 0.55;
      lArmZ = Math.sin(t * 5.2) * 0.28;
      rArmZ = -Math.cos(t * 5.2) * 0.28;
      lLeg = Math.sin(t * 5.2) * 0.22;
      rLeg = 0.12;
      headY = Math.sin(t * 3.2) * 0.2;
    } else if (sad) {
      const sigh = Math.sin(t * 1.3) * 0.03;
      bob = -0.16 + sigh;
      leanX = 0.42;
      lArm = 0.62;
      rArm = 0.62;
      lArmZ = 0.28;
      rArmZ = -0.28;
      headX = 0.5;
      lLeg = 0.22;
      rLeg = 0.18;
    }

    const y = position[1] + bob + a.hopY;
    const x = position[0] + Math.sin(facing) * extraFwd;
    const z = position[2] + Math.cos(facing) * extraFwd;
    if (pose === "jump") {
      g.position.x = x;
      g.position.y = y;
      g.position.z = z;
      g.rotation.x = leanX;
      g.rotation.z = leanZ;
      g.rotation.y = yaw;
    } else {
      g.position.x = damp(g.position.x, x, dt, stumble ? 4 : 12);
      g.position.y = damp(g.position.y, y, dt, 16);
      g.position.z = damp(g.position.z, z, dt, 12);
      if (!stumble) {
        g.rotation.x = damp(g.rotation.x, leanX, dt, 8);
        g.rotation.z = damp(g.rotation.z, leanZ, dt, 8);
        g.rotation.y = damp(g.rotation.y, yaw, dt, 8);
      } else {
        g.rotation.x = leanX;
        g.rotation.z = leanZ;
        g.rotation.y = yaw;
      }
    }

    const limbSpeed = pose === "jump" ? 40 : 14;
    if (hips.current) hips.current.rotation.y = damp(hips.current.rotation.y, hipY, dt, 8);
    if (torso.current) torso.current.rotation.x = pose === "jump" ? torsoX : damp(torso.current.rotation.x, torsoX, dt, 8);
    if (head.current) {
      head.current.rotation.x = pose === "jump" ? headX : damp(head.current.rotation.x, headX, dt, 8);
      head.current.rotation.y = damp(head.current.rotation.y, headY, dt, 6);
    }
    if (leftLeg.current) leftLeg.current.rotation.x = pose === "jump" ? lLeg : damp(leftLeg.current.rotation.x, lLeg, dt, limbSpeed);
    if (rightLeg.current) rightLeg.current.rotation.x = pose === "jump" ? rLeg : damp(rightLeg.current.rotation.x, rLeg, dt, limbSpeed);
    if (leftArm.current) {
      leftArm.current.rotation.x = pose === "jump" ? lArm : damp(leftArm.current.rotation.x, lArm, dt, limbSpeed);
      leftArm.current.rotation.z = pose === "jump" ? lArmZ : damp(leftArm.current.rotation.z, lArmZ, dt, 10);
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = pose === "jump" ? rArm : damp(rightArm.current.rotation.x, rArm, dt, limbSpeed);
      rightArm.current.rotation.z = pose === "jump" ? rArmZ : damp(rightArm.current.rotation.z, rArmZ, dt, 10);
    }
    a.dust *= 0.92;
  });

  return (
    <group>
      <group ref={root} position={position}>
        <group ref={hips}>
          <group ref={torso} position={[0, 0.78, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.72, 0.7, 0.44]} />
              <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.02, 0.24]} castShadow>
              <boxGeometry args={[0.38, 0.3, 0.08]} />
              <meshStandardMaterial color={color} metalness={0.3} />
            </mesh>
            <group ref={head} position={[0, 0.55, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.5, 0.42, 0.48]} />
                <meshStandardMaterial color={color} metalness={0.25} roughness={0.4} />
              </mesh>
              <mesh position={[-0.12, 0.04, 0.26]}>
                <boxGeometry args={[0.12, 0.1, 0.06]} />
                <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.1} />
              </mesh>
              <mesh position={[0.12, 0.04, 0.26]}>
                <boxGeometry args={[0.12, 0.1, 0.06]} />
                <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.1} />
              </mesh>
              <mesh position={[0, 0.32, 0]} castShadow>
                <boxGeometry args={[0.08, 0.26, 0.08]} />
                <meshStandardMaterial color={color} />
              </mesh>
              <mesh position={[0, 0.48, 0]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.85} />
              </mesh>
            </group>
            <group ref={leftArm} position={[-0.48, 0.22, 0]}>
              <mesh position={[0, -0.3, 0]} castShadow>
                <boxGeometry args={[0.18, 0.62, 0.18]} />
                <meshStandardMaterial color="#64748b" />
              </mesh>
            </group>
            <group ref={rightArm} position={[0.48, 0.22, 0]}>
              <mesh position={[0, -0.3, 0]} castShadow>
                <boxGeometry args={[0.18, 0.62, 0.18]} />
                <meshStandardMaterial color="#64748b" />
              </mesh>
            </group>
          </group>
          <group ref={leftLeg} position={[-0.18, 0.42, 0]}>
            <mesh position={[0, -0.3, 0]} castShadow>
              <boxGeometry args={[0.22, 0.6, 0.24]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          </group>
          <group ref={rightLeg} position={[0.18, 0.42, 0]}>
            <mesh position={[0, -0.3, 0]} castShadow>
              <boxGeometry args={[0.22, 0.6, 0.24]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          </group>
        </group>
        {name && (
          <Html position={[0, 2.15, 0]} center distanceFactor={10} occlude={false}>
            <div className="rounded bg-black/70 px-2 py-0.5 font-sans text-[11px] font-bold tracking-wide text-white shadow whitespace-nowrap">
              {name}
            </div>
          </Html>
        )}
      </group>
      {(pose === "run" || pose === "win" || pose === "jump") && (
        <Sparkles
          position={[position[0], 0.3, position[2]]}
          count={pose === "win" ? 28 : 10}
          scale={pose === "win" ? 2.2 : 1.1}
          size={pose === "win" ? 5 : 3}
          speed={2.4}
          color={color}
        />
      )}
      {pose === "stumble" && (
        <Sparkles position={[position[0], 0.2, position[2]]} count={18} scale={1.6} size={4} speed={3} color="#f8fafc" />
      )}
    </group>
  );
}
