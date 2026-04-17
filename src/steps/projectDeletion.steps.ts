
/* eslint-disable @typescript-eslint/no-unused-vars */

import { Given, When, Then } from '@cucumber/cucumber';
import { pageFixture } from '../utils/pageFixture';
import { ProjectDetailsPage } from '../pages/ProjectDetailsPage';
import { expect } from '@playwright/test';

let projectDetailsPage: ProjectDetailsPage;

Given('a project exists in the system', async function () {
  projectDetailsPage = new ProjectDetailsPage(pageFixture.page);
});

Given('the user is on the project details page', async function () {
  try {
    // Navigate to the project details page
    // The page is already loaded from the hooks.ts Before step
    // Verify that we can access the page
    if (!pageFixture.page) {
      throw new Error('Page fixture is not initialized');
    }
  } catch (error) {
    throw new Error('Failed to navigate to project details page');
  }
});

When('the user clicks the delete button', async function () {
  try {
    await projectDetailsPage.deleteProject();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to click delete button: ${errorMessage}`);
  }
});

When('the user confirms the deletion in the modal', async function () {
  try {
    await projectDetailsPage.confirmDeletion();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to confirm deletion: ${errorMessage}`);
  }
});

When('the user clicks the cancel button in the modal', async function () {
  try {
    await projectDetailsPage.cancelDeletion();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to cancel deletion: ${errorMessage}`);
  }
});

Then('the project is no longer visible in the application', async function () {
  try {
    const isVisible = await projectDetailsPage.isProjectVisible();
    expect(isVisible).toBe(false);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Expected')) {
      throw new Error('Project is still visible after deletion');
    }
    throw error;
  }
});

Then('the project is still visible in the application', async function () {
  try {
    const isVisible = await projectDetailsPage.isProjectVisible();
    expect(isVisible).toBe(true);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Expected')) {
      throw new Error('Project is not visible after cancellation');
    }
    throw error;
  }
});

