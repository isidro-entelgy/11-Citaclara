import type { Profesional, Servicio } from "../dominio/tipos.ts";

/** Lo que FR-022 fija para Clínica Eleva. Las personas son ficticias. */
export const CLINICA = "Clínica Eleva";

export const PROFESIONALES: Omit<Profesional, "id">[] = [
  { nombre: "María", especialidad: "Fisioterapia" },
  { nombre: "Jorge", especialidad: "Fisioterapia" },
  { nombre: "Lucía", especialidad: "Nutrición" },
];

type ServicioDeDemo = Omit<Servicio, "id"> & { primeraVisita: boolean };

export const SERVICIOS: ServicioDeDemo[] = [
  {
    nombre: "Sesión de fisioterapia",
    especialidad: "Fisioterapia",
    duracionMin: 45,
    precioCentimos: 4000,
    primeraVisita: false,
  },
  {
    nombre: "Primera visita de fisioterapia",
    especialidad: "Fisioterapia",
    duracionMin: 60,
    precioCentimos: 5000,
    primeraVisita: true,
  },
  {
    nombre: "Consulta de nutrición",
    especialidad: "Nutrición",
    duracionMin: 30,
    precioCentimos: 3500,
    primeraVisita: false,
  },
  {
    nombre: "Primera visita de nutrición",
    especialidad: "Nutrición",
    duracionMin: 45,
    precioCentimos: 4500,
    primeraVisita: true,
  },
];

const lista = (texto: string) => texto.trim().split(/\s+/);

/** Un paciente por nombre de pila; los apellidos los reparte la semilla. */
export const NOMBRES = lista(`
  Adrián Alba Alejandro Alicia Andrea Antonio Beatriz Carlos Carmen Clara
  Cristina Daniel David Elena Emilio Eva Fernando Francisco Gloria Hugo
  Inés Irene Isabel Javier Julia Laura Luis Manuel Marcos Marta
  Miguel Nuria Óscar Pablo Paula Raquel Rocío Sergio Sofía Teresa`);

export const APELLIDOS = lista(`
  Aguilar Alonso Blanco Cabrera Calvo Campos Cano Castro Cortés Delgado
  Díaz Domínguez Fuentes Gallego García Garrido Gil Gómez Herrera Ibáñez
  Iglesias Jiménez León López Lozano Marín Medina Molina Moreno Muñoz
  Navarro Núñez Ortega Peña Prieto Ramírez Romero Rubio Santos Vega`);
