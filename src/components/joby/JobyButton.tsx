import * as React from "react";
import { Loader2 } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const jobyButtonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98]",
    {
        variants: {
            variant: {
                primary:
                    "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm shadow-primary/20",
                secondary:
                    "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-primary/10",
                ghost:
                    "text-foreground hover:bg-accent hover:text-accent-foreground",
                outline:
                    "border border-border bg-background hover:bg-accent hover:text-accent-foreground",
                destructive:
                    "bg-destructive text-white hover:bg-destructive/90 shadow-sm shadow-destructive/20",
                gradient:
                    "bg-gradient-to-r from-primary to-emerald-600 text-white hover:from-primary/90 hover:to-emerald-600/90 shadow-sm shadow-primary/30",
                soft:
                    "bg-primary/10 text-primary hover:bg-primary/15 border border-primary/15",
            },
            size: {
                xs: "h-7 px-2.5 text-[11px] gap-1 rounded-lg [&_svg]:size-3",
                sm: "h-8 px-3 text-xs gap-1.5 rounded-lg [&_svg]:size-3.5",
                default: "h-10 px-4 text-sm",
                lg: "h-11 px-5 text-sm",
                xl: "h-12 px-6 text-base",
                icon: "size-10 [&_svg]:size-4",
                "icon-sm": "size-8 [&_svg]:size-3.5",
                "icon-xs": "size-7 [&_svg]:size-3",
            },
        },
        defaultVariants: {
            variant: "primary",
            size: "default",
        },
    }
);

export interface JobyButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
        VariantProps<typeof jobyButtonVariants> {
    loading?: boolean;
    loadingText?: string;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
}

export const JobyButton = React.forwardRef<HTMLButtonElement, JobyButtonProps>(
    (
        {
            className,
            variant,
            size,
            loading,
            loadingText,
            leftIcon,
            rightIcon,
            children,
            disabled,
            type = "button",
            ...props
        },
        ref
    ) => {
        return (
            <button
                ref={ref}
                type={type}
                disabled={disabled || loading}
                data-slot="joby-button"
                data-variant={variant}
                data-size={size}
                className={cn(jobyButtonVariants({ variant, size }), className)}
                {...props}
            >
                {loading ? (
                    <>
                        <Loader2 className="size-4 animate-spin" />
                        {loadingText ?? children}
                    </>
                ) : (
                    <>
                        {leftIcon}
                        {children}
                        {rightIcon}
                    </>
                )}
            </button>
        );
    }
);

JobyButton.displayName = "JobyButton";

export { jobyButtonVariants };
