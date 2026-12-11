import { requireTestDatabaseUrl } from './helpers/env';
import { runMigrations } from './helpers/migrate';

export default async function setup(): Promise<void> {
  await runMigrations(requireTestDatabaseUrl());
}
