import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const preferredUrl = 'http://127.0.0.1:4173';
function openBrowser(url) {
  // URL locale construite ici uniquement, sans saisie utilisateur.
  const browser = spawn('cmd.exe', ['/d', '/c', 'start', '', url], { windowsHide: true, stdio: 'ignore' });
  browser.on('error', () => console.log(`Ouvre ce lien dans ton navigateur : ${url}`));
}
async function alreadyRunning() {
  try {
    const response = await fetch(preferredUrl+"/api/me", { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return false;
    const data = await response.json();
    return typeof data.setup === "boolean";
  } catch { return false; }
}
try {
  if (await alreadyRunning()) {
    console.log(`AMALY est deja ouvert : ${preferredUrl}`);
    openBrowser(preferredUrl);
  } else {
    const server = await createServer({ root, server: { host: '127.0.0.1', port: 4173, strictPort: false, open: false } });
    await server.listen();
    const address = server.httpServer.address();
    const url = `http://127.0.0.1:${address.port}`;
    console.log(`\nAMALY est pret : ${url}\n`);
    console.log('Garde cette fenetre ouverte pendant que tu utilises le site.');
    console.log('Pour arreter le site, ferme cette fenetre ou appuie sur Ctrl+C.\n');
    openBrowser(url);
    const close = async () => { await server.close(); process.exit(0); };
    process.once('SIGINT', close);
    process.once('SIGTERM', close);
  }
} catch (error) {
  console.error('\nImpossible de lancer AMALY :', error.message);
  process.exitCode = 1;
}
