import type { FastifyInstance } from "fastify";

import { toProblemDetails } from "../lib/problem-details.js";

export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const problem = toProblemDetails(error, request.id);

    if (problem.status >= 500) {
      request.log.error({ err: error, problem }, "Unhandled request error");
    }

    return reply.status(problem.status).type("application/problem+json").send(problem);
  });

  app.setNotFoundHandler((request, reply) => {
    const problem = toProblemDetails(
      {
        statusCode: 404,
        message: `Route ${request.method} ${request.url} not found`,
      },
      request.id,
    );

    return reply
      .status(404)
      .type("application/problem+json")
      .send({
        ...problem,
        traceId: request.id,
      });
  });
}
