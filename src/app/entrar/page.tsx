import { Cabecera } from "@/components/cabecera";

// Provisional: el formulario de clave llega con la historia 4 (T054).
export default function Entrar() {
  return (
    <>
      <Cabecera />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="mt-2 text-muted-foreground">
          Para ver la agenda hace falta la clave de la clínica.
        </p>
      </main>
    </>
  );
}
