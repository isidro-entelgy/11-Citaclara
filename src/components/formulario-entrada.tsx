"use client";

import { useActionState, useEffect, useRef } from "react";
import { entrar } from "@/acciones/acceso";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pedirClave, quedanDatosEnMemoria } from "./vigilante-acceso";

const ID_AVISO = "aviso-clave";

export function FormularioEntrada() {
  const [rechazo, enviar, enviando] = useActionState(entrar, null);
  const campo = useRef<HTMLInputElement>(null);
  const recargar = quedanDatosEnMemoria();

  // Tras salir o caducar se carga la entrada de nuevo, para que «atrás» no recupere la agenda.
  useEffect(() => {
    if (recargar) pedirClave();
  }, [recargar]);

  useEffect(() => {
    if (rechazo) campo.current?.focus();
  }, [rechazo]);

  if (recargar) return null;
  return (
    <form action={enviar} className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor="clave">Clave de la clínica</Label>
        <Input
          ref={campo}
          id="clave"
          name="clave"
          type="password"
          autoComplete="current-password"
          {...(rechazo && { "aria-invalid": true, "aria-describedby": ID_AVISO })}
        />
      </div>
      {rechazo && !enviando && (
        <Alert id={ID_AVISO} variant="destructive">
          <AlertDescription>{rechazo.mensaje}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={enviando} className="sm:justify-self-start">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
