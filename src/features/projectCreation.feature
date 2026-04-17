Feature: Project Creation in BrainStorm Mode
  As a user, I want to create a project in BrainStorm Mode
  Background:
    Given I open the application
    Then I should see BrainStorm Mode loaded

  Scenario: Create a new project
    When I select a project
    When I click the New Project button
    When I enter "New Automation Project" as the project title
    When I create the project
    When I proceed
    Then I should see the project named "New Automation Project" selected