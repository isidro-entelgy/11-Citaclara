import { redirect } from "next/navigation";
import { Cabecera } from "@/components/cabecera";
import { FormularioCita } from "@/components/citas/formulario-cita";
import { horasDeInicio } from "@/dominio/reglas-cita";
import { esFechaValida } from "@/dominio/tiempo";
import { obtenerCatalogo } from "@/servidor/catalogo";
import { exigirAcceso } from "@/servidor/sesion";

export default async function NuevaCita({ searchParams }: PageProps<"/citas/nueva">) {
  const { contexto, acceso } = await exigirAcceso();
  const catalogo = await obtenerCatalogo(contexto);
  if (!catalogo.ok) redirect("/entrar");
  const { profesionales, servicios } = catalogo;

  // Lo que venga en la dirección y no sea válido se ignora: se elige en el formulario.
  const { profesional, fecha, hora } = await searchParams;
  const inicial = {
    profesionalId: profesionales.find((p) => p.id === profesional)?.id ?? "",
    fecha: typeof fecha === "string" && esFechaValida(fecha) ? fecha : "",
    hora: horasDeInicio().find((h) => h === hora) ?? "",
  };

  return (
    <>
      <Cabecera acceso={acceso} />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold">Nueva cita</h1>
        <FormularioCita
          key={Object.values(inicial).join()}
          profesionales={profesionales}
          servicios={servicios}
          inicial={inicial}
        />
      </main>
    </>
  );
}
