type RobotProps = {
  color: string;
  pose: "idle" | "run" | "stumble" | "lift" | "win" | "sad";
  flip?: boolean;
  label: string;
};

export function Robot({ color, pose, flip, label }: RobotProps) {
  const run = pose === "run";
  const stumble = pose === "stumble";
  const lift = pose === "lift";
  const win = pose === "win";

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`relative h-28 w-20 ${flip ? "-scale-x-100" : ""} ${
          stumble ? "animate-bounce" : ""
        }`}
        style={{
          transform: `${flip ? "scaleX(-1)" : ""} ${
            stumble ? "rotate(-28deg) translateY(8px)" : win ? "translateY(-6px)" : ""
          }`,
        }}
      >
        <div
          className="absolute left-1/2 top-0 h-3 w-1 -translate-x-1/2 rounded-full"
          style={{ background: color }}
        />
        <div
          className="absolute left-1/2 top-2 h-2 w-2 -translate-x-1/2 rounded-full"
          style={{ background: "#fde68a" }}
        />
        <div
          className="absolute left-1/2 top-4 h-10 w-14 -translate-x-1/2"
          style={{
            background: color,
            clipPath: "polygon(18% 0, 82% 0, 100% 100%, 0 100%)",
            boxShadow: "inset 0 -8px 0 rgba(0,0,0,.25)",
          }}
        />
        <div className="absolute left-1/2 top-6 flex w-10 -translate-x-1/2 justify-between">
          <span className="h-2 w-2 rounded-full bg-cyan-200" />
          <span className="h-2 w-2 rounded-full bg-cyan-200" />
        </div>
        <div
          className="absolute left-1/2 top-[3.25rem] h-10 w-12 -translate-x-1/2"
          style={{
            background: "#1e293b",
            clipPath: "polygon(10% 0, 90% 0, 100% 100%, 0 100%)",
          }}
        />
        <div
          className={`absolute bottom-1 left-2 h-6 w-3 origin-top rounded-sm bg-slate-400 ${
            run ? "animate-pulse" : ""
          }`}
          style={{ transform: lift ? "rotate(-50deg)" : run ? "rotate(12deg)" : undefined }}
        />
        <div
          className={`absolute bottom-1 right-2 h-6 w-3 origin-top rounded-sm bg-slate-400 ${
            run ? "animate-pulse" : ""
          }`}
          style={{ transform: lift ? "rotate(50deg)" : run ? "rotate(-12deg)" : undefined }}
        />
      </div>
      <span className="rounded-full bg-black/50 px-2 py-0.5 font-mono text-[10px] tracking-widest text-amber-200">
        {label}
      </span>
    </div>
  );
}
