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
};

function damp(cur: number, target: number, dt: number, speed: number) {
  return cur + (target - cur) * (1 - Math.exp(-speed * dt));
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
    const walk = run && !sprint;
    const cadence = sprint ? 16 : walk ? 10 : 0;

    a.hop -= dt;
    if (idle && a.hop <= 0) {
      a.hop = 2.8 + Math.random() * 2.2;
      a.hopT = 0.42;
    }
    if (a.hopT > 0) a.hopT -= dt;
    const idleHop = a.hopT > 0 ? Math.sin((1 - a.hopT / 0.42) * Math.PI) : 0;
    a.hopY = pose === "jump" ? 0 : damp(a.hopY, idleHop * 0.55, dt, 14);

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
      bob = Math.sin(t * 2.2) * 0.035;
      lArm = 0.18 + Math.sin(t * 1.4) * 0.08;
      rArm = 0.18 + Math.cos(t * 1.6) * 0.08;
      headY = Math.sin(t * 0.7) * 0.25;
      hipY = Math.sin(t * 1.1) * 0.04;
      if (a.hopT > 0) {
        lLeg = -0.7 * idleHop;
        rLeg = -0.7 * idleHop;
        lArm = -0.9 * idleHop;
        rArm = -0.9 * idleHop;
      }
    } else if (run) {
      const swing = Math.sin(t * cadence);
      bob = Math.abs(Math.sin(t * cadence)) * (sprint ? 0.16 : 0.1);
      leanX = sprint ? -0.28 : -0.14;
      lLeg = swing * (sprint ? 0.95 : 0.7);
      rLeg = -swing * (sprint ? 0.95 : 0.7);
      lArm = -swing * (sprint ? 1.05 : 0.75);
      rArm = swing * (sprint ? 1.05 : 0.75);
      torsoX = Math.sin(t * cadence) * 0.08;
      a.dust = Math.abs(swing) > 0.92 ? 1 : a.dust * 0.9;
    } else if (stumble) {
      const fall = Math.min(1, a.age / 0.28);
      leanX = 1.25 * fall;
      leanZ = Math.sin(a.age * 18) * 0.55 * (1 - fall * 0.4);
      yaw = facing + a.age * 8 * (1 - fall);
      bob = -0.35 * fall;
      lLeg = 0.8;
      rLeg = -0.4;
      lArm = -1.6;
      rArm = 0.9;
      a.dust = 1;
    } else if (lift) {
      const squat = (charge / 100) * 0.45;
      bob = -squat;
      lLeg = 0.55 + squat;
      rLeg = 0.55 + squat;
      const press = 0.4 + (charge / 100) * 2.1;
      lArm = -press;
      rArm = -press;
      torsoX = squat * 0.4;
      headX = squat * 0.3;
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
      const wind = (charge / 100) * 1.4;
      leanX = -0.15 - wind * 0.2;
      rArm = 0.4 + wind;
      rArmZ = 0.7 + wind * 0.4;
      lArm = -0.5;
      lLeg = 0.35;
      rLeg = -0.2;
      torsoX = wind * 0.15;
    } else if (win) {
      bob = Math.abs(Math.sin(t * 9)) * 0.32;
      yaw = facing + t * 4.5;
      lArm = -2.1 + Math.sin(t * 12) * 0.35;
      rArm = -2.1 + Math.cos(t * 12) * 0.35;
      lArmZ = Math.sin(t * 10) * 0.5;
      rArmZ = -Math.sin(t * 10) * 0.5;
      lLeg = Math.sin(t * 9) * 0.55;
      rLeg = -Math.sin(t * 9) * 0.55;
      headY = Math.sin(t * 6) * 0.4;
    } else if (sad) {
      bob = -0.12;
      leanX = 0.38;
      lArm = 0.55;
      rArm = 0.55;
      headX = 0.45;
      lLeg = 0.15;
      rLeg = 0.15;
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
