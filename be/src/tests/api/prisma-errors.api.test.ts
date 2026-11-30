/**
 * Archivo: tests/api/prisma-errors.api.test.ts
 * Descripción: Pruebas del manejador de errores para los errores conocidos de Prisma.
 * ¿Para qué? Fijar que un id inválido (P2007/P2023) responde 404, que un duplicado (P2002)
 *   responde 409 y que cualquier otro código de Prisma sigue cayendo en el 500 genérico,
 *   siempre sin reenviar el detalle de la BD al cliente.
 * ¿Impacto? No necesita BD: se llama al middleware directamente con un error simulado.
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { errorHandler } from "../../middlewares/error.middleware.js";

// ¿Qué? Crea un error con la misma forma que PrismaClientKnownRequestError.
// ¿Para qué? El middleware solo mira err.name y err.code, así no hace falta Prisma real.
function prismaError(code: string): Error {
  const err = new Error(`Detalle interno de la BD (${code})`) as Error & { code?: string };
  err.name = "PrismaClientKnownRequestError";
  err.code = code;
  return err;
}

// ¿Qué? Respuesta falsa de Express que guarda el status y el JSON enviados.
function fakeRes() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
  };
  return res;
}

function run(err: Error) {
  const res = fakeRes();
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn() as NextFunction);
  return res;
}

describe("errorHandler — errores conocidos de Prisma", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["P2007", "P2023"])("%s (id inválido) responde 404 NOT_FOUND", (code) => {
    const res = run(prismaError(code));

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: { code: "NOT_FOUND", message: "Recurso no encontrado." },
    });
  });

  it("P2002 (registro duplicado) responde 409 CONFLICT", () => {
    const res = run(prismaError("P2002"));

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: { code: "CONFLICT", message: "El registro ya existe." },
    });
  });

  it("otro código de Prisma responde 500 sin mostrar el detalle de la BD", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = run(prismaError("P2025"));

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Internal server error" },
    });
    expect(JSON.stringify(res.body)).not.toContain("Detalle interno");
  });
});
