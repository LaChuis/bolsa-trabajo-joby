import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const jobyBadgeVariants = cva(
    "inline-flex items-center gap-1 rounded-full font-bold tracking-tight whitespace-nowrap",
    {
        variants: {
            tone: {
                primary: "bg-primary/10 text-primary border border-primary/20",
                teal: "bg-primary/10 text-primary border border-primary/20",
                emerald:
                    "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800",
                amber:
                    "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800",
                blue: "bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800",
                rose: "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800",
                violet:
                    "bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/30 dark:text-violet-300 dark:border-violet-800",
                stone: "bg-muted text-muted-foreground border border-border",
                outline: "bg-transparent text-foreground border border-border",
            },
            size: {
                xs: "px-1.5 py-0.5 text-[9px]",
                sm: "px-2 py-0.5 text-[10px]",
                default: "px-2.5 py-1 text-xs",
                lg: "px-3 py-1.5 text-xs",
            },
            variant: {
                solid: "",
                soft: "",
            },
        },
        defaultVariants: {
            tone: "teal",
            size: "default",
        },
    }
);

export interface JobyBadgeProps
    extends React.HTMLAttributes<HTMLSpanElement>,
        VariantProps<typeof jobyBadgeVariants> {
    icon?: React.ReactNode;
    pulse?: boolean;
}

export const JobyBadge = React.forwardRef<HTMLSpanElement, JobyBadgeProps>(
    ({ className, tone, size, icon, pulse, children, ...props }, ref) => {
        return (
            <span
                ref={ref}
                data-slot="joby-badge"
                data-tone={tone}
                className={cn(jobyBadgeVariants({ tone, size }), className)}
                {...props}
            >
                {pulse && (
                    <span className="relative flex size-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
                    </span>
                )}
                {icon}
                {children}
            </span>
        );
    }
);

JobyBadge.displayName = "JobyBadge";

export { jobyBadgeVariants };
