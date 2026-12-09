// Shimmer placeholder shown while data loads.
// The gradient animation is defined in Tailwind's extend; see tailwind.config.js.

import { cn } from "../../lib/utils";

interface Props {
  className?: string;
}

export function Skeleton({ className }: Props) {
  return (
    <div
      className={cn(
        "rounded-md bg-midnight-700 relative overflow-hidden",
        "before:absolute before:inset-0",
        "before:bg-gradient-to-r before:from-transparent before:via-midnight-600 before:to-transparent",
        "before:animate-shimmer",
        className,
      )}
    />
  );
}
