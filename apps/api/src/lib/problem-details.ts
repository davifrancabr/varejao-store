import { createProblem, type FieldError, type ProblemDetails } from "@varejao-store/contracts";
import type { FastifyError } from "fastify";
import { ZodError } from "zod";

import { AppError } from "./errors.js";

const problemBaseUrl = "https://varejao.store/problems";

const titleByStatus: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
};

function titleFor(status: number): string {
  return titleByStatus[status] ?? "Request failed";
}

const codeByStatus: Record<number, string> = {
  400: "VALIDATION_ERROR",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "VALIDATION_ERROR",
  429: "RATE_LIMITED",
  500: "INTERNAL_ERROR",
};

function fromZodError(error: ZodError): ProblemDetails {
  const errors: FieldError[] = error.issues.map((issue) => ({
    field: issue.path.map(String).join(".") || "body",
    code: issue.code,
    message: issue.message,
  }));

  return createProblem({
    type: `${problemBaseUrl}/validation-error`,
    title: titleFor(400),
    status: 400,
    code: "VALIDATION_ERROR",
    detail: "The request payload is invalid.",
    errors,
  });
}

function fromFastifyValidation(error: FastifyError): ProblemDetails {
  const errors: FieldError[] = (error.validation ?? []).map((issue) => ({
    field: issue.instancePath.replace(/^\//, "").replace(/\//g, ".") || "body",
    code: issue.keyword,
    message: issue.message ?? "Invalid value",
  }));

  return createProblem({
    type: `${problemBaseUrl}/validation-error`,
    title: titleFor(400),
    status: 400,
    code: "VALIDATION_ERROR",
    detail: "The request payload is invalid.",
    errors,
  });
}

export function toProblemDetails(error: unknown, traceId: string): ProblemDetails {
  if (error instanceof AppError) {
    return createProblem({
      type: `${problemBaseUrl}/${error.code.toLowerCase()}`,
      title: titleFor(error.status),
      status: error.status,
      code: error.code,
      detail: error.message,
      errors: error.errors,
      traceId,
    });
  }

  if (error instanceof ZodError) {
    return { ...fromZodError(error), traceId };
  }

  const fastifyError = error as FastifyError;

  if (fastifyError.validation) {
    return { ...fromFastifyValidation(fastifyError), traceId };
  }

  if (
    typeof fastifyError.statusCode === "number" &&
    fastifyError.statusCode >= 400 &&
    fastifyError.statusCode < 500
  ) {
    const code = codeByStatus[fastifyError.statusCode] ?? "REQUEST_ERROR";

    return createProblem({
      type: `${problemBaseUrl}/${code.toLowerCase()}`,
      title: titleFor(fastifyError.statusCode),
      status: fastifyError.statusCode,
      code,
      detail: fastifyError.message,
      traceId,
    });
  }

  return createProblem({
    type: `${problemBaseUrl}/internal-error`,
    title: titleFor(500),
    status: 500,
    code: "INTERNAL_ERROR",
    detail: "An unexpected error occurred.",
    traceId,
  });
}

export function isClientError(error: unknown): boolean {
  if (error instanceof AppError || error instanceof ZodError) {
    return true;
  }

  const fastifyError = error as FastifyError;
  return fastifyError.validation !== undefined || (fastifyError.statusCode ?? 500) < 500;
}
