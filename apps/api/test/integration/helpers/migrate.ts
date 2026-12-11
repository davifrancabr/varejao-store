import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { createDatabase } from '@varejao-store/db';

const migrationsDir = fileURLToPath(
  new URL('../../../../../packages/db/migrations/', import.meta.url)
);

type JournalEntry = {
  idx: number;
  when: number;
  tag: string;
};

type Journal = {
  entries: JournalEntry[];
};

/**
 * Applies the SQL migrations from `packages/db/migrations` against the test
 * database. It mirrors what `drizzle-kit migrate` does: migrations already
 * recorded in `drizzle.__drizzle_migrations` are skipped, so it is safe to run
 * on a database that CI already migrated.
 */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const journal = JSON.parse(
    await readFile(`${migrationsDir}meta/_journal.json`, 'utf8')
  ) as Journal;

  const database = createDatabase(databaseUrl);
  const client = database.client;

  try {
    await client`create schema if not exists drizzle`;
    await client`
      create table if not exists drizzle.__drizzle_migrations (
        id serial primary key,
        hash text not null,
        created_at bigint
      )
    `;

    const rows = await client<{ created_at: string | number | null }[]>`
      select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1
    `;
    const lastApplied = rows[0]?.created_at;
    const appliedAt = lastApplied === null || lastApplied === undefined ? 0 : Number(lastApplied);

    const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);

    for (const entry of entries) {
      if (appliedAt > 0 && appliedAt >= entry.when) {
        continue;
      }

      const content = await readFile(`${migrationsDir}${entry.tag}.sql`, 'utf8');
      const hash = createHash('sha256').update(content).digest('hex');

      await client.begin(async tx => {
        // Custom migrations do not always include `--> statement-breakpoint`,
        // so the whole file is executed as a simple (multi-statement) query.
        await tx.unsafe(content);
        await tx`insert into drizzle.__drizzle_migrations (hash, created_at) values (${hash}, ${entry.when})`;
      });
    }
  } finally {
    await database.close();
  }
}
