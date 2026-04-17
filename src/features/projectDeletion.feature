
Feature: Project Deletion
  As a user, I want to delete a project from the system
  So that I can remove projects that are no longer needed

  @smoke @critical @deletion
  Scenario: User successfully deletes a project
    Given a project exists in the system
    And the user is on the project details page
    When the user clicks the delete button
    And the user confirms the deletion in the modal
    Then the project is no longer visible in the application

  @smoke @critical @deletion
  Scenario: User cancels project deletion
    Given a project exists in the system
    And the user is on the project details page
    When the user clicks the delete button
    And the user clicks the cancel button in the modal
    Then the project is still visible in the application
