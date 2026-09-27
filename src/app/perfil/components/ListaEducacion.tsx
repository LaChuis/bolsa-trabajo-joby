"use client";

import { useState, useTransition } from "react";
import { Plus, Edit2, Trash2, Calendar, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { eliminarEducacion } from "@/actions/perfil";
import ModalEducacion from "./ModalEducacion";
import {
    JobyButton,
    JobyBadge,
    JobyEmptyState,
    JobyConfirmDialog,
} from "@/components/joby";

type EducacionExtra = {
    id: number;
    titulo: string;
    institucion: string;
    año: number | null;
};

const LIMITE_INICIAL = 2;

export default function ListaEducacion({
    educacion,
}: {
    educacion: EducacionExtra[];
}) {
    const [mostrarTodos, setMostrarTodos] = useState(false);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [educacionEditando, setEducacionEditando] = useState<EducacionExtra | null>(null);
    const [educacionAEliminar, setEducacionAEliminar] = useState<EducacionExtra | null>(null);

    const [, startTransition] = useTransition();

    const educacionVisibles = mostrarTodos
        ? educacion
        : educacion.slice(0, LIMITE_INICIAL);

    const abrirParaCrear = () => {
        setEducacionEditando(null);
        setModalAbierto(true);
    };

    const abrirParaEditar = (edu: EducacionExtra) => {
        setEducacionEditando(edu);
        setModalAbierto(true);
    };

    const handleEliminar = () => {
        if (!educacionAEliminar) return;
        const id = educacionAEliminar.id;
        startTransition(async () => {
            const idCarga = toast.loading("Eliminando educación...");
            const res = await eliminarEducacion(id);
            if (res.error) {
                toast.error(res.error, { id: idCarga });
            } else {
                toast.success("Educación eliminada", { id: idCarga });
            }
            setEducacionAEliminar(null);
        });
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h3 className="text-base font-extrabold text-foreground">
                        Educación y Certificaciones
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        TSU, cursos, diplomados y certificaciones
                    </p>
                </div>
                <JobyButton
                    variant="soft"
                    size="sm"
                    onClick={abrirParaCrear}
                    leftIcon={<Plus className="size-4" />}
                >
                    Añadir
                </JobyButton>
            </div>

            {educacion.length === 0 ? (
                <JobyEmptyState
                    tone="primary"
                    icon={<GraduationCap className="size-7" />}
                    title="Sin formación registrada"
                    description="Añade tu TSU, cursos, diplomados o certificaciones para enriquecer tu CV."
                    action={
                        <JobyButton
                            variant="primary"
                            size="default"
                            onClick={abrirParaCrear}
                            leftIcon={<Plus className="size-4" />}
                        >
                            Añadir mi formación
                        </JobyButton>
                    }
                />
            ) : (
                <div className="space-y-3">
                    {educacionVisibles.map((edu) => (
                        <div
                            key={edu.id}
                            className="group relative p-4 sm:p-5 border border-border bg-card rounded-2xl shadow-soft hover:border-primary/30 hover:shadow-elev transition-all"
                        >
                            <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button
                                    onClick={() => abrirParaEditar(edu)}
                                    aria-label="Editar educación"
                                    className="size-8 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors flex items-center justify-center"
                                >
                                    <Edit2 className="size-4" />
                                </button>
                                <button
                                    onClick={() =>
                                        setEducacionAEliminar(edu)
                                    }
                                    aria-label="Eliminar educación"
                                    className="size-8 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors flex items-center justify-center"
                                >
                                    <Trash2 className="size-4" />
                                </button>
                            </div>

                            <h4 className="font-bold text-foreground pr-16 text-base leading-tight">
                                {edu.titulo}
                            </h4>

                            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                                <JobyBadge tone="blue" size="default">
                                    <GraduationCap className="size-3" /> {edu.institucion}
                                </JobyBadge>
                                {edu.año && (
                                    <span className="flex items-center gap-1 text-muted-foreground">
                                        <Calendar className="size-3" />
                                        {edu.año}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}

                    {educacion.length > LIMITE_INICIAL && (
                        <JobyButton
                            variant="ghost"
                            size="sm"
                            onClick={() => setMostrarTodos(!mostrarTodos)}
                            className="w-full"
                        >
                            {mostrarTodos
                                ? "Mostrar menos"
                                : `Ver toda la educación (${educacion.length})`}
                        </JobyButton>
                    )}
                </div>
            )}

            {modalAbierto && (
                <ModalEducacion
                    educacionInicial={educacionEditando}
                    onClose={() => setModalAbierto(false)}
                />
            )}

            <JobyConfirmDialog
                open={!!educacionAEliminar}
                onOpenChange={(o) => !o && setEducacionAEliminar(null)}
                title="¿Eliminar educación?"
                description={
                    educacionAEliminar
                        ? `Se eliminará "${educacionAEliminar.titulo}" de tu perfil.`
                        : undefined
                }
                confirmLabel="Sí, eliminar"
                tone="danger"
                onConfirm={handleEliminar}
            />
        </div>
    );
}
