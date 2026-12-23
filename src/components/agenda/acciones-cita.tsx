"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { cambiarEstadoCita } from "@/acciones/citas";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { EstadoFinal } from "@/dominio/estados-cita";
import { FALLO_INESPERADO } from "@/dominio/mensajes";
import type { CitaDeAgenda } from "@/servidor/agenda";
import { pedirClave } from "../vigilante-acceso";
import { Horas } from "./tramo";

const TEXTOS: Record<
  EstadoFinal,
  { boton: string; titulo: string; estado: string; confirmar: string }
> = {
  completada: {
    boton: "Completada",
    titulo: "¿Marcar la cita como completada?",
    estado: "Completada",
    confirmar: "Marcar como completada",
  },
  no_asistida: {
    boton: "No asistida",
    titulo: "¿Marcar la cita como no asistida?",
    estado: "No asistida",
    confirmar: "Marcar como no asistida",
  },
  cancelada: {
    boton: "Cancelar cita",
    titulo: "¿Cancelar la cita?",
    estado: "Cancelada",
    confirmar: "Sí, cancelar la cita",
  },
};

type Props = {
  cita: CitaDeAgenda;
  permitidas: EstadoFinal[];
  /** Recibe la cita que se está cambiando, o `null` si al final no ha cambiado. */
  alCambiar: (citaId: string | null) => void;
};

export function AccionesCita({ cita, permitidas, alCambiar }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  // Se conserva al cerrar, para que el texto no cambie mientras el diálogo desaparece.
  const [elegida, setElegida] = useState<EstadoFinal>("cancelada");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ mensaje: string; definitivo: boolean } | null>(null);
  const enCurso = useRef(false);
  const textos = TEXTOS[elegida];

  function elegir(estado: EstadoFinal) {
    setElegida(estado);
    setError(null);
    setAbierto(true);
  }

  function cerrar() {
    // Mientras se aplica el cambio ya no se puede renunciar a él.
    if (enCurso.current) return;
    setAbierto(false);
    // La cita ha cambiado en otro equipo: se muestra como está ahora.
    if (error?.definitivo) router.refresh();
  }

  async function confirmar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    alCambiar(cita.id);
    try {
      const resultado = await cambiarEstadoCita({ citaId: cita.id, estado: elegida });
      if (resultado.ok) {
        setAbierto(false);
      } else {
        alCambiar(null);
        if (resultado.motivo === "acceso_caducado") return pedirClave();
        const definitivo = resultado.motivo !== "aun_no_empezada";
        setError({ mensaje: resultado.mensaje, definitivo });
      }
    } catch {
      alCambiar(null);
      setError({ mensaje: FALLO_INESPERADO, definitivo: false });
    }
    enCurso.current = false;
    setEnviando(false);
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {permitidas.map((estado) => (
        <Button key={estado} variant="outline" onClick={() => elegir(estado)}>
          {TEXTOS[estado].boton}
        </Button>
      ))}
      <Dialog open={abierto} onOpenChange={(abrir) => !abrir && cerrar()}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="pr-0">{textos.titulo}</DialogTitle>
            <DialogDescription>No se podrá deshacer.</DialogDescription>
          </DialogHeader>
          <div className="wrap-anywhere">
            <Horas inicio={cita.inicio} fin={cita.fin} />
            <p className="font-medium">{cita.paciente}</p>
            <p>
              Pasará a: <strong>{textos.estado}</strong>
            </p>
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error.mensaje}</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="sm:flex-wrap">
            <Button variant="outline" onClick={cerrar} disabled={enviando}>
              Volver
            </Button>
            {!error?.definitivo && (
              <Button onClick={confirmar} disabled={enviando}>
                {enviando ? "Guardando…" : textos.confirmar}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
