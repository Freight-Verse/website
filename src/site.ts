const repo = 'https://github.com/Freight-Verse/vecto';
const v = `${repo}/blob/v0.1.0`;

export const links = {
  repo,
  release: `${repo}/releases/tag/v0.1.0`,
  docs: `${v}/README.md`,
  worksToday: `${v}/README.md#what-works-today`,
  roadmap: `${v}/README.md#roadmap`,
  install: `${v}/README.md#install`,
  architecture: `${v}/docs/ARCHITECTURE.md`,
  connect: `${v}/docs/CONNECT_AI_CLIENT.md`,
  releaseNotes: `${v}/docs/releases/v0.1.0.md`,
  contributing: `${v}/CONTRIBUTING.md`,
  security: `${v}/SECURITY.md`,
  advisory: `${repo}/security/advisories/new`,
};

export const commands = {
  install: [
    'bench get-app erpnext --branch version-16',
    'bench get-app https://github.com/Freight-Verse/vecto --branch main',
    'bench --site <site> install-app erpnext vecto',
  ],
  mcp: ['claude mcp add --transport http vecto https://<your-site>/api/v2/mcp'],
};

export const emails = { hello: 'hello@freightverse.io', security: 'security@freightverse.io' };
