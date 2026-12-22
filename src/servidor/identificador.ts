const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** PostgreSQL falla al comparar un `uuid` con otro texto: se comprueba antes de consultar. */
export function esIdentificador(texto: string): boolean {
  return UUID.test(texto);
}
