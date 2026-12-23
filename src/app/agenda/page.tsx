import { redirect } from "next/navigation";
import { AgendaDia } from "@/components/agenda/agenda-dia";
import { NavegacionAgenda } from "@/components/agenda/navegacion-agenda";
import { Cabecera } from "@/components/cabecera";
import { enMadrid, esFechaValida } from "@/dominio/tiempo";
import { obtenerAgenda } from "@/servidor/agenda";
import { obtenerCatalogo } from "@/servidor/catalogo";
import { exigirAcceso } from "@/servidor/sesion";

export default async function PaginaAgenda({ searchParams }: PageProps<"/agenda">) {
  const { contexto, acceso } = await exigirAcceso();
  const catalogo = await obtenerCatalogo(contexto);
  if (!catalogo.ok) redirect("/entrar");

  const pedido = await searchParams;
  const fecha =
    typeof pedido.fecha === "string" && esFechaValida(pedido.fecha)
      ? pedido.fecha
      : enMadrid(contexto.reloj()).fecha;
  const { profesionales } = catalogo;
  const profesional = profesionales.find((p) => p.id === pedido.profesional) ?? profesionales[0];
  if (!profesional) {
    return (
      <>
        <Cabecera acceso={acceso} />
        <main className="mx-auto w-full max-w-6xl px-4 py-8">
          <p className="text-muted-foreground">Esta clínica todavía no tiene profesionales.</p>
        </main>
      </>
    );
  }

  const resultado = await obtenerAgenda(contexto, profesional.id, fecha);
  if (!resultado.ok) redirect("/entrar");

  return (
    <>
      <Cabecera acceso={acceso} agenda={{ profesional: profesional.nombre, fecha }} />
      <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <NavegacionAgenda
            profesionales={profesionales}
            profesionalId={profesional.id}
            fecha={fecha}
          />
        </div>
        {/* Con otra clave, cada día y profesional aparece con su transición. */}
        <AgendaDia key={`${profesional.id} ${fecha}`} agenda={resultado.agenda} />
      </main>
    </>
  );
}
