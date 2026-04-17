import { Browser,chromium,BrowserContext,Page } from "@playwright/test";

class PageFixture{
    browser! : Browser;
    context!: BrowserContext;
    page! : Page;

    async init(headless = true) {
        this.browser = await chromium.launch({headless});
        this.context = await this.browser.newContext();
        this.page = await this.context.newPage();       
    }

    async close(){
        this.page.close()
        this.context.close()
        this.browser.close()
    }
}

export const pageFixture = new PageFixture();