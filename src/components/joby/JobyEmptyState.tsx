import * as React from "react";
import { cn } from "@/lib/utils";

export interface JobyEmptyStateProps
    extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
    icon?: React.ReactNode;
    title: React.ReactNode;
    description?: React.ReactNode;
    action?: React.ReactNode;
    tone?: "default" | "primary" | "amber";
}

export function JobyEmptyState({
    icon,
    title,
    description,
    action,
    tone = "default",
    className,
    ...props
}: JobyEmptyStateProps) {
    return (
        <div
            data-slot="joby-empty-state"
            data-tone={tone}
            className={cn(
                "flex flex-col items-center justify-center text-center px-4 py-10 sm:py-12 rounded-2xl border-2 border-dashed gap-3",
                tone === "default" && "border-border bg-muted/30",
                tone === "primary" && "border-primary/20 bg-primary/[0.03]",
                tone === "amber" && "border-amber-200/60 bg-amber-50/40 dark:bg-amber-950/10",
                className
            )}
            {...props}
        >
            {icon && (
                <div
                    className={cn(
                        "w-14 h-14 rounded-2xl flex items-center justify-center",
                        tone === "primary"
                            ? "bg-primary/10 text-primary"
                            : tone === "amber"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                              : "bg-muted text-muted-foreground"
                    )}
                >
                    {icon}
                </div>
            )}
            <div className="space-y-1 max-w-sm">
                <p className="text-sm font-bold text-foreground">{title}</p>
                {description && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        {description}
                    </p>
                )}
            </div>
            {action && <div className="pt-1">{action}</div>}
        </div>
    );
}
