/* eslint-disable @typescript-eslint/no-unused-vars */
import { Given, Then } from '@cucumber/cucumber';
import { pageFixture } from '../utils/pageFixture';
import { BrainStormBypassPage } from '../pages/BrainStormBypassPage';

let brainStormPage: BrainStormBypassPage;

Given('I open the application', async function () {
  brainStormPage = new BrainStormBypassPage(pageFixture.page);
  await brainStormPage.openApp(process.env.BASE_URL!);
});

Then('I should see BrainStorm Mode loaded', async function () {
  await brainStormPage.verifyBrainStormMode();
});
