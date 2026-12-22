"use client";

import { Button } from "@/components/ui/button";
import { FALLO_INESPERADO } from "@/dominio/mensajes";

export default function FalloInesperado({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div role="alert">
        <h1 className="text-2xl font-semibold">Algo no ha ido bien</h1>
        <p className="mt-2 mb-6">{FALLO_INESPERADO}</p>
      </div>
      <Button onClick={() => retry()}>Intentarlo de nuevo</Button>
    </main>
  );
}
