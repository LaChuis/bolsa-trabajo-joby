"use client";

import * as React from "react";
import {
    AlertTriangle,
    Info,
    CircleCheck,
    ShieldAlert,
} from "lucide-react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export type JobyConfirmTone = "danger" | "info" | "success" | "warning";

export interface JobyConfirmDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: React.ReactNode;
    description?: React.ReactNode;
    confirmLabel?: React.ReactNode;
    cancelLabel?: React.ReactNode;
    tone?: JobyConfirmTone;
    loading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel?: () => void;
    contentClassName?: string;
}

const toneStyles: Record<
    JobyConfirmTone,
    { media: string; icon: React.ReactNode }
> = {
    danger: {
        media: "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300",
        icon: <AlertTriangle className="size-7" />,
    },
    warning: {
        media: "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",
        icon: <ShieldAlert className="size-7" />,
    },
    info: {
        media: "bg-sky-100 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300",
        icon: <Info className="size-7" />,
    },
    success: {
        media: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
        icon: <CircleCheck className="size-7" />,
    },
};

export function JobyConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel = "Confirmar",
    cancelLabel = "Cancelar",
    tone = "danger",
    loading,
    onConfirm,
    onCancel,
    contentClassName,
}: JobyConfirmDialogProps) {
    const styles = toneStyles[tone];

    const handleCancel = () => {
        onCancel?.();
        onOpenChange(false);
    };

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent size="sm" className={cn(contentClassName)}>
                <AlertDialogHeader>
                    <AlertDialogMedia className={cn("size-12 rounded-2xl", styles.media)}>
                        {styles.icon}
                    </AlertDialogMedia>
                    <div className="space-y-1.5">
                        <AlertDialogTitle className="text-base">
                            {title}
                        </AlertDialogTitle>
                        {description && (
                            <AlertDialogDescription className="text-xs leading-relaxed">
                                {description}
                            </AlertDialogDescription>
                        )}
                    </div>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel
                        onClick={handleCancel}
                        disabled={loading}
                        className="h-10"
                    >
                        {cancelLabel}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            void onConfirm();
                        }}
                        disabled={loading}
                        variant={tone === "danger" || tone === "warning" ? "destructive" : "default"}
                        className="h-10"
                    >
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
