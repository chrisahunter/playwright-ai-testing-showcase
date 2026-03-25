/**
 * Barrel export for all page objects.
 *
 * Import all page objects from this single entry point:
 *
 *   import { LoginPage, DashboardPage, ProfilePage } from '../pages';
 *
 * This keeps import paths short and allows renaming/moving page files
 * without touching every test that imports them.
 */

export { LoginPage } from "./login.page";
export { DashboardPage } from "./dashboard.page";
export type { TaskSummary } from "./dashboard.page";
export { ProfilePage } from "./profile.page";
export type { NotificationPreferences, NotificationType } from "./profile.page";
export { AdminPage } from "./admin.page";
export type { AdminUserRow } from "./admin.page";
export { SettingsPage } from "./settings.page";
export type { Theme } from "./settings.page";
