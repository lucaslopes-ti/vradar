/**
 * WebDriver session factory.
 *
 * Uses Selenium Manager (bundled with selenium-webdriver 4.6+) to provision
 * the matching driver binary automatically — no manual chromedriver install is
 * required as long as Chrome/Edge/Firefox is present on the machine.
 *
 * Runs headless by default; `test:e2e:headed` sets E2E_HEADED=1 so failures can
 * be watched on screen.
 */

import { Builder, WebDriver } from 'selenium-webdriver';
import { Options as ChromeOptions } from 'selenium-webdriver/chrome';
import { Options as EdgeOptions } from 'selenium-webdriver/edge';
import { Options as FirefoxOptions } from 'selenium-webdriver/firefox';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from './env';

const COMMON_ARGS = ['--window-size=1440,1100', '--disable-gpu'];

export function createDriver(): WebDriver {
  const headed = config.headed;

  if (config.browser === 'firefox') {
    const options = new FirefoxOptions();
    if (!headed) options.addArguments('--headless');
    return new Builder().forBrowser('firefox').setFirefoxOptions(options).build();
  }

  if (config.browser === 'edge') {
    const options = new EdgeOptions();
    if (!headed) options.addArguments('--headless=new');
    options.addArguments(
      ...COMMON_ARGS,
      '--no-sandbox',
      '--disable-dev-shm-usage',
      // Isolated profile: prevents conflicts with a running Edge instance
      // (single-instance per profile) and avoids polluting the real profile.
      `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vradar-edge-'))}`,
    );
    return new Builder().forBrowser('MicrosoftEdge').setEdgeOptions(options).build();
  }

  const options = new ChromeOptions();
  if (!headed) options.addArguments('--headless=new');
  options.addArguments(...COMMON_ARGS, '--no-sandbox', '--disable-dev-shm-usage');
  return new Builder().forBrowser('chrome').setChromeOptions(options).build();
}
