import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createApp } from './app.ts';
import { loadConfig } from './shared/config.ts';

const config = loadConfig();
if (config.dbPath !== ':memory:') mkdirSync(dirname(config.dbPath), { recursive: true });

const { app } = createApp({ config });
app.listen(config.port, () => {
  console.log(`GymDeal API escuchando en http://localhost:${config.port}`);
});
