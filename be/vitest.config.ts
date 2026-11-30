/**
 * Archivo: vitest.config.ts
 * Descripción: Configuración de Vitest para los tests del backend.
 * ¿Para qué? Indicar a Vitest dónde están los archivos de setup, el entorno
 *   de ejecución (Node.js) y habilitar la cobertura de código.
 * ¿Impacto? Sin esta configuración Vitest no cargaría el setup.ts y los tests
 *   no tendrían la BD limpia entre ejecuciones.
 */

import { defineConfig } from "vitest/config";
import dotenv from "dotenv";

// ¿Qué? Carga .env.test ANTES de que cualquier test importe src/config.ts.
// ¿Para qué? Los tests deben correr contra una base de datos separada de la de
//   desarrollo — setup.ts borra tablas completas en cada test (beforeEach), y sin esto
//   corría contra la misma DATABASE_URL del .env de desarrollo, borrando datos reales
//   cada vez que alguien ejecutaba `pnpm test` (ya nos pasó una vez).
// ¿Impacto? override:true asegura que .env.test gane aunque el shell ya tenga
//   DATABASE_URL exportada desde otro .env cargado previamente.
dotenv.config({ path: ".env.test", override: true });

// ¿Qué? Pruebas unitarias puras: no importan la app ni la BD.
// ¿Para qué? Poder correrlas en el job "backend" del CI, que no tiene base de datos.
const UNIT_TESTS = [
  "src/tests/appointments.rules.test.ts",
  "src/tests/pets.data.test.ts",
  "src/tests/pets.rules.test.ts",
  "src/tests/suppliers.rules.test.ts",
];

export default defineConfig({
  test: {
    // ¿Qué? Entorno de ejecución Node.js (no browser).
    // ¿Para qué? Los tests del backend usan APIs de Node — net, crypto, etc.
    environment: "node",

    // ¿Qué? Ejecuta los archivos de test de a uno, nunca en paralelo.
    // ¿Para qué? Todos comparten la MISMA base de datos de tests y el setup la limpia
    //   entre cada test (beforeEach). Con archivos en paralelo, el `deleteMany` de un
    //   archivo borra los datos que otro está usando → fallos intermitentes.
    fileParallelism: false,

    // ¿Qué? Tres proyectos: unitarias (funciones puras), API (BD simulada con vi.mock)
    //   e integración (BD de tests real).
    // ¿Para qué? En el CI el job "backend" corre solo unitarias + API, sin base de datos,
    //   y el job "integracion" corre todo con PostgreSQL como servicio. El setup.ts limpia
    //   la BD real en cada test, así que solo lo usa el proyecto de integración.
    projects: [
      {
        extends: true,
        test: {
          name: "unitarias",
          include: UNIT_TESTS,
        },
      },
      {
        extends: true,
        test: {
          name: "integracion",
          include: ["src/**/*.test.ts"],
          exclude: ["src/tests/api/**", ...UNIT_TESTS],
          setupFiles: ["./src/tests/setup.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "api",
          include: ["src/tests/api/**/*.test.ts"],
        },
      },
    ],

    // ¿Qué? Reporte de cobertura usando el provider v8 de Node.js.
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // ¿Qué? Solo medir cobertura de código fuente, no de tests ni tipos.
      include: ["src/**/*.ts"],
      exclude: ["src/tests/**", "src/types/**", "src/**/*.d.ts"],
      // ¿Qué? Umbral mínimo de cobertura exigido por el proyecto (80%).
      // ¿Para qué? Aplica a los dos jobs del CI: "backend" (sin BD, usa la BD falsa de
      //   tests/api/helpers/fakeDb.ts) e "integracion" (PostgreSQL real).
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 70,
      },
    },
  },
});
