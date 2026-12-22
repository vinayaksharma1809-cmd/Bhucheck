import { getDb } from './db';
import { seedDatabase as runSeedData } from './seedData';

export function seedDatabase(force = false): { seeded: boolean; counts: Record<string, number> } {
  const db = getDb();
  return runSeedData(db, force);
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('/seed.ts');

if (isDirectRun) {
  const result = seedDatabase(process.argv.includes('--force'));
  console.log('Seed result:', JSON.stringify(result, null, 2));
}
