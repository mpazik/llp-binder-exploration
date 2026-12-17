import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-9 rounded-lg border border-input bg-card text-sm text-foreground shadow-xs transition-colors outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:opacity-50 w-full min-w-0 px-3 placeholder:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
