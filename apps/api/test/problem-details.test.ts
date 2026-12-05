import { describe, expect, it } from "vitest";
import { z } from "zod";

import { AppError } from "../src/lib/errors.js";
import { toProblemDetails } from "../src/lib/problem-details.js";

describe("toProblemDetails", () => {
  it("maps application errors to problem details", () => {
    const problem = toProblemDetails(new AppError(403, "FORBIDDEN", "Nope"), "trace-1");

    expect(problem).toMatchObject({
      status: 403,
      code: "FORBIDDEN",
      title: "Forbidden",
      detail: "Nope",
      traceId: "trace-1",
    });
  });

  it("maps Zod errors to validation field errors", () => {
    const result = z.object({ name: z.string() }).safeParse({});
    expect(result.success).toBe(false);

    const problem = toProblemDetails(result.error, "trace-2");

    expect(problem.status).toBe(400);
    expect(problem.code).toBe("VALIDATION_ERROR");
    expect(problem.errors?.[0]).toMatchObject({ field: "name" });
  });

  it("maps Fastify validation errors", () => {
    const problem = toProblemDetails(
      {
        validation: [{ instancePath: "/email", keyword: "format", message: "Invalid email" }],
      },
      "trace-3",
    );

    expect(problem.status).toBe(400);
    expect(problem.errors?.[0]).toMatchObject({
      field: "email",
      code: "format",
      message: "Invalid email",
    });
  });

  it("hides unexpected error details", () => {
    const problem = toProblemDetails(new Error("database credentials leaked"), "trace-4");

    expect(problem.status).toBe(500);
    expect(problem.code).toBe("INTERNAL_ERROR");
    expect(problem.detail).toBe("An unexpected error occurred.");
  });
});
