/* eslint-disable @typescript-eslint/no-unused-vars */

import { When, Then } from '@cucumber/cucumber';
import { pageFixture } from '../utils/pageFixture';
import { BrainStormBypassPage } from '../pages/BrainStormBypassPage';

let brainStormPage: BrainStormBypassPage;

When('I select a project', async function () {
  brainStormPage = new BrainStormBypassPage(pageFixture.page);
  await brainStormPage.selectNewProject();
});

When('I click the New Project button', async function () {
  await brainStormPage.clickNewProject();
});

When('I enter {string} as the project title', async function (name: string) {
  await brainStormPage.enterProjectTitle(name);
});

When('I create the project', async function () {
  await brainStormPage.createProject();
});

When('I proceed', async function () {
  await brainStormPage.proceed();
});

Then('I should see the project named {string} selected', async function (name: string) {
  await brainStormPage.verifySelectedProject(name);
});