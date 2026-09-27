import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { puedeAcceder } from "@/lib/permisosAdmin";

export const dynamic = "force-dynamic";

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    const session = await getSession();
    if (!session) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { rol: true, admin: { select: { esSuperAdmin: true } } },
    });
    if (!usuario || usuario.rol !== "ADMIN" || !usuario.admin) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    if (!puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, "admin.empresas.csf.descargar")) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const { id } = await context.params;
    const empresaId = Number(id);
    if (!Number.isSafeInteger(empresaId) || empresaId < 1) {
        return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
    }

    const documento = await prisma.documentoVerificacionEmpresa.findUnique({
        where: { empresaId },
        select: {
            archivoBase64: true,
            resultado: true,
            empresa: { select: { estatus_verificacion: true } },
        },
    });

    if (
        !documento?.archivoBase64 ||
        documento.resultado !== "PENDIENTE" ||
        documento.empresa.estatus_verificacion !== "PENDIENTE"
    ) {
        return NextResponse.json({ error: "La constancia no está disponible" }, { status: 404 });
    }

    const pdf = new Uint8Array(Buffer.from(documento.archivoBase64, "base64"));

    return new NextResponse(pdf, {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="constancia-fiscal-${empresaId}.pdf"`,
            "Cache-Control": "private, no-store, max-age=0",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox",
        },
    });
}
