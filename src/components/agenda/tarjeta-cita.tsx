import { cn } from "cn";
import { CheckIcon, ClockIcon, UserXIcon, XIcon } from "lucide-react";
import { accionesPermitidas } from "@/dominio/estados-cita";
import type { EstadoCita } from "@/dominio/tipos";
import type { CitaDeAgenda } from "@/servidor/agenda";
import { AccionesCita } from "./acciones-cita";
import { alturaPorDuracion, Horas } from "./tramo";

const ESTADOS: Record<EstadoCita, { texto: string; Icono: typeof ClockIcon; estilo: string }> = {
  reservada: { texto: "Reservada", Icono: ClockIcon, estilo: "bg-accent text-accent-foreground" },
  completada: { texto: "Completada", Icono: CheckIcon, estilo: "bg-muted" },
  cancelada: { texto: "Cancelada", Icono: XIcon, estilo: "" },
  no_asistida: { texto: "No asistida", Icono: UserXIcon, estilo: "" },
};

/** FR-012: el portal y el email comparten etiqueta; recepción conserva la del estado. */
function etiquetaDe({ estado, canceladaDesde }: CitaDeAgenda): string {
  const porElPaciente = canceladaDesde === "portal" || canceladaDesde === "email";
  return porElPaciente ? "Cancelada por el paciente" : ESTADOS[estado].texto;
}

type Props = {
  cita: CitaDeAgenda;
  /** `null` hasta conocer la hora actual: mientras tanto solo se ofrece lo que no depende de ella. */
  ahora: Date | null;
  alCambiar: (citaId: string | null) => void;
};

export const idDeTarjeta = (citaId: string) => `cita-${citaId}`;

export function TarjetaCita({ cita, ahora, alCambiar }: Props) {
  const permitidas = accionesPermitidas(cita, ahora ?? new Date(0));
  const { Icono, estilo } = ESTADOS[cita.estado];
  return (
    <article
      id={idDeTarjeta(cita.id)}
      tabIndex={-1}
      style={alturaPorDuracion(cita)}
      className={cn("rounded-lg border px-4 py-3 wrap-anywhere", estilo)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Horas inicio={cita.inicio} fin={cita.fin} />
        <p className="flex items-center gap-1.5">
          <Icono aria-hidden className="size-4" />
          {etiquetaDe(cita)}
        </p>
      </div>
      <p className="mt-1 font-medium">{cita.paciente}</p>
      <p>{cita.servicio}</p>
      {permitidas.length > 0 && (
        <AccionesCita cita={cita} permitidas={permitidas} alCambiar={alCambiar} />
      )}
    </article>
  );
}
