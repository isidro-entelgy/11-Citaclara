import { LogOut } from "lucide-react";
import { salir } from "@/acciones/acceso";
import { Button } from "@/components/ui/button";
import { formatearFecha } from "@/dominio/formato";
import type { Acceso } from "@/servidor/acceso";
import { VigilanteAcceso } from "./vigilante-acceso";

type Props = {
  /** Acceso de quien navega: con él se ofrece «Salir» y se vigila su caducidad. */
  acceso?: Acceso;
  /** Profesional y fecha (AAAA-MM-DD) que se están viendo, siempre a la vista en la agenda. */
  agenda?: { profesional: string; fecha: string };
};

export function Cabecera({ acceso, agenda }: Props) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
        <p className="font-semibold text-primary">CitaClara</p>
        {agenda && (
          <h1 className="order-last flex basis-full flex-wrap items-baseline gap-x-3 sm:order-none sm:basis-auto">
            <span className="text-lg font-semibold">{agenda.profesional}</span>{" "}
            <span className="text-muted-foreground">{formatearFecha(agenda.fecha)}</span>
          </h1>
        )}
        {acceso && (
          <form action={salir} className="ml-auto">
            <VigilanteAcceso restanteMs={acceso.caducaEn.getTime() - Date.now()} />
            <Button type="submit" variant="ghost">
              <LogOut aria-hidden="true" />
              Salir
            </Button>
          </form>
        )}
      </div>
    </header>
  );
}
