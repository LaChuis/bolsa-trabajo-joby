"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail, ShieldAlert, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordResetAction } from "@/actions/recovery";
import { toast } from "sonner";

export default function MobileRecuperarPage() {
    const [loading, setLoading] = useState(false);
    const [enviado, setEnviado] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [emailIngresado, setEmailIngresado] = useState("");

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        setError(null);

        const idCarga = toast.loading("Enviando solicitud...");
        const formData = new FormData(event.currentTarget);
        const emailVal = formData.get("email") as string;
        setEmailIngresado(emailVal);

        try {
            const result = await requestPasswordResetAction(formData);
            toast.dismiss(idCarga);

            if (result?.error) {
                setError(result.error);
                toast.error("Error", { description: result.error });
            } else if (result?.success) {
                toast.success("Solicitud procesada", {
                    description: result.message,
                });
                setEnviado(true);
            }
        } catch {
            toast.dismiss(idCarga);
            setError("Ocurrió un error inesperado. Intenta de nuevo.");
            toast.error("Error", {
                description: "Ocurrió un error inesperado. Intenta de nuevo.",
            });
        } finally {
            setLoading(false);
        }
    }

    async function handleResend() {
        if (!emailIngresado) return;
        setLoading(true);
        setError(null);
        const idCarga = toast.loading("Reenviando solicitud...");

        const formData = new FormData();
        formData.append("email", emailIngresado);

        try {
            const result = await requestPasswordResetAction(formData);
            toast.dismiss(idCarga);
            if (result?.error) {
                setError(result.error);
                toast.error("Error", { description: result.error });
            } else if (result?.success) {
                toast.success("Correo reenviado", {
                    description:
                        "Se ha enviado un nuevo enlace de recuperación.",
                });
            }
        } catch {
            toast.dismiss(idCarga);
            setError("Ocurrió un error inesperado. Intenta de nuevo.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex flex-col bg-gradient-to-b from-white via-secondary/30 to-secondary/50">
            {/* HEADER */}
            <header className="px-5 pt-6 pb-3 m-safe-top">
                <Link
                    href="/m/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Volver al inicio de sesión
                </Link>
            </header>

            <main className="flex-1 flex items-center justify-center px-5 py-4">
                <div className="w-full max-w-md bg-card border border-border rounded-3xl p-6 shadow-xl shadow-slate-200/40 space-y-6">
                    <div className="text-center space-y-2">
                        <div className="inline-flex w-14 h-14 rounded-2xl bg-primary/10 text-primary items-center justify-center">
                            <KeyRound className="w-7 h-7" />
                        </div>
                        <h1 className="text-2xl font-extrabold tracking-tight">
                            ¿Olvidaste tu contraseña?
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Te enviaremos un enlace seguro para restablecerla.
                        </p>
                    </div>

                    {!enviado ? (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {error && (
                                <div className="p-3.5 bg-destructive/10 text-destructive rounded-2xl text-sm border border-destructive/20 flex items-start gap-2.5">
                                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="font-semibold text-left">
                                            Atención
                                        </p>
                                        <p className="opacity-90 text-left">
                                            {error}
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="email" className="text-xs font-semibold">
                                    Correo institucional
                                </Label>
                                <div className="relative">
                                    <Mail className="absolute inset-y-0 left-3.5 my-auto w-4 h-4 text-muted-foreground pointer-events-none" />
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        inputMode="email"
                                        autoComplete="email"
                                        placeholder="tu.nombre@utchetumal.edu.mx"
                                        className="h-12 ps-10 rounded-xl"
                                        required
                                    />
                                </div>
                            </div>

                            <Button
                                disabled={loading}
                                className="w-full h-12 text-base font-bold rounded-xl shadow-md shadow-primary/20"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Enviando...
                                    </>
                                ) : (
                                    "Enviar enlace de recuperación"
                                )}
                            </Button>
                        </form>
                    ) : (
                        <div className="text-center space-y-4 py-2">
                            <div className="inline-flex w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center mx-auto">
                                <CheckCircle2 className="w-7 h-7" />
                            </div>
                            <div className="p-3.5 bg-emerald-50 text-emerald-700 rounded-2xl text-sm border border-emerald-100">
                                Hemos procesado tu solicitud. Recibirás
                                instrucciones en unos momentos.
                            </div>
                            <p className="text-xs text-muted-foreground">
                                ¿No recibiste el correo? Revisa tu carpeta de
                                spam o correo no deseado.
                            </p>

                            {error && (
                                <div className="p-3 bg-destructive/10 text-destructive rounded-xl text-xs border border-destructive/20">
                                    {error}
                                </div>
                            )}

                            <Button
                                type="button"
                                variant="outline"
                                disabled={loading}
                                onClick={handleResend}
                                className="w-full h-11 text-sm font-semibold rounded-xl"
                            >
                                {loading ? "Reenviando..." : "Reenviar correo"}
                            </Button>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
