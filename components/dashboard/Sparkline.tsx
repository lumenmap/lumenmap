interface SparklineProps {
  data?: number[];
  loading?: boolean;
  label?: string;
  description?: string;
  showLastPoint?: boolean;
}

export function Sparkline({
  data,
  loading = false,
  label = "Trend",
  description,
  showLastPoint = false,
}: SparklineProps) {
  if (loading)
    return (
      <div
        className="mt-2 h-6 w-full animate-pulse rounded bg-white/5 motion-reduce:animate-none"
        aria-hidden="true"
      />
    );
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const coords = data.map((value, index) => ({
    x: (index / (data.length - 1)) * 100,
    y: 22 - ((value - min) / range) * 18,
  }));
  const points = coords.map((pt) => `${pt.x},${pt.y}`).join(" ");
  const last = coords[coords.length - 1];
  return (
    <svg
      viewBox="0 0 100 26"
      preserveAspectRatio="none"
      className="mt-2 h-6 w-full min-w-0 text-cyan-400"
      role="img"
      aria-label={label}
    >
      {description ? <title>{description}</title> : null}
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        className="motion-reduce:transition-none"
      />
      {showLastPoint && last ? (
        <circle
          cx={last.x}
          cy={last.y}
          r="2"
          fill="currentColor"
          className="motion-reduce:transition-none"
        />
      ) : null}
    </svg>
  );
}
