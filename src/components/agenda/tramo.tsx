import { formatearHora } from "@/dominio/formato";

type Props = { inicio: Date; fin: Date };

/** Inicio y fin, lo primero que se ve en cada tarjeta. */
export function Horas({ inicio, fin }: Props) {
  return (
    <p className="text-lg font-semibold whitespace-nowrap">
      <time dateTime={inicio.toISOString()}>{formatearHora(inicio)}</time>
      {" – "}
      <time dateTime={fin.toISOString()}>{formatearHora(fin)}</time>
    </p>
  );
}

/** La altura orienta sobre la duración. Es un mínimo: nunca recorta el texto. */
export function alturaPorDuracion({ inicio, fin }: Props): { minHeight: string } {
  const minutos = (fin.getTime() - inicio.getTime()) / 60_000;
  return { minHeight: `${Math.min(minutos / 10, 14)}rem` };
}
