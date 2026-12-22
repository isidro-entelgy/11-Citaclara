import { expect, test } from "@playwright/test";
import { formatearFecha } from "../../src/dominio/formato.ts";
import { enMadrid } from "../../src/dominio/tiempo.ts";
import { crearClinica } from "../utilidades/clinica.ts";

test("[FR-018] sin acceso, la aplicación lleva a la entrada", async ({
  page,
  context,
  baseURL,
}) => {
  for (const ruta of ["/", "/agenda", "/agenda?fecha=2027-01-12"]) {
    await page.goto(ruta);
    await expect(page).toHaveURL("/entrar");
  }

  await context.addCookies([{ name: "acceso", value: "inventado", url: baseURL }]);
  await page.goto("/agenda");
  await expect(page).toHaveURL("/entrar");
});

test("[FR-008] con acceso, la agenda abre hoy con el primer profesional por nombre", async ({
  page,
  context,
  baseURL,
}) => {
  const { contexto, maria } = await crearClinica();
  await context.addCookies([{ name: "acceso", value: contexto.idAcceso, url: baseURL }]);

  await page.goto("/");
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("Jorge");
  await expect(titulo).toContainText(formatearFecha(enMadrid(new Date()).fecha));

  await page.goto(`/agenda?profesional=${maria.id}&fecha=2027-01-12`);
  await expect(titulo).toContainText("María");
  await expect(titulo).toContainText("martes, 12 de enero de 2027");
});

test("[FR-019] la agenda no muestra a un profesional de otra clínica", async ({
  page,
  context,
  baseURL,
}) => {
  const [una, otra] = [await crearClinica(), await crearClinica()];
  await context.addCookies([{ name: "acceso", value: una.contexto.idAcceso, url: baseURL }]);
  await page.goto(`/agenda?profesional=${otra.maria.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Jorge");
});
