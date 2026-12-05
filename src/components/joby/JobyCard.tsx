import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const jobyCardVariants = cva(
    "rounded-3xl border bg-card text-card-foreground transition-all",
    {
        variants: {
            variant: {
                default: "border-border shadow-sm",
                elevated:
                    "border-border/60 shadow-elev hover:shadow-elev-lg hover:-translate-y-0.5",
                soft: "border-primary/10 bg-primary/[0.03] dark:bg-primary/[0.06]",
                outlined: "border-2 border-border bg-background",
                ghost: "border-transparent bg-transparent shadow-none",
            },
            padding: {
                none: "p-0",
                sm: "p-4",
                default: "p-5 sm:p-6",
                lg: "p-6 sm:p-7",
            },
            interactive: {
                true: "cursor-pointer hover:border-primary/30",
                false: "",
            },
        },
        defaultVariants: {
            variant: "default",
            padding: "default",
            interactive: false,
        },
    }
);

export interface JobyCardProps
    extends React.HTMLAttributes<HTMLDivElement>,
        VariantProps<typeof jobyCardVariants> {
    asChild?: boolean;
}

export const JobyCard = React.forwardRef<HTMLDivElement, JobyCardProps>(
    ({ className, variant, padding, interactive, ...props }, ref) => {
        return (
            <div
                ref={ref}
                data-slot="joby-card"
                data-variant={variant}
                className={cn(
                    jobyCardVariants({ variant, padding, interactive }),
                    className
                )}
                {...props}
            />
        );
    }
);

JobyCard.displayName = "JobyCard";

export const JobyCardHeader = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        data-slot="joby-card-header"
        className={cn("flex flex-col gap-1.5", className)}
        {...props}
    />
));
JobyCardHeader.displayName = "JobyCardHeader";

export const JobyCardTitle = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        data-slot="joby-card-title"
        className={cn(
            "text-base font-extrabold tracking-tight text-foreground",
            className
        )}
        {...props}
    />
));
JobyCardTitle.displayName = "JobyCardTitle";

export const JobyCardDescription = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        data-slot="joby-card-description"
        className={cn("text-xs text-muted-foreground leading-relaxed", className)}
        {...props}
    />
));
JobyCardDescription.displayName = "JobyCardDescription";

export { jobyCardVariants };
