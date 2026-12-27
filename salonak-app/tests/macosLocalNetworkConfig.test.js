import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('macOS local network packaging configuration', () => {
  it('declares why the packaged app connects to LAN devices', () => {
    const configPath = path.resolve('electron-builder.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    expect(config.mac?.extendInfo?.NSLocalNetworkUsageDescription)
      .toMatch(/جهاز البصمة/);
    expect(config.afterPack).toBe('scripts/after-pack.cjs');
  });

  it('prepares the Electron development bundle before npm run dev', () => {
    const packagePath = path.resolve('package.json');
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

    expect(packageJson.scripts?.predev).toBe('node scripts/prepare-macos-local-network.cjs');
  });
});
