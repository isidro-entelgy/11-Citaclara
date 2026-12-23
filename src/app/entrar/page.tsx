import { Cabecera } from "@/components/cabecera";
import { FormularioEntrada } from "@/components/formulario-entrada";

export default function Entrar() {
  return (
    <>
      <Cabecera />
      <main className="mx-auto w-full max-w-md px-4 py-8">
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="mt-2 mb-6 text-muted-foreground">
          Para ver la agenda hace falta la clave de la clínica.
        </p>
        <FormularioEntrada />
      </main>
    </>
  );
}
