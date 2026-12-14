import type { CSSProperties } from "react";

export function DualArcSpinner({ size = 40 }: { size?: number }) {
  return <svg className="dual-arc-spinner" width={size} height={size} viewBox="0 0 40 40" role="status" aria-label="Loading">
    <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="3.5"/>
    <circle cx="20" cy="20" r="16" fill="none" stroke="#3B82F6" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="34 66" pathLength="100"/>
  </svg>;
}

export function SkeletonShimmerCard() {
  return <div className="skeleton-card" aria-hidden="true">
    <div className="skeleton-avatar shimmer-block"/><div className="skeleton-copy"><div className="skeleton-line line-75 shimmer-block"/><div className="skeleton-line line-50 shimmer-block"/></div>
    <div className="skeleton-media shimmer-block"/>
  </div>;
}

export const skeletonMotionStyle: CSSProperties = { animationDuration: "1.5s" };
