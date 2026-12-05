import { isStaffRole, roleHasPermission, type AppPermission } from "@varejao-store/contracts/auth";
import { fromNodeHeaders } from "better-auth/node";
import type { FastifyRequest } from "fastify";

import type { Auth } from "./auth.js";
import { forbidden, unauthenticated } from "./errors.js";

export async function resolveSession(auth: Auth, request: FastifyRequest) {
  return auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });
}

export async function requireSession(auth: Auth, request: FastifyRequest) {
  const session = await resolveSession(auth, request);

  if (!session) {
    throw unauthenticated();
  }

  return session;
}

export async function requireStaff(auth: Auth, request: FastifyRequest) {
  const session = await requireSession(auth, request);

  const role = session.user.role ?? "";

  if (!isStaffRole(role)) {
    throw forbidden();
  }

  return session;
}

export async function requirePermission(
  auth: Auth,
  request: FastifyRequest,
  permission: AppPermission,
) {
  const session = await requireStaff(auth, request);

  if (!roleHasPermission(session.user.role ?? "", permission)) {
    throw forbidden();
  }

  return session;
}
