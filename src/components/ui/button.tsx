import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-graphite-900 text-bone-200 hover:bg-graphite-800 shadow-sm",
        accent: "bg-[#FF8882] text-graphite-900 font-semibold hover:bg-[#E86F69] shadow-sm",
        destructive: "bg-graphite-950 text-bone-200 border border-graphite-700 hover:bg-graphite-800 shadow-sm",
        outline: "border border-bone-400 bg-bone-50 text-graphite-900 hover:bg-bone-200",
        secondary: "bg-bone-300 text-graphite-900 hover:bg-bone-400",
        ghost: "text-graphite-600 hover:bg-bone-300 hover:text-graphite-900",
        link: "text-ignition-700 underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-10 px-4 py-2",
        sm: "min-h-9 rounded-md px-3 text-xs",
        lg: "min-h-11 rounded-lg px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
