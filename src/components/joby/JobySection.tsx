import * as React from "react";
import { cn } from "@/lib/utils";

export interface JobySectionProps
    extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
    title?: React.ReactNode;
    description?: React.ReactNode;
    icon?: React.ReactNode;
    iconClassName?: string;
    action?: React.ReactNode;
    badge?: React.ReactNode;
    contentClassName?: string;
    headerClassName?: string;
    variant?: "default" | "bordered" | "elevated";
    children?: React.ReactNode;
}

export function JobySection({
    title,
    description,
    icon,
    iconClassName,
    action,
    badge,
    contentClassName,
    headerClassName,
    variant = "default",
    className,
    children,
    ...props
}: JobySectionProps) {
    return (
        <section
            data-slot="joby-section"
            data-variant={variant}
            className={cn(
                "rounded-3xl border bg-card text-card-foreground",
                variant === "default" && "border-border shadow-sm",
                variant === "bordered" && "border-border",
                variant === "elevated" && "border-border/60 shadow-elev",
                className
            )}
            {...props}
        >
            {(title || description || action) && (
                <header
                    className={cn(
                        "flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 p-5 sm:p-6 border-b border-border/60",
                        headerClassName
                    )}
                >
                    <div className="flex items-start gap-3 min-w-0">
                        {icon && (
                            <div
                                className={cn(
                                    "shrink-0 w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center",
                                    iconClassName
                                )}
                            >
                                {icon}
                            </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                            {title && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-base font-extrabold tracking-tight text-foreground">
                                        {title}
                                    </h3>
                                    {badge}
                                </div>
                            )}
                            {description && (
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    {description}
                                </p>
                            )}
                        </div>
                    </div>
                    {action && <div className="shrink-0">{action}</div>}
                </header>
            )}
            <div className={cn("p-5 sm:p-6", contentClassName)}>{children}</div>
        </section>
    );
}
