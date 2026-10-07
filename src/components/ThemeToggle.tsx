"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Tema = "light" | "dark" | "system";

const OPCIONES: Array<{
    id: Tema;
    label: string;
    icon: React.ReactNode;
    descripcion: string;
}> = [
    {
        id: "light",
        label: "Claro",
        icon: <Sun className="size-4" />,
        descripcion: "Tema brillante siempre",
    },
    {
        id: "dark",
        label: "Oscuro",
        icon: <Moon className="size-4" />,
        descripcion: "Tema oscuro siempre",
    },
    {
        id: "system",
        label: "Sistema",
        icon: <Monitor className="size-4" />,
        descripcion: "Sigue el sistema operativo",
    },
];

export function ThemeToggle({ className }: { className?: string }) {
    const { theme, setTheme, resolvedTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    // Antes de hidratar mostramos un placeholder del mismo tamaño para evitar layout shift.
    if (!mounted) {
        return (
            <button
                type="button"
                aria-label="Cambiar tema"
                className={cn(
                    "size-9 rounded-xl border border-border bg-card text-muted-foreground",
                    className
                )}
            />
        );
    }

    const actual: Tema = (theme as Tema) ?? "system";
    const esOscuro = resolvedTheme === "dark";

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Cambiar tema"
                    className={cn(
                        "size-9 rounded-xl border border-border bg-card hover:bg-muted",
                        "text-muted-foreground hover:text-foreground",
                        "flex items-center justify-center transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                        className
                    )}
                >
                    <span className="relative inline-flex size-4 items-center justify-center overflow-hidden">
                        <Sun
                            data-state={esOscuro ? "inactive" : "active"}
                            aria-hidden="true"
                            className={cn(
                                "absolute inset-0 size-4",
                                "motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out",
                                "data-[state=active]:opacity-100 data-[state=active]:rotate-0 data-[state=active]:scale-100",
                                "data-[state=inactive]:opacity-0 data-[state=inactive]:rotate-90 data-[state=inactive]:scale-75"
                            )}
                        />
                        <Moon
                            data-state={esOscuro ? "active" : "inactive"}
                            aria-hidden="true"
                            className={cn(
                                "absolute inset-0 size-4",
                                "motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out",
                                "data-[state=active]:opacity-100 data-[state=active]:rotate-0 data-[state=active]:scale-100",
                                "data-[state=inactive]:opacity-0 data-[state=inactive]:-rotate-90 data-[state=inactive]:scale-75"
                            )}
                        />
                    </span>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[14rem]">
                <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    Apariencia
                </DropdownMenuLabel>
                {OPCIONES.map((op) => {
                    const activo = actual === op.id;
                    return (
                        <DropdownMenuItem
                            key={op.id}
                            onSelect={() => setTheme(op.id)}
                            className={cn(
                                "flex items-start gap-2.5 py-2 cursor-pointer",
                                activo && "bg-accent text-accent-foreground"
                            )}
                        >
                            <span
                                className={cn(
                                    "mt-0.5 shrink-0",
                                    activo ? "text-primary" : "text-muted-foreground"
                                )}
                            >
                                {op.icon}
                            </span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-sm font-semibold leading-tight">
                                    {op.label}
                                </span>
                                <span className="block text-[11px] text-muted-foreground leading-snug">
                                    {op.descripcion}
                                </span>
                            </span>
                            {activo && (
                                <span className="mt-0.5 size-1.5 rounded-full bg-primary shrink-0" />
                            )}
                        </DropdownMenuItem>
                    );
                })}
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 text-[10px] text-muted-foreground">
                    El tema se guarda en este dispositivo.
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
