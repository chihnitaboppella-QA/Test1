import { BrowserContext, Cookie } from '@playwright/test';

export async function loadCookiesFromEnv(context: BrowserContext) {
  const cookiesJson = process.env.COOKIES_JSON;
  if (!cookiesJson) throw new Error('COOKIES_JSON not set in .env');

  let cookies: Cookie[];
  try {
    const normalized = cookiesJson.replace(/\r?\n/g, '').trim(); // remove line breaks
    cookies = JSON.parse(normalized);
  } catch (e: any) {
    throw new Error(`Invalid COOKIES_JSON format: ${e.message}`);
  }

  const normalizedCookies = cookies.map(cookie => ({
    ...cookie,
    sameSite: ['Strict', 'Lax', 'None'].includes(cookie.sameSite || '') ? cookie.sameSite : 'Lax'
  }));

  await context.addCookies(normalizedCookies);
}
