import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex min-h-11 w-full rounded-lg border border-bone-400 bg-white px-3.5 py-2 text-base sm:text-sm text-graphite-900 placeholder:text-graphite-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-ignition-600",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      "flex min-h-[92px] w-full rounded-lg border border-bone-400 bg-white px-3.5 py-2.5 text-base sm:text-sm text-graphite-900 placeholder:text-graphite-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = "Textarea";

const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    className={cn(
      "flex min-h-11 w-full rounded-lg border border-bone-400 bg-white px-3 py-2 text-base sm:text-sm text-graphite-900 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    ref={ref}
    {...props}
  />
));
Select.displayName = "Select";

export { Input, Textarea, Select };
