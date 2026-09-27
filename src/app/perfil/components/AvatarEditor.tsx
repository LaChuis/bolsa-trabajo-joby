"use client";

import { useState, useCallback, useTransition } from "react";
import { createPortal } from "react-dom";
import Cropper from "react-easy-crop";
import { toast } from "sonner";
import { Camera, Trash2, Upload, X } from "lucide-react";
import { getCroppedImg } from "@/lib/cropImage";
import { actualizarFotoPerfil, eliminarFotoPerfil } from "@/actions/perfil";
import { JobyButton, JobyConfirmDialog } from "@/components/joby";

interface AvatarEditorProps {
    fotoActualUrl: string | null;
    iniciales: string;
}

interface CroppedArea {
    x: number;
    y: number;
    width: number;
    height: number;
}

export default function AvatarEditor({
    fotoActualUrl,
    iniciales,
}: AvatarEditorProps) {
    const [modalAbierto, setModalAbierto] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [showConfirmDelete, setShowConfirmDelete] = useState(false);

    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<CroppedArea | null>(null);

    const [isPendingUpload, startTransitionUpload] = useTransition();
    const [isPendingDelete, startTransitionDelete] = useTransition();

    useState(() => {
        setMounted(true);
        return mounted;
    });

    const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const file = e.target.files[0];
            if (!file.type.includes("image/")) {
                toast.error("Solo se permiten imágenes");
                return;
            }
            const imageDataUrl = URL.createObjectURL(file);
            setImageSrc(imageDataUrl);
            setModalAbierto(true);
        }
    };

    const onCropComplete = useCallback((_croppedArea: unknown, pixels: CroppedArea) => {
        setCroppedAreaPixels(pixels);
    }, []);

    const handleGuardarFoto = () => {
        if (!imageSrc || !croppedAreaPixels) return;

        startTransitionUpload(async () => {
            const idCarga = toast.loading("Procesando y guardando imagen...");
            try {
                const croppedFile = await getCroppedImg(
                    imageSrc,
                    croppedAreaPixels,
                    400,
                    400
                );
                const formData = new FormData();
                formData.append("foto", croppedFile);
                const result = await actualizarFotoPerfil(formData);
                if (result.error) {
                    toast.error(result.error, { id: idCarga });
                } else {
                    toast.success("Foto de perfil actualizada", { id: idCarga });
                    setModalAbierto(false);
                    setImageSrc(null);
                }
            } catch {
                toast.error("Error al procesar la imagen", { id: idCarga });
            }
        });
    };

    const handleEliminarFoto = () => {
        startTransitionDelete(async () => {
            const idCarga = toast.loading("Eliminando foto...");
            try {
                const result = await eliminarFotoPerfil();
                if (result.error) {
                    toast.error(result.error, { id: idCarga });
                } else {
                    toast.success("Foto eliminada", { id: idCarga });
                    setShowConfirmDelete(false);
                }
            } catch {
                toast.error("Error al eliminar la foto", { id: idCarga });
            }
        });
    };

    const cerrarModal = () => {
        setModalAbierto(false);
        setImageSrc(null);
    };

    return (
        <>
            <div className="relative group shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-card p-1 shadow-soft relative overflow-hidden ring-1 ring-border">
                    <div className="w-full h-full bg-muted rounded-xl flex items-center justify-center overflow-hidden">
                        {fotoActualUrl ? (
                            <img
                                src={fotoActualUrl}
                                alt="Foto de perfil"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="text-3xl font-extrabold text-muted-foreground">
                                {iniciales}
                            </span>
                        )}
                    </div>

                    <label className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer rounded-xl m-1">
                        <Camera className="size-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">
                            Cambiar
                        </span>
                        <input
                            type="file"
                            accept="image/png, image/jpeg, image/webp"
                            className="hidden"
                            onChange={onFileChange}
                        />
                    </label>
                </div>

                {fotoActualUrl && (
                    <button
                        onClick={() => setShowConfirmDelete(true)}
                        aria-label="Eliminar foto"
                        className="absolute -bottom-1 -right-1 bg-card border border-rose-200 text-rose-500 p-2 rounded-full shadow-soft hover:bg-rose-50 hover:text-rose-600 transition-all"
                    >
                        <Trash2 className="size-3.5" />
                    </button>
                )}
            </div>

            {mounted &&
                modalAbierto &&
                imageSrc &&
                createPortal(
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 animate-in fade-in duration-200">
                        <div className="bg-card rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col border border-border">
                            <div className="flex items-center justify-between p-4 border-b border-border">
                                <h3 className="font-extrabold text-foreground text-base">
                                    Ajustar foto de perfil
                                </h3>
                                <button
                                    onClick={cerrarModal}
                                    className="size-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <div className="relative h-64 bg-stone-900 w-full">
                                <Cropper
                                    image={imageSrc}
                                    crop={crop}
                                    zoom={zoom}
                                    aspect={1}
                                    cropShape="rect"
                                    onCropChange={setCrop}
                                    onZoomChange={setZoom}
                                    onCropComplete={onCropComplete}
                                />
                            </div>

                            <div className="p-4 border-b border-border">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 block">
                                    Zoom
                                </label>
                                <input
                                    type="range"
                                    value={zoom}
                                    min={1}
                                    max={3}
                                    step={0.1}
                                    onChange={(e) =>
                                        setZoom(Number(e.target.value))
                                    }
                                    className="w-full accent-primary"
                                />
                            </div>

                            <div className="flex justify-end gap-2 p-4 bg-muted/30">
                                <JobyButton
                                    variant="ghost"
                                    onClick={cerrarModal}
                                    disabled={isPendingUpload}
                                >
                                    Cancelar
                                </JobyButton>
                                <JobyButton
                                    variant="primary"
                                    loading={isPendingUpload}
                                    loadingText="Guardando..."
                                    onClick={handleGuardarFoto}
                                    leftIcon={<Upload className="size-4" />}
                                >
                                    Guardar foto
                                </JobyButton>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            <JobyConfirmDialog
                open={showConfirmDelete}
                onOpenChange={setShowConfirmDelete}
                title="¿Eliminar foto actual?"
                description="Tu perfil volverá a mostrar tus iniciales."
                confirmLabel={isPendingDelete ? "Eliminando..." : "Sí, eliminar"}
                tone="danger"
                loading={isPendingDelete}
                onConfirm={handleEliminarFoto}
            />
        </>
    );
}
