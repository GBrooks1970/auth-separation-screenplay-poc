Feature: User Profile Update and Preference Modification
  As an Authenticated User
  I want to update my profile attributes and personal preferences
  So that my account settings reflect current information

  Scenario: Full profile replacement via PUT
    Given Alice is an authenticated user with user ID "usr_alice_123"
    When she replaces her profile with name "Alice Johnson", email "alice.j@example.com", and theme "dark"
    Then the response status code should be 200
    And the updated profile name should be "Alice Johnson"
    And the updated profile email should be "alice.j@example.com"
    And the profile preferences theme should be "dark"

  Scenario: Partial profile update via PATCH
    Given Alice is an authenticated user with user ID "usr_alice_123"
    When she patches her profile preferences with theme "light" and email notifications false
    Then the response status code should be 200
    And the profile preferences theme should be "light"
    And the profile preferences email notifications should be false

  Scenario: A preference patch keeps the preferences it does not send
    Given Alice is an authenticated user with user ID "usr_alice_123"
    And her profile preferences are locale "fr-FR", theme "dark" and email notifications false
    When she patches only her profile theme to "light"
    Then the response status code should be 200
    And the profile preferences theme should be "light"
    And the stored profile of "usr_alice_123" should have locale "fr-FR" and email notifications false

  Scenario: A profile replacement keeps the preferences it does not send
    Given Alice is an authenticated user with user ID "usr_alice_123"
    And her profile preferences are locale "fr-FR", theme "dark" and email notifications false
    When she replaces her profile with name "Alice Smith", email "alice@example.com" and only theme "light"
    Then the response status code should be 200
    And the profile preferences theme should be "light"
    And the stored profile of "usr_alice_123" should have locale "fr-FR" and email notifications false

  Scenario: Validation error on malformed email address
    Given Alice is an authenticated user with user ID "usr_alice_123"
    When she attempts to update her profile with invalid email "not-an-email"
    Then the response status code should be 400
    And the validation error details should highlight field "email"

  Scenario: Profile deletion upon user request
    Given Bob is an authenticated user with user ID "usr_bob_456"
    When he requests deletion of his profile
    Then the response status code should be 204
    And subsequent retrieval of profile "usr_bob_456" should return status 404

  Scenario: A profile update with a forged bearer token is refused
    Given Alice holds a forged bearer token for user ID "usr_alice_123"
    When she replaces her profile with name "Mallory", email "mallory@example.com", and theme "dark"
    Then the response status code should be 401
    And the error code should be "INVALID_TOKEN"

  Scenario: The x-bypass-auth header grants no access
    Given an unauthenticated request without a bearer token
    When the caller requests deletion of profile "usr_alice_123" with only an x-bypass-auth header
    Then the response status code should be 401
    And the error code should be "UNAUTHENTICATED"

  Scenario: Replacing a non-existent profile returns not found
    Given Alice is an authenticated user with user ID "usr_alice_123"
    When she replaces profile "usr_nonexistent_999" with name "Ghost User", email "ghost@example.com", and theme "dark"
    Then the response status code should be 404
    And the error code should be "PROFILE_NOT_FOUND"

  Scenario: Replacing a profile without required name fails validation
    Given Alice is an authenticated user with user ID "usr_alice_123"
    When she attempts to replace her profile without a name and with email "alice@example.com"
    Then the response status code should be 400
    And the validation error details should highlight field "name"
