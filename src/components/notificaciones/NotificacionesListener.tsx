"use client";

import { useNotificacionesLigeras } from "@/hooks/useNotificacionesLigeras";

export default function NotificacionesListener() {
    useNotificacionesLigeras();
    return null;
}
