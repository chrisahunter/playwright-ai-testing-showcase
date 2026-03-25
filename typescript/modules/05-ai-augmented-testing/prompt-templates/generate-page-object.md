# Prompt Template: Generate a Playwright Page Object from HTML

Use this template when you want to create a Page Object Model class for a new page or
component. Paste the actual HTML from the page — abstract descriptions produce worse results.

---

## Template

```
You are a Senior SDET with deep expertise in Playwright and TypeScript.

Generate a Playwright Page Object class for the following HTML. Requirements:

FRAMEWORK:
- Playwright with TypeScript
- Playwright version: 1.44+
- Test runner: @playwright/test

SELECTOR RULES:
- Use data-testid attributes exclusively for locators
- If a data-testid is missing, use getByRole() as fallback (never CSS classes or XPath)
- Store locators as readonly class properties using page.locator() or getByTestId()

CLASS STRUCTURE:
- TypeScript class, exported as named export
- Constructor receives Playwright Page type
- All locators as readonly class properties
- Each user action as an async method returning Promise<void> (or typed return where useful)
- JSDoc comment for every method describing what it does and any preconditions

WHAT TO INCLUDE:
- Properties for: all interactive elements (buttons, inputs, links, selects, checkboxes)
- Properties for: key display elements used for assertions (headings, error messages, status indicators)
- Methods for: each complete user workflow (not individual clicks — whole actions)

WHAT TO EXCLUDE:
- No assertions in the page object (assertions belong in test files)
- No hardcoded test data (accept data as method parameters)
- No page.waitForTimeout() — use explicit waits with waitFor() or expect()

OUTPUT FORMAT:
- Single TypeScript file
- Imports at top
- Class body with properties, then constructor, then methods
- End with a brief usage example in a comment block

PAGE NAME: [Page Name Here]
FILE PATH: [e.g., typescript/pages/dashboard-page.ts]

HTML:
[Paste relevant HTML here — focus on the interactive and structural elements]
```

---

## Example Usage

**Input to Claude:**

```
You are a Senior SDET with deep expertise in Playwright and TypeScript.

Generate a Playwright Page Object class for the following HTML. Requirements:

[...full template above...]

PAGE NAME: Login Page
FILE PATH: typescript/pages/login-page.ts

HTML:
<div class="login-container" data-testid="login-form">
  <h1 class="title">Sign In</h1>
  <div class="form-group">
    <label for="username">Username</label>
    <input 
      id="username" 
      type="text" 
      data-testid="username-input"
      placeholder="Enter username"
      aria-required="true"
    />
    <span class="error" data-testid="username-error" hidden></span>
  </div>
  <div class="form-group">
    <label for="password">Password</label>
    <input 
      id="password" 
      type="password" 
      data-testid="password-input"
      placeholder="Enter password"
    />
  </div>
  <div class="error-banner" data-testid="error-message" hidden></div>
  <button 
    class="btn btn-primary" 
    data-testid="login-button"
    type="submit"
  >
    Sign In
  </button>
  <a href="/forgot-password" data-testid="forgot-password-link">Forgot password?</a>
</div>
```

**Expected Claude Output:**

```typescript
import { Page, Locator } from '@playwright/test';

/**
 * Page Object for the Login page (/login or /).
 * Handles authentication interactions and credential management.
 */
export class LoginPage {
  readonly page: Page;

  // Interactive elements
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly forgotPasswordLink: Locator;

  // Display elements (for assertions)
  readonly errorMessage: Locator;
  readonly usernameError: Locator;
  readonly loginForm: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.getByTestId('username-input');
    this.passwordInput = page.getByTestId('password-input');
    this.loginButton = page.getByTestId('login-button');
    this.forgotPasswordLink = page.getByTestId('forgot-password-link');
    this.errorMessage = page.getByTestId('error-message');
    this.usernameError = page.getByTestId('username-error');
    this.loginForm = page.getByTestId('login-form');
  }

  /**
   * Navigate to the login page.
   * Call this in beforeEach when the test starts unauthenticated.
   */
  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.loginForm.waitFor({ state: 'visible' });
  }

  /**
   * Perform a complete login flow.
   * Fills in credentials and clicks the submit button.
   * Does NOT assert the outcome — caller handles assertions.
   *
   * @param username - The username to authenticate with
   * @param password - The password to authenticate with
   */
  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /**
   * Submit the login form with empty fields to trigger validation.
   * Use to test required field validation.
   */
  async submitEmpty(): Promise<void> {
    await this.loginButton.click();
  }
}

/*
 * USAGE EXAMPLE:
 *
 * import { test, expect } from '@playwright/test';
 * import { LoginPage } from '../pages/login-page';
 *
 * test('logs in successfully', async ({ page }) => {
 *   const loginPage = new LoginPage(page);
 *   await loginPage.goto();
 *   await loginPage.login('user', 'user123');
 *   await page.waitForURL('**/dashboard');
 *   await expect(page).toHaveURL(/dashboard/);
 * });
 */
```

---

## Tips for Better Results

1. **Paste real HTML** — Claude infers locators, aria roles, and relationships from actual markup
2. **Specify the version** — Playwright 1.44+ has `getByTestId()`, older versions don't
3. **Name your file path** — helps Claude use the right import paths in usage examples
4. **Follow up for gaps** — If Claude misses elements, paste the missing HTML and ask to add it
5. **Ask for the usage example first** — Sometimes it's faster to write the test you need and
   ask Claude to generate the page object that supports it (reverse engineering from intent)
