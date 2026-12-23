"use client";

import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { esFechaValida, sumarDias } from "@/dominio/tiempo";
import type { Profesional } from "@/dominio/tipos";

const ESPERA_MS = 400;

type Props = { profesionales: Profesional[]; profesionalId: string; fecha: string };

/** Sin fecha, la agenda abre hoy: así «Hoy» acierta aunque la página lleve abierta desde ayer. */
function direccion(profesional: string, fecha?: string): string {
  return `/agenda?${new URLSearchParams(fecha ? { profesional, fecha } : { profesional })}`;
}

export function NavegacionAgenda({ profesionales, profesionalId, fecha }: Props) {
  return (
    <nav aria-label="Profesional y día" className="grid gap-6">
      <section aria-labelledby="titulo-dia" className="grid gap-3">
        <h2 id="titulo-dia" className="font-semibold">
          Día
        </h2>
        <div className="flex gap-2">
          <Link
            href={direccion(profesionalId, sumarDias(fecha, -1))}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", className: "gap-1 px-2" }))}
          >
            <ChevronLeftIcon aria-hidden />
            <span>
              <span className="sr-only">Día </span>
              <span className="capitalize">anterior</span>
            </span>
          </Link>
          <Link
            href={direccion(profesionalId)}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", className: "flex-1 px-2" }))}
          >
            Hoy
          </Link>
          <Link
            href={direccion(profesionalId, sumarDias(fecha, 1))}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", className: "gap-1 px-2" }))}
          >
            <span>
              <span className="sr-only">Día </span>
              <span className="capitalize">siguiente</span>
            </span>
            <ChevronRightIcon aria-hidden />
          </Link>
        </div>
        <CampoFecha profesionalId={profesionalId} fecha={fecha} />
      </section>

      <section aria-labelledby="titulo-profesionales" className="grid gap-3">
        <h2 id="titulo-profesionales" className="font-semibold">
          Profesional
        </h2>
        <ul className="flex flex-wrap gap-2 lg:flex-col">
          {profesionales.map(({ id, nombre, especialidad }) => (
            <li key={id}>
              <Link
                href={direccion(id, fecha)}
                prefetch={false}
                aria-current={id === profesionalId ? "true" : undefined}
                className="flex min-h-11 flex-col justify-center rounded-lg border border-input px-4 py-1.5 transition-colors hover:bg-muted aria-[current]:border-primary aria-[current]:bg-accent aria-[current]:text-accent-foreground"
              >
                <span className="font-medium">{nombre}</span>{" "}
                <span className="text-sm">{especialidad}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </nav>
  );
}

function CampoFecha({ profesionalId, fecha }: Omit<Props, "profesionales">) {
  const router = useRouter();
  // Lo que se está escribiendo manda sobre la fecha visible hasta salir del campo.
  const [borrador, setBorrador] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(espera.current), []);

  function ir(nueva: string) {
    clearTimeout(espera.current);
    if (esFechaValida(nueva) && nueva !== fecha) router.push(direccion(profesionalId, nueva));
  }

  function escribir(nueva: string) {
    setBorrador(nueva);
    clearTimeout(espera.current);
    // Con el teclado, el campo pasa por fechas intermedias: se espera a que se termine de escribir.
    espera.current = setTimeout(() => ir(nueva), ESPERA_MS);
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor="ir-a-fecha" className="font-normal">
        Ir a otro día
      </Label>
      <Input
        id="ir-a-fecha"
        type="date"
        value={borrador ?? fecha}
        onChange={(e) => escribir(e.target.value)}
        onBlur={() => {
          if (borrador !== null) ir(borrador);
          setBorrador(null);
        }}
      />
    </div>
  );
}
