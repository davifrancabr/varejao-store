import { z } from "zod";

import { userRoles } from "./access.js";

export const sessionUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: z.enum(userRoles),
});

export type SessionUser = z.infer<typeof sessionUserSchema>;
