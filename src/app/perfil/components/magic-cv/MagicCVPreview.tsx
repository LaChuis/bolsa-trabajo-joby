"use client";

import { memo, useMemo, type ComponentProps, type ReactElement } from "react";
import { BlobProvider } from "@react-pdf/renderer";
import { Loader2, FileText, Sparkles } from "lucide-react";
import { PlantillaCV, type CVData } from "@/lib/pdf/PlantillaCV";

function PreviewSkeleton({ message }: { message: string }) {
    return (
        <div className="flex items-center justify-center h-full w-full bg-gradient-to-br from-slate-100 to-slate-200">
            <div className="flex flex-col items-center gap-3 text-slate-500">
                <div className="relative">
                    <div className="absolute inset-0 bg-teal-400 blur-2xl opacity-30 animate-pulse rounded-full" />
                    <div className="relative w-12 h-12 rounded-2xl bg-white shadow-lg flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
                    </div>
                </div>
                <p className="text-xs font-semibold">{message}</p>
            </div>
        </div>
    );
}

export interface PreviewData {
    data: CVData;
    accentColor: string;
    showPhoto: boolean;
    templateInfo: { base: string; variante: string; sections: { id: string; visible: boolean }[] };
    styling: {
        fontSize: 'sm' | 'md' | 'lg';
        lineSpacing: 'compact' | 'normal' | 'spacious';
        fontFamily: 'Helvetica' | 'Times-Roman' | 'Courier';
        singlePage: boolean;
        showCarrera: boolean;
        hiddenExperiences: number[];
        hiddenProjects: number[];
        hiddenEducations: number[];
    };
}

export interface MagicCVPreviewProps {
    previewData: PreviewData | null;
}

function MagicCVPreviewImpl({ previewData }: MagicCVPreviewProps) {
    const documentoCV = useMemo<ReactElement | null>(() => {
        if (!previewData) return null;
        const orderKey = previewData.templateInfo.sections
            .map(s => s.id + (s.visible ? '1' : '0'))
            .join('-');
        return (
            <PlantillaCV
                key={orderKey}
                data={previewData.data}
                accentColor={previewData.accentColor}
                showPhoto={previewData.showPhoto}
                templateInfo={previewData.templateInfo}
                styling={previewData.styling}
            />
        );
    }, [previewData]);

    // Key estable para el iframe: solo cambia cuando hay un cambio REAL en la
    // data (no en cada re-render). Esto evita que el navegador recargue el PDF
    // completo si las referencias son iguales (mismo object shape tras varios renders).
    const previewSignature = useMemo(() => {
        if (!previewData) return "empty";
        const { data, accentColor, showPhoto, templateInfo, styling } = previewData;
        return JSON.stringify({
            bio: data?.bio,
            exp: data?.experiencias?.length,
            projs: data?.proyectos?.length,
            edus: data?.educacion_extra?.length,
            habs: data?.habilidades?.length,
            idiomas: data?.idiomas?.length,
            accentColor,
            showPhoto,
            tpl: `${templateInfo.base}_${templateInfo.variante}`,
            sections: templateInfo.sections.map(s => `${s.id}:${s.visible}`).join(","),
            styling: `${styling.fontSize}-${styling.lineSpacing}-${styling.fontFamily}-${styling.singlePage}-${styling.showCarrera}`,
            hiddenE: styling.hiddenExperiences?.join(","),
            hiddenP: styling.hiddenProjects?.join(","),
            hiddenEd: styling.hiddenEducations?.join(","),
        });
    }, [previewData]);

    if (!previewData || !documentoCV) {
        return (
            <div className="absolute inset-3 sm:inset-6 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col">
                <div className="relative h-9 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 flex items-center px-4 gap-2 shrink-0">
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <div className="ml-auto flex items-center gap-1 text-[9px] font-bold text-slate-400">
                        <Sparkles className="w-3 h-3" />
                        <span>Joby PDF Engine</span>
                    </div>
                </div>
                <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                        <FileText className="w-8 h-8 text-slate-300" strokeWidth={1.5} />
                        <p className="text-xs font-medium">Cargando vista previa…</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="absolute inset-3 sm:inset-6 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col">
            <div className="relative h-9 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 flex items-center px-4 gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                    Live Preview
                </div>
                <div className="ml-auto flex items-center gap-1 text-[9px] font-bold text-slate-400">
                    <Sparkles className="w-3 h-3" />
                    <span>Joby PDF Engine</span>
                </div>
            </div>

            <BlobProvider document={documentoCV as ComponentProps<typeof BlobProvider>["document"]}>
                {({ url, loading }) => {
                    if (loading || !url) {
                        return <PreviewSkeleton message="Generando vista previa…" />;
                    }
                    return (
                        <iframe
                            key={previewSignature}
                            src={url}
                            title="Vista previa del CV"
                            className="flex-1 w-full border-none bg-gray-50"
                        />
                    );
                }}
            </BlobProvider>
        </div>
    );
}

export const MagicCVPreview = memo(MagicCVPreviewImpl);
