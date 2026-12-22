import { redirect } from "next/navigation";
import { Cabecera } from "@/components/cabecera";
import { enMadrid, esFechaValida } from "@/dominio/tiempo";
import { obtenerProfesionales } from "@/servidor/catalogo";
import { exigirAcceso } from "@/servidor/sesion";

// Provisional: las citas y los huecos llegan con la historia 2 (T044).
export default async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const { contexto } = await exigirAcceso();
  const catalogo = await obtenerProfesionales(contexto);
  if (!catalogo.ok) redirect("/entrar");

  const pedido = await searchParams;
  const fecha =
    typeof pedido.fecha === "string" && esFechaValida(pedido.fecha)
      ? pedido.fecha
      : enMadrid(contexto.reloj()).fecha;
  const { profesionales } = catalogo;
  const profesional = profesionales.find((p) => p.id === pedido.profesional) ?? profesionales[0];

  return (
    <>
      <Cabecera agenda={profesional && { profesional: profesional.nombre, fecha }} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <p className="text-muted-foreground">
          {profesional
            ? "Aquí se verán las citas y los huecos del día."
            : "Esta clínica todavía no tiene profesionales."}
        </p>
      </main>
    </>
  );
}
