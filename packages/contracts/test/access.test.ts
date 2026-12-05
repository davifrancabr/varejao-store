import { describe, expect, it } from "vitest";

import { isStaffRole, roleHasPermission, roles } from "../src/auth/access.js";

describe("role permissions", () => {
  it("gives admin the user-management permissions from the admin plugin", () => {
    expect(roleHasPermission("admin", { user: ["list"] })).toBe(true);
    expect(roleHasPermission("admin", { session: ["revoke"] })).toBe(true);
  });

  it("does not give manager user-management permissions", () => {
    expect(roleHasPermission("manager", { user: ["list"] })).toBe(false);
    expect(roleHasPermission("manager", { stock: ["adjust"] })).toBe(true);
    expect(roleHasPermission("manager", { refund: ["create"] })).toBe(true);
  });

  it("limits stock clerks to catalog reads and stock operations", () => {
    expect(roleHasPermission("stock_clerk", { product: ["read"] })).toBe(true);
    expect(roleHasPermission("stock_clerk", { stock: ["adjust"] })).toBe(true);
    expect(roleHasPermission("stock_clerk", { order: ["read"] })).toBe(false);
    expect(roleHasPermission("stock_clerk", { refund: ["create"] })).toBe(false);
  });

  it("limits sales to order and customer support", () => {
    expect(roleHasPermission("sales", { order: ["read"] })).toBe(true);
    expect(roleHasPermission("sales", { customer: ["read"] })).toBe(true);
    expect(roleHasPermission("sales", { refund: ["create"] })).toBe(false);
    expect(roleHasPermission("sales", { report: ["read"] })).toBe(false);
  });

  it("does not grant admin permissions to customers", () => {
    expect(roleHasPermission("customer", { product: ["read"] })).toBe(false);
    expect(roleHasPermission("customer", { order: ["read"] })).toBe(false);
  });

  it("rejects unknown roles", () => {
    expect(roleHasPermission("unknown", { product: ["read"] })).toBe(false);
  });

  it("classifies staff roles", () => {
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("manager")).toBe(true);
    expect(isStaffRole("stock_clerk")).toBe(true);
    expect(isStaffRole("sales")).toBe(true);
    expect(isStaffRole("customer")).toBe(false);
  });

  it("defines every application role in the access controller", () => {
    expect(Object.keys(roles)).toEqual(["customer", "admin", "manager", "stock_clerk", "sales"]);
  });
});
