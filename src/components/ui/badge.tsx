import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-bone-400 bg-bone-200 text-graphite-900",
        blue: "border-ignition-200 bg-ignition-100 text-ignition-800",
        success: "border-ignition-200 bg-ignition-100 text-ignition-800",
        warning: "border-bone-400 bg-bone-300 text-graphite-800",
        danger: "border-graphite-800 bg-graphite-900 text-bone-200",
        purple: "border-graphite-300 bg-graphite-100 text-graphite-900",
        neutral: "border-bone-300 bg-bone-100 text-graphite-600",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
