import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "cn"

const badgeVariants = cva(
  [
    // Lozenges, in the style of Atlassian's: bold and uppercase.
    "relative inline-flex shrink-0 items-center justify-center w-fit border border-transparent font-bold uppercase whitespace-nowrap outline-none transition-shadow",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-3",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        outline: "border-border bg-transparent dark:bg-input/32",
        secondary: "bg-secondary text-secondary-foreground",
        info: "bg-info text-white",
        success: "bg-success text-white",
        warning: "bg-warning text-white",
        destructive: "bg-destructive text-white",
        maintenance: "bg-maintenance text-white",
        focus: "bg-focus text-focus-foreground",
        invert: "bg-invert text-invert-foreground",
        "primary-light":
          "bg-primary/15 text-primary dark:bg-primary/15 dark:text-primary",
        "warning-light":
          "bg-warning/15 text-warning-foreground dark:bg-warning/15 dark:text-warning",
        "success-light":
          "bg-success/15 text-success-foreground dark:bg-success/15 dark:text-success",
        "info-light":
          "bg-info/15 text-info-foreground dark:bg-info/15 dark:text-info",
        "destructive-light":
          "bg-destructive/15 text-destructive-foreground dark:bg-destructive/15 dark:text-destructive",
        "maintenance-light":
          "bg-maintenance/15 text-maintenance-foreground dark:bg-maintenance/15 dark:text-maintenance",
        "neutral-light":
          "bg-neutral/15 text-neutral-foreground dark:bg-neutral/15 dark:text-neutral-foreground",
        "env-prod":
          "bg-env-prod/15 text-env-prod-foreground dark:bg-env-prod/15",
        "env-uat": "bg-env-uat/15 text-env-uat-foreground dark:bg-env-uat/15",
        "env-dev": "bg-env-dev/15 text-env-dev-foreground dark:bg-env-dev/15",
        "invert-light":
          "bg-invert/15 text-foreground dark:bg-invert/35 dark:text-invert-foreground",
        "focus-light":
          "bg-focus/15 text-focus-foreground dark:bg-focus/15 dark:text-focus",
        "primary-outline":
          "bg-background border-border text-primary dark:bg-input/30",
        "warning-outline":
          "bg-background border-border text-warning-foreground dark:bg-input/30",
        "success-outline":
          "bg-background border-border text-success-foreground dark:bg-input/30",
        "info-outline":
          "bg-background border-border text-info-foreground dark:bg-input/30",
        "destructive-outline":
          "bg-background border-border text-destructive-foreground dark:bg-input/30",
        "invert-outline":
          "bg-background border-border text-invert-foreground dark:bg-input/30",
        "focus-outline":
          "bg-background border-border text-focus-foreground dark:bg-input/30",
      },
      size: {
        xs: "px-1 py-0.25 text-[0.6rem] leading-none h-4 min-w-4 gap-1",
        sm: "px-1 py-0.25 text-[0.625rem] leading-none h-4.5 min-w-4.5 gap-1",
        default: "px-1.25 py-0.5 text-xs h-5 min-w-5 gap-1",
        lg: "px-1.5 py-0.5 text-xs h-5.5 min-w-5.5 gap-1",
        xl: "px-2 py-0.75 text-sm h-6 min-w-6 gap-1.5",
      },
      /** `default`: active style radius. `full`: pill radius. */
      radius: {
        default: "rounded-[3px]",
        full: "rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      radius: "default",
    },
  }
)

interface BadgeProps extends useRender.ComponentProps<"span"> {
  variant?: VariantProps<typeof badgeVariants>["variant"]
  size?: VariantProps<typeof badgeVariants>["size"]
  radius?: VariantProps<typeof badgeVariants>["radius"]
}

function Badge({
  className,
  variant,
  size,
  radius,
  render,
  ...props
}: BadgeProps) {
  const defaultProps = {
    "data-slot": "badge",
    className: cn(badgeVariants({ variant, size, radius, className })),
  }

  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(defaultProps, props),
  })
}

export { Badge, badgeVariants, type BadgeProps }
