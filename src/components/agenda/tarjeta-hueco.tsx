import { cn } from "cn";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatearHora } from "@/dominio/formato";
import type { HuecoConPropuesta } from "@/dominio/huecos";
import { enMadrid } from "@/dominio/tiempo";
import { alturaPorDuracion, Horas } from "./tramo";

type Props = {
  hueco: HuecoConPropuesta;
  profesionalId: string;
  /** Si es el primero que se puede reservar. */
  siguiente: boolean;
};

export function TarjetaHueco({ hueco, profesionalId, siguiente }: Props) {
  const { propuesta } = hueco;
  return (
    <article
      style={alturaPorDuracion(hueco)}
      className={cn(
        "flex flex-wrap content-start items-start justify-between gap-x-4 gap-y-2 rounded-lg border border-dashed border-input bg-card px-4 py-3",
        siguiente && "border-2 border-primary",
      )}
    >
      <div>
        <Horas inicio={hueco.inicio} fin={hueco.fin} />
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1.5">
            <PlusIcon aria-hidden className="size-4" />
            Libre
          </span>
          {siguiente && <span className="font-semibold text-primary">Siguiente hueco</span>}
        </p>
      </div>
      {propuesta && (
        <Link
          href={`/citas/nueva?${new URLSearchParams({ profesional: profesionalId, ...enMadrid(propuesta) })}`}
          prefetch={false}
          className={cn(buttonVariants({ variant: siguiente ? "default" : "outline" }))}
        >
          Reservar<span className="sr-only"> a las {formatearHora(propuesta)}</span>
        </Link>
      )}
    </article>
  );
}
