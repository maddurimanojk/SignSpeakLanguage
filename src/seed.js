const { initDatabase, getDbMode } = require('./db/repository');

async function runSeed() {
  try {
    const mode = await initDatabase();
    console.log(`Database initialized and seeded successfully (mode: ${mode}).`);
    process.exit(0);
  } catch (err) {
    console.error('Database seed failed:', err.message);
    process.exit(1);
  }
}

runSeed();
