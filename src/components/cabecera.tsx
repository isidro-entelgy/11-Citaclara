import { formatearFecha } from "@/dominio/formato";

type Props = {
  /** Profesional y fecha (AAAA-MM-DD) que se están viendo, siempre a la vista en la agenda. */
  agenda?: { profesional: string; fecha: string };
};

export function Cabecera({ agenda }: Props) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
        <p className="font-semibold text-primary">CitaClara</p>
        {agenda && (
          <h1 className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-lg font-semibold">{agenda.profesional}</span>{" "}
            <span className="text-muted-foreground">{formatearFecha(agenda.fecha)}</span>
          </h1>
        )}
      </div>
    </header>
  );
}
