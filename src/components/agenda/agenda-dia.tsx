"use client";

import { useEffect, useRef, useState } from "react";
import { proponerHoras, siguienteHueco } from "@/dominio/huecos";
import type { Agenda } from "@/servidor/agenda";
import { idDeTarjeta, TarjetaCita } from "./tarjeta-cita";
import { TarjetaHueco } from "./tarjeta-hueco";

const MINUTO_MS = 60_000;

/**
 * Hora actual, ajustada al empezar cada minuto y al recuperar la pestaña (FR-027). Es `null` hasta
 * que la página está activa: mientras tanto vale lo que calculó el servidor.
 */
function useAhora(): Date | null {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>;
    const ajustar = () => {
      clearTimeout(espera);
      setAhora(new Date());
      // Un poco después del minuto en punto, para que las horas exactas ya hayan pasado.
      espera = setTimeout(ajustar, MINUTO_MS - (Date.now() % MINUTO_MS) + 50);
    };
    ajustar();
    document.addEventListener("visibilitychange", ajustar);
    return () => {
      clearTimeout(espera);
      document.removeEventListener("visibilitychange", ajustar);
    };
  }, []);
  return ahora;
}

export function AgendaDia({ agenda }: { agenda: Agenda }) {
  const { profesional, cerrada, citas, noOcupan } = agenda;
  const ahora = useAhora();
  const huecos = ahora ? proponerHoras(agenda.huecos, ahora) : agenda.huecos;
  const siguiente = siguienteHueco(huecos);

  // Al cerrar una cita desaparecen sus botones, y puede cambiar de sección: el foco va con ella.
  const cambiada = useRef<string | null>(null);
  const alCambiar = (citaId: string | null) => {
    cambiada.current = citaId;
  };
  useEffect(() => {
    const cita = [...citas, ...noOcupan].find((c) => c.id === cambiada.current);
    if (!cita || cita.estado === "reservada") return;
    cambiada.current = null;
    document.getElementById(idDeTarjeta(cita.id))?.focus();
  }, [citas, noOcupan]);

  const tramos = [
    ...citas.map((cita) => ({
      clave: cita.id,
      inicio: cita.inicio,
      tarjeta: <TarjetaCita cita={cita} ahora={ahora} alCambiar={alCambiar} />,
    })),
    ...huecos.map((hueco) => ({
      clave: hueco.inicio.toISOString(),
      inicio: hueco.inicio,
      tarjeta: (
        <TarjetaHueco
          hueco={hueco}
          profesionalId={profesional.id}
          siguiente={hueco === siguiente}
        />
      ),
    })),
  ].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());

  return (
    <div className="grid animate-in gap-8 duration-200 fade-in-0">
      {cerrada && (
        <p className="rounded-lg border bg-card px-4 py-6 text-lg font-semibold">
          La clínica está cerrada
        </p>
      )}
      {tramos.length > 0 && (
        <ol aria-label="Horas del día" className="grid gap-2">
          {tramos.map(({ clave, tarjeta }) => (
            <li key={clave}>{tarjeta}</li>
          ))}
        </ol>
      )}
      {noOcupan.length > 0 && (
        <section aria-labelledby="titulo-no-ocupan">
          <h2 id="titulo-no-ocupan" className="mb-3 text-lg font-semibold">
            No ocupan tiempo
          </h2>
          <ul className="grid gap-2">
            {noOcupan.map((cita) => (
              <li key={cita.id}>
                <TarjetaCita cita={cita} ahora={ahora} alCambiar={alCambiar} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
