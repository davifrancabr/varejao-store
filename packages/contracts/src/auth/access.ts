import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import { createAccessControl } from "better-auth/plugins/access";

/**
 * Single source of truth for role permissions.
 *
 * The API enforces permissions. Frontends may import the same definitions to
 * hide or show UI, but must never use them as the only authorization layer.
 */
export const statement = {
  ...defaultStatements,
  product: ["create", "read", "update", "archive"],
  stock: ["read", "adjust", "transfer", "count"],
  order: ["read", "update-status", "cancel", "ship"],
  refund: ["create"],
  customer: ["read"],
  report: ["read"],
} as const;

export const ac = createAccessControl(statement);

export const customer = ac.newRole({});

export const admin = ac.newRole({
  ...adminAc.statements,
  product: [...statement.product],
  stock: [...statement.stock],
  order: [...statement.order],
  refund: [...statement.refund],
  customer: [...statement.customer],
  report: [...statement.report],
});

export const manager = ac.newRole({
  product: [...statement.product],
  stock: [...statement.stock],
  order: [...statement.order],
  refund: [...statement.refund],
  customer: [...statement.customer],
  report: [...statement.report],
});

export const stockClerk = ac.newRole({
  product: ["read"],
  stock: [...statement.stock],
});

export const sales = ac.newRole({
  product: ["read"],
  stock: ["read"],
  order: ["read", "update-status", "cancel"],
  customer: ["read"],
});

export const roles = {
  customer,
  admin,
  manager,
  stock_clerk: stockClerk,
  sales,
} as const;

export type AppRole = keyof typeof roles;

export const userRoles = ["customer", "admin", "manager", "stock_clerk", "sales"] as const;
export type UserRole = (typeof userRoles)[number];

export const staffRoles = ["admin", "manager", "stock_clerk", "sales"] as const;
export type StaffRole = (typeof staffRoles)[number];

export type AppPermission = {
  [Resource in keyof typeof statement]?: (typeof statement)[Resource][number][];
};

export function isAppRole(role: string): role is AppRole {
  return Object.prototype.hasOwnProperty.call(roles, role);
}

export function isStaffRole(role: string): role is StaffRole {
  return (staffRoles as readonly string[]).includes(role);
}

export function roleHasPermission(role: string, permission: AppPermission): boolean {
  if (!isAppRole(role)) {
    return false;
  }

  return roles[role].authorize(permission).success;
}

export { adminAc, defaultStatements };
