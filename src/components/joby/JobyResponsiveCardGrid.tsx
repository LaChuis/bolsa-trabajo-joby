import * as React from "react";
import { cn } from "@/lib/utils";

export interface JobyResponsiveCardGridProps extends React.HTMLAttributes<HTMLDivElement> {
    cols?: 1 | 2 | 3 | 4;
    gap?: "sm" | "default" | "lg";
}

const gapMap = {
    sm: "gap-3",
    default: "gap-4",
    lg: "gap-5 sm:gap-6",
} as const;

const colMap = {
    1: "grid-cols-1",
    2: "grid-cols-1 md:grid-cols-2",
    3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
} as const;

export function JobyResponsiveCardGrid({
    cols = 2,
    gap = "default",
    className,
    children,
    ...props
}: JobyResponsiveCardGridProps) {
    return (
        <div
            data-slot="joby-responsive-grid"
            data-cols={cols}
            className={cn("grid", colMap[cols], gapMap[gap], className)}
            {...props}
        >
            {children}
        </div>
    );
}
