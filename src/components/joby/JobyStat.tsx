import * as React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const jobyStatVariants = cva(
    "rounded-2xl border p-4 flex flex-col gap-1 transition-all",
    {
        variants: {
            tone: {
                teal: "border-primary/15 bg-primary/[0.04]",
                emerald:
                    "border-emerald-200/60 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/20",
                amber:
                    "border-amber-200/60 bg-amber-50/50 dark:border-amber-800/60 dark:bg-amber-950/20",
                blue: "border-sky-200/60 bg-sky-50/50 dark:border-sky-800/60 dark:bg-sky-950/20",
                rose: "border-rose-200/60 bg-rose-50/50 dark:border-rose-800/60 dark:bg-rose-950/20",
                violet:
                    "border-violet-200/60 bg-violet-50/50 dark:border-violet-800/60 dark:bg-violet-950/20",
                stone: "border-border bg-card",
            },
            size: {
                sm: "p-3",
                default: "p-4",
                lg: "p-5",
            },
        },
        defaultVariants: {
            tone: "teal",
            size: "default",
        },
    }
);

export interface JobyStatProps
    extends React.HTMLAttributes<HTMLDivElement>,
        VariantProps<typeof jobyStatVariants> {
    label: React.ReactNode;
    value: React.ReactNode;
    icon?: React.ReactNode;
    trend?: {
        value: React.ReactNode;
        direction: "up" | "down";
    };
    helper?: React.ReactNode;
}

export function JobyStat({
    label,
    value,
    icon,
    trend,
    helper,
    tone,
    size,
    className,
    ...props
}: JobyStatProps) {
    return (
        <div
            data-slot="joby-stat"
            className={cn(jobyStatVariants({ tone, size }), className)}
            {...props}
        >
            <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {label}
                </span>
                {icon && (
                    <span className="text-muted-foreground [&_svg]:size-3.5">
                        {icon}
                    </span>
                )}
            </div>
            <div className="flex items-end gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-foreground leading-none">
                    {value}
                </span>
                {trend && (
                    <span
                        className={cn(
                            "inline-flex items-center gap-0.5 text-[11px] font-bold leading-none pb-0.5",
                            trend.direction === "up"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                        )}
                    >
                        {trend.direction === "up" ? (
                            <TrendingUp className="size-3" />
                        ) : (
                            <TrendingDown className="size-3" />
                        )}
                        {trend.value}
                    </span>
                )}
            </div>
            {helper && (
                <p className="text-[11px] text-muted-foreground">{helper}</p>
            )}
        </div>
    );
}
