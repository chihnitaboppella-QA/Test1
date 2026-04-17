import { Before, After,setDefaultTimeout } from '@cucumber/cucumber';
import * as dotenv from 'dotenv';
import { pageFixture } from './utils/pageFixture';
import { loadCookiesFromEnv } from './utils/loadCookiesFromEnv';

dotenv.config();
setDefaultTimeout(60 * 10000); // 60s


Before(async function () {
    const headless = process.env.HEADLESS === 'true';
    await pageFixture.init(headless);
    await loadCookiesFromEnv(pageFixture.context);
    const baseUrl = process.env.BASE_URL;
    if (!baseUrl) throw new Error('BASE_URL is not set');
    await pageFixture.page.goto(baseUrl);
    await pageFixture.page.screenshot({ path: 'test-results/bypass-success.png', fullPage: true });  // Manual screenshot
});

After(async function () {
    await pageFixture.close();
});