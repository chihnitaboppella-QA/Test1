
import { Page, expect } from '@playwright/test';

export class ProjectDetailsPage {
  private readonly page: Page;
  private readonly deleteButtonLocator: string = 'button[aria-label="Delete"]';
  private readonly confirmButtonLocator: string = 'button:text-is("Confirm")';
  private readonly cancelButtonLocator: string = 'button:text-is("Cancel")';
  private readonly projectIdentifierLocator: string = 'h1[class*="project"], div[class*="project-title"], span[class*="project-name"]';

  constructor(page: Page) {
    this.page = page;
  }

  async deleteProject(): Promise<void> {
    try {
      const deleteButton = this.page.locator(this.deleteButtonLocator);
      await deleteButton.waitFor({ state: 'visible', timeout: 5000 });
      await deleteButton.click();
    } catch (error) {
      throw new Error('Delete button not found on project details page');
    }
  }

  async confirmDeletion(): Promise<void> {
    try {
      const confirmButton = this.page.locator(this.confirmButtonLocator);
      await confirmButton.waitFor({ state: 'visible', timeout: 5000 });
      await confirmButton.waitFor({ state: 'enabled', timeout: 5000 });
      await confirmButton.click();
    } catch (error) {
      throw new Error('Confirm button not found or modal did not appear within timeout');
    }
  }

  async cancelDeletion(): Promise<void> {
    try {
      const cancelButton = this.page.locator(this.cancelButtonLocator);
      await cancelButton.waitFor({ state: 'visible', timeout: 5000 });
      await cancelButton.click();
    } catch (error) {
      throw new Error('Cancel button not found in deletion modal');
    }
  }

  async isProjectVisible(): Promise<boolean> {
    try {
      const projectElement = this.page.locator(this.projectIdentifierLocator);
      await projectElement.waitFor({ state: 'visible', timeout: 1000 });
      return true;
    } catch (error) {
      return false;
    }
  }
}

