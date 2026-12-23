"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { crearCita } from "@/acciones/citas";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatearFecha, formatearHora, formatearPrecio } from "@/dominio/formato";
import { FALLO_INESPERADO } from "@/dominio/mensajes";
import { calcularFin, horasDeInicio, ofrece } from "@/dominio/reglas-cita";
import { esFechaValida, instanteEnMadrid } from "@/dominio/tiempo";
import type { Campo, Profesional, Servicio } from "@/dominio/tipos";
import { pedirClave } from "../vigilante-acceso";
import { type PacienteElegido, SelectorPaciente } from "./selector-paciente";

const ID_AVISO = "aviso-cita";
const HORAS = horasDeInicio().map((hora) => ({ value: hora, label: hora.replace(/^0/, "") }));

type Props = {
  profesionales: Profesional[];
  servicios: Servicio[];
  /** Valores ya comprobados; vacíos si no se han indicado. */
  inicial: { profesionalId: string; fecha: string; hora: string };
};

export function FormularioCita({ profesionales, servicios, inicial }: Props) {
  const router = useRouter();
  const [profesionalId, setProfesionalId] = useState(inicial.profesionalId);
  const [servicioId, setServicioId] = useState("");
  const [paciente, setPaciente] = useState<PacienteElegido | null>(null);
  const [fecha, setFecha] = useState(inicial.fecha);
  const [hora, setHora] = useState(inicial.hora);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ mensaje: string; campo?: Campo } | null>(null);
  const enCurso = useRef(false);
  const aviso = useRef<HTMLDivElement>(null);

  const profesional = profesionales.find((p) => p.id === profesionalId);
  const ofrecidos = profesional ? servicios.filter((s) => ofrece(profesional, s)) : [];
  const servicio = ofrecidos.find((s) => s.id === servicioId);

  // El botón pierde el foco al desactivarse; el aviso lo recoge y queda a la vista.
  useEffect(() => {
    if (error) aviso.current?.focus();
  }, [error]);

  function elegirProfesional(id: string) {
    setProfesionalId(id);
    const nuevo = profesionales.find((p) => p.id === id);
    if (nuevo && servicio && !ofrece(nuevo, servicio)) setServicioId("");
  }

  async function registrar(evento: FormEvent) {
    evento.preventDefault();
    // El estado tarda en llegar al botón: esto detiene una segunda pulsación inmediata.
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      const resultado = await crearCita({
        profesionalId,
        servicioId,
        pacienteId: paciente?.id ?? "",
        fecha,
        hora,
      });
      // En ambos casos se sale de la página, así que el botón sigue desactivado.
      if (resultado.ok) {
        return router.push(`/agenda?${new URLSearchParams({ profesional: profesionalId, fecha })}`);
      }
      if (resultado.motivo === "acceso_caducado") return pedirClave();
      setError(resultado);
    } catch {
      setError({ mensaje: FALLO_INESPERADO });
    }
    enCurso.current = false;
    setEnviando(false);
  }

  const deCampo = (campo: Campo) =>
    error?.campo === campo ? { "aria-invalid": true, "aria-describedby": ID_AVISO } : {};

  return (
    <form noValidate onSubmit={registrar} className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor="profesional">Profesional</Label>
        <Select
          items={profesionales.map((p) => ({ value: p.id, label: p.nombre }))}
          value={profesionalId || null}
          onValueChange={(id) => id && elegirProfesional(id)}
        >
          <SelectTrigger id="profesional" className="w-full" {...deCampo("profesional")}>
            <SelectValue placeholder="Elige un profesional" />
          </SelectTrigger>
          <SelectContent>
            {profesionales.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="servicio">Servicio</Label>
        <Select
          items={ofrecidos.map((s) => ({ value: s.id, label: s.nombre }))}
          value={servicio?.id ?? null}
          onValueChange={(id) => id && setServicioId(id)}
          disabled={!profesional}
        >
          <SelectTrigger id="servicio" className="w-full" {...deCampo("servicio")}>
            <SelectValue
              placeholder={profesional ? "Elige un servicio" : "Elige antes un profesional"}
            />
          </SelectTrigger>
          <SelectContent>
            {ofrecidos.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <SelectorPaciente
        paciente={paciente}
        alElegir={setPaciente}
        alCaducar={pedirClave}
        idAviso={error?.campo === "paciente" ? ID_AVISO : undefined}
      />

      <div className="grid items-start gap-6 sm:grid-cols-2">
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="fecha">Día</Label>
          <Input
            id="fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            aria-describedby="fecha-completa"
            {...deCampo("fecha")}
          />
          {/* El campo usa el orden de día y mes del navegador; escrita así solo se lee de una forma. */}
          <p id="fecha-completa" className="text-muted-foreground empty:hidden">
            {esFechaValida(fecha) && formatearFecha(fecha)}
          </p>
        </div>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="hora">Hora</Label>
          <Select
            items={HORAS}
            value={hora || null}
            onValueChange={(nueva) => nueva && setHora(nueva)}
          >
            <SelectTrigger id="hora" className="w-full tabular-nums" {...deCampo("hora")}>
              <SelectValue placeholder="Elige una hora" />
            </SelectTrigger>
            <SelectContent className="tabular-nums">
              {HORAS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Resumen servicio={servicio} fecha={fecha} hora={hora} />

      {error && (
        <Alert ref={aviso} id={ID_AVISO} variant="destructive" tabIndex={-1}>
          <AlertDescription>{error.mensaje}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={enviando} className="sm:justify-self-start">
        {enviando ? "Registrando…" : "Registrar cita"}
      </Button>
    </form>
  );
}

type PropsResumen = { servicio: Servicio | undefined; fecha: string; hora: string };

/** Lo que se va a registrar, con el fin calculado (FR-002). */
function Resumen({ servicio, fecha, hora }: PropsResumen) {
  const inicio = esFechaValida(fecha) && hora ? instanteEnMadrid(fecha, hora) : null;
  return (
    <section aria-labelledby="titulo-resumen" className="rounded-lg border bg-card p-4">
      <h2 id="titulo-resumen" className="font-semibold">
        Resumen
      </h2>
      {servicio && inicio ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt className="text-muted-foreground">Día</dt>
          <dd>{formatearFecha(fecha)}</dd>
          <dt className="text-muted-foreground">Inicio</dt>
          <dd>
            <time className="font-semibold">{formatearHora(inicio)}</time>
          </dd>
          <dt className="text-muted-foreground">Fin</dt>
          <dd>
            <time className="font-semibold">{formatearHora(calcularFin(inicio, servicio))}</time>
          </dd>
          <dt className="text-muted-foreground">Duración</dt>
          <dd>{servicio.duracionMin} min</dd>
          <dt className="text-muted-foreground">Precio</dt>
          <dd>{formatearPrecio(servicio.precioCentimos)}</dd>
        </dl>
      ) : (
        <p className="mt-2 text-muted-foreground">
          Elige el servicio, el día y la hora para ver cuándo termina y cuánto cuesta.
        </p>
      )}
    </section>
  );
}
