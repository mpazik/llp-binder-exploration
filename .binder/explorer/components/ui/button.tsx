import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";

function Button({ className, ...props }: ButtonPrimitive.Props) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(
        "h-9 rounded-lg border border-input bg-card text-sm text-foreground shadow-xs transition-colors outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:opacity-50 inline-flex shrink-0 items-center justify-center gap-1.5 px-3 font-medium hover:bg-field aria-expanded:bg-muted active:translate-y-px",
        className,
      )}
      {...props}
    />
  );
}

export { Button };
