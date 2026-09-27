import { obtenerIndicadoresPublicos } from "@/lib/indicadoresPublicos";
import { Briefcase, Building2, Users } from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";

export default async function IndicadoresPublicos() {
    const indicadores = await obtenerIndicadoresPublicos();

    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="flex flex-col items-center p-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100/60 text-emerald-700 flex items-center justify-center mb-2">
                    <Users className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    +<AnimatedCounter target={indicadores.estudiantesRegistrados} />
                </div>
                <span className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Estudiantes registrados</span>
            </div>

            <div className="flex flex-col items-center p-3">
                <div className="w-10 h-10 rounded-xl bg-teal-100/60 text-teal-700 flex items-center justify-center mb-2">
                    <Building2 className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    +<AnimatedCounter target={indicadores.empresasVerificadas} />
                </div>
                <span className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Empresas verificadas</span>
            </div>

            <div className="flex flex-col items-center p-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100/60 text-blue-700 flex items-center justify-center mb-2">
                    <Briefcase className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    +<AnimatedCounter target={indicadores.vacantesAbiertas} />
                </div>
                <span className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Vacantes abiertas</span>
            </div>

            <div className="flex flex-col items-center p-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100/60 text-purple-700 flex items-center justify-center mb-2">
                    <span className="text-base font-black">UTCH</span>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    <AnimatedCounter target={100} suffix="%" />
                </div>
                <span className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Convenio institucional</span>
            </div>
        </div>
    );
}
