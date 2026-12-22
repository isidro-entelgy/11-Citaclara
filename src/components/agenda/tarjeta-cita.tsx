import { cn } from "cn";
import { CheckIcon, ClockIcon, UserXIcon, XIcon } from "lucide-react";
import type { EstadoCita } from "@/dominio/tipos";
import type { CitaDeAgenda } from "@/servidor/agenda";
import { alturaPorDuracion, Horas } from "./tramo";

const ESTADOS: Record<EstadoCita, { texto: string; Icono: typeof ClockIcon; estilo: string }> = {
  reservada: { texto: "Reservada", Icono: ClockIcon, estilo: "bg-accent text-accent-foreground" },
  completada: { texto: "Completada", Icono: CheckIcon, estilo: "bg-muted" },
  cancelada: { texto: "Cancelada", Icono: XIcon, estilo: "" },
  no_asistida: { texto: "No asistida", Icono: UserXIcon, estilo: "" },
};

export function TarjetaCita({ cita }: { cita: CitaDeAgenda }) {
  const { texto, Icono, estilo } = ESTADOS[cita.estado];
  return (
    <article
      style={alturaPorDuracion(cita)}
      className={cn("rounded-lg border px-4 py-3 wrap-anywhere", estilo)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Horas inicio={cita.inicio} fin={cita.fin} />
        <p className="flex items-center gap-1.5">
          <Icono aria-hidden className="size-4" />
          {texto}
        </p>
      </div>
      <p className="mt-1 font-medium">{cita.paciente}</p>
      <p>{cita.servicio}</p>
    </article>
  );
}
