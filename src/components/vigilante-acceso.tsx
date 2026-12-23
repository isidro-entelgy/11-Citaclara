"use client";

import { useEffect } from "react";
import { tieneAcceso } from "@/acciones/acceso";

const MINUTO_MS = 60_000;

// Next.js conserva en memoria las páginas ya vistas para volver atrás. Estas variables viven lo mismo
// que esa memoria: hasta que el navegador carga la página de nuevo.
let hayDatos = false;
let limite = Number.POSITIVE_INFINITY;

/** Retira los datos de la vista y de la memoria del navegador, y lleva a la entrada. */
export function pedirClave() {
  document.body.hidden = true;
  window.location.replace("/entrar");
}

/** Si se ha llegado hasta aquí sin recargar, la memoria aún guarda páginas con datos. */
export function quedanDatosEnMemoria() {
  return hayDatos;
}

function alMostrarPagina(evento: PageTransitionEvent) {
  // El navegador ha recuperado la página entera, tal como estaba: se vuelve a pedir.
  if (!evento.persisted) return;
  document.body.hidden = true;
  window.location.reload();
}

async function comprobar() {
  if (Date.now() >= limite) return pedirClave();
  try {
    if (!(await tieneAcceso())) pedirClave();
  } catch {
    // Sin conexión no se sabe: se conserva lo que se estaba escribiendo hasta la hora límite.
  }
}

/**
 * Pide la clave cuando termina el acceso, también si se cerró en otra pestaña. Recibe el tiempo que
 * queda, y no la hora, para no depender de que el reloj del equipo esté bien.
 */
export function VigilanteAcceso({ restanteMs }: { restanteMs: number }) {
  useEffect(() => {
    if (!hayDatos) {
      hayDatos = true;
      // No se retiran: al volver atrás, React desmonta la página antes de que lleguen estos avisos.
      window.addEventListener("popstate", comprobar);
      window.addEventListener("pageshow", alMostrarPagina);
    }
    // Una página recuperada de la memoria trae un tiempo antiguo, que no debe alargar el acceso.
    limite = Math.min(limite, Date.now() + restanteMs);

    // Se mira cada minuto porque las esperas largas se detienen si el equipo se suspende.
    let espera: ReturnType<typeof setTimeout>;
    const vigilar = () => {
      const queda = limite - Date.now();
      if (queda <= 0) return pedirClave();
      espera = setTimeout(vigilar, Math.min(queda, MINUTO_MS));
    };
    vigilar();

    const alRecuperar = () => {
      if (document.visibilityState === "visible") comprobar();
    };
    document.addEventListener("visibilitychange", alRecuperar);
    return () => {
      clearTimeout(espera);
      document.removeEventListener("visibilitychange", alRecuperar);
    };
  }, [restanteMs]);

  return null;
}
