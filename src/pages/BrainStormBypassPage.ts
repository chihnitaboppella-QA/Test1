import { Page, expect } from '@playwright/test';

export class BrainStormBypassPage {
  private readonly page: Page;
  private readonly welcomeLocator: string = 'span:text-is("Stormee.AI welcomes you.")';
  private readonly selectNewProjectButton: string = '[data-testid="select-project"], p[class*="text-gray-500"][class*="p-4"]';
  private readonly clickNewProjectButton: string = 'button[aria-label="New Project"]';
  private readonly projectTitleInput: string = 'input#projTitle';
  private readonly createProjectButton: string = 'span.p-button-label:text-is("Create")';
  private readonly proceedButton: string = 'button[aria-label="Proceed"]';
  private readonly selectedProjectLocator: string = '[data-testid="selected-project"], p[class*="text-gray-500"][class*="p-4"]';
  private readonly liveBrainstormButton: string = "div[class='relative'] div:nth-child(2)"
  constructor(page: Page) {
    this.page = page;
  }

  async openApp(url: string) {
    await this.page.goto(url, { waitUntil: 'domcontentloaded' });
  }

  async verifyBrainStormMode() {
    await expect(this.page.locator(this.welcomeLocator)).toBeVisible({ timeout: 40000 });
  }

  async selectNewProject() {
    await this.page.locator(this.selectNewProjectButton).click();
    // Verify that the New Project button is visible after selection
    await expect(this.page.locator(this.clickNewProjectButton)).toBeVisible();
  }

  async clickNewProject() {
    await this.page.locator(this.clickNewProjectButton).click();
    // Verify that the project title input is visible after clicking New Project
    await expect(this.page.locator(this.projectTitleInput)).toBeVisible();
  }

  async enterProjectTitle(name: string) {
    await this.page.locator(this.projectTitleInput).fill(name);
    // Verify that the project title input has the correct value
    await expect(this.page.locator(this.projectTitleInput)).toHaveValue(name);
  }

  async createProject() {
    await this.page.locator(this.createProjectButton).click();
    // Verify that the selected project locator is visible after creation
    await expect(this.page.locator(this.selectedProjectLocator)).toBeVisible();
  }

  async proceed() {
    await this.page.locator(this.proceedButton).click();
    // Wait for navigation to complete after clicking Proceed
    await this.page.waitForLoadState('networkidle');
  }

  async verifySelectedProject(name: string) {

    await expect(this.page.locator(this.selectedProjectLocator)).toHaveText(name)
  }
}

