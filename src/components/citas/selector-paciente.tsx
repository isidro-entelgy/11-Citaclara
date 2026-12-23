"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { buscarPacientes, crearPaciente } from "@/acciones/pacientes";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FALLO_INESPERADO } from "@/dominio/mensajes";
import type { Campo, Paciente } from "@/dominio/tipos";

export type PacienteElegido = Pick<Paciente, "id" | "nombre" | "telefono">;

const ESPERA_MS = 250;

type Props = {
  paciente: PacienteElegido | null;
  alElegir: (paciente: PacienteElegido | null) => void;
  alCaducar: () => void;
  /** Identificador del aviso que explica por qué falta el paciente, si es el caso. */
  idAviso?: string;
};

export function SelectorPaciente({ paciente, alElegir, alCaducar, idAviso }: Props) {
  const [texto, setTexto] = useState("");
  const [encontrados, setEncontrados] = useState<PacienteElegido[]>([]);
  const [estado, setEstado] = useState("");
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ultima = useRef(0);
  const moverFoco = useRef(false);
  const campo = useRef<HTMLInputElement>(null);
  const cambiar = useRef<HTMLButtonElement>(null);

  useEffect(() => () => clearTimeout(espera.current), []);

  // Al elegir o cambiar desaparece el control que tenía el foco: pasa al que ocupa su lugar.
  useEffect(() => {
    if (!moverFoco.current) return;
    moverFoco.current = false;
    (paciente ? cambiar : campo).current?.focus();
  }, [paciente]);

  async function buscar(buscado: string, turno: number) {
    try {
      const resultado = await buscarPacientes(buscado);
      // Si se ha seguido escribiendo, esta respuesta ya no interesa.
      if (turno !== ultima.current) return;
      if (!resultado.ok) {
        if (resultado.motivo === "acceso_caducado") alCaducar();
        else setEstado(resultado.mensaje);
        return;
      }
      const { pacientes, hayMas } = resultado;
      setEncontrados(pacientes);
      if (hayMas) setEstado("Hay más fichas. Escribe algo más para encontrar la que buscas.");
      else if (pacientes.length === 0) setEstado("Ninguna ficha coincide.");
      else setEstado(pacientes.length === 1 ? "1 ficha" : `${pacientes.length} fichas`);
    } catch {
      if (turno === ultima.current) setEstado(FALLO_INESPERADO);
    }
  }

  function escribir(nuevo: string) {
    setTexto(nuevo);
    clearTimeout(espera.current);
    const turno = ++ultima.current;
    if (nuevo.trim()) {
      espera.current = setTimeout(() => buscar(nuevo, turno), ESPERA_MS);
    } else {
      setEncontrados([]);
      setEstado("");
    }
  }

  function elegir(elegido: PacienteElegido | null) {
    escribir("");
    moverFoco.current = true;
    alElegir(elegido);
  }

  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 leading-none font-medium">Paciente</legend>
      {paciente ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-accent px-4 py-2 text-accent-foreground">
          <p className="min-w-0 wrap-anywhere">
            <span className="block font-medium">{paciente.nombre}</span>
            <span className="block tabular-nums">{paciente.telefono}</span>
          </p>
          <Button ref={cambiar} variant="outline" onClick={() => elegir(null)}>
            Cambiar paciente
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-2">
            <Label htmlFor="buscar-paciente" className="font-normal">
              Buscar por nombre o teléfono
            </Label>
            <Input
              ref={campo}
              id="buscar-paciente"
              type="search"
              autoComplete="off"
              value={texto}
              onChange={(e) => escribir(e.target.value)}
              // Intro no debe registrar la cita mientras se busca.
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              aria-invalid={idAviso ? true : undefined}
              aria-describedby={idAviso}
            />
          </div>
          <p role="status" className="text-muted-foreground empty:hidden">
            {estado}
          </p>
          {encontrados.length > 0 && (
            <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border bg-card">
              {encontrados.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => elegir(p)}
                    className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-left wrap-anywhere hover:bg-accent focus-visible:-outline-offset-3"
                  >
                    <span>{p.nombre}</span>{" "}
                    <span className="text-muted-foreground tabular-nums">{p.telefono}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <FichaNueva alCrear={elegir} alCaducar={alCaducar} />
        </>
      )}
    </fieldset>
  );
}

type PropsFicha = { alCrear: (paciente: PacienteElegido) => void; alCaducar: () => void };

function FichaNueva({ alCrear, alCaducar }: PropsFicha) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<{ mensaje: string; campo?: Campo } | null>(null);
  const enCurso = useRef(false);

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    // El diálogo está dentro del alta: sin esto, guardar la ficha registraría también la cita.
    evento.stopPropagation();
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    setError(null);
    const datos = new FormData(evento.currentTarget);
    try {
      const resultado = await crearPaciente({
        nombre: String(datos.get("nombre")),
        telefono: String(datos.get("telefono")),
        email: String(datos.get("email")),
      });
      if (resultado.ok) return alCrear(resultado.paciente);
      if (resultado.motivo === "acceso_caducado") return alCaducar();
      setError(resultado);
    } catch {
      setError({ mensaje: FALLO_INESPERADO });
    }
    enCurso.current = false;
    setGuardando(false);
  }

  const deCampo = (campo: Campo) =>
    error?.campo === campo ? { "aria-invalid": true, "aria-describedby": "aviso-ficha" } : {};

  return (
    <Dialog onOpenChange={() => setError(null)}>
      <DialogTrigger render={<Button variant="outline" className="justify-self-start" />}>
        Nuevo paciente
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="pr-0">Nuevo paciente</DialogTitle>
          <DialogDescription>El nombre y el teléfono son obligatorios.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={guardar} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ficha-nombre">Nombre</Label>
            <Input id="ficha-nombre" name="nombre" autoComplete="off" {...deCampo("nombre")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ficha-telefono">Teléfono</Label>
            <Input
              id="ficha-telefono"
              name="telefono"
              type="tel"
              autoComplete="off"
              {...deCampo("telefono")}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ficha-email">Email (opcional)</Label>
            <Input
              id="ficha-email"
              name="email"
              type="email"
              autoComplete="off"
              {...deCampo("email")}
            />
          </div>
          {error && (
            <Alert variant="destructive" id="aviso-ficha">
              <AlertDescription>{error.mensaje}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose render={<Button variant="outline" />}>Volver</DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar ficha"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
