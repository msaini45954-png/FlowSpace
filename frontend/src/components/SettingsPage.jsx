import { useEffect, useState } from "react";
import {
  UserRound,
  ShieldCheck,
  Bell,
  Mail,
  LockKeyhole,
  Save,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";
import "./SettingsPage.css";
import { settingsApi } from "../lib/api";

export default function SettingsPage({ user, onProfileUpdated }) {
  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    email: user?.email || "",
  });

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  const [password, setPassword] = useState({
    old_password: "",
    new_password: "",
    confirm_new_password: "",
  });

  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const [preferences, setPreferences] = useState(null);
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesSuccess, setPreferencesSuccess] = useState("");

  useEffect(() => {
    setProfile({
      full_name: user?.full_name || "",
      email: user?.email || "",
    });
  }, [user?.full_name, user?.email]);

  useEffect(() => {
    let cancelled = false;

    async function loadPreferences() {
      setPreferencesLoading(true);
      setPreferencesError("");

      try {
        const response = await settingsApi.getPreferences();

        if (!cancelled) {
          setPreferences(response.preferences);
        }
      } catch (error) {
        if (!cancelled) {
          setPreferencesError(error.message);
        }
      } finally {
        if (!cancelled) {
          setPreferencesLoading(false);
        }
      }
    }

    loadPreferences();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleProfileSubmit(event) {
    event.preventDefault();

    if (profileSaving) return;

    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");

    try {
      const response = await settingsApi.updateProfile({
        full_name: profile.full_name.trim(),
        email: profile.email.trim(),
      });

      const updatedUser = response.user;

      setProfile({
        full_name: updatedUser.full_name,
        email: updatedUser.email,
      });

      onProfileUpdated?.(updatedUser);
      setProfileSuccess("Your profile has been updated successfully.");
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();

    if (passwordSaving) return;

    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSuccess("");

    try {
      await settingsApi.changePassword(password);

      setPassword({
        old_password: "",
        new_password: "",
        confirm_new_password: "",
      });

      setPasswordSuccess("Your password has been changed successfully.");
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handlePreferenceChange(key, value) {
    if (!preferences || preferencesSaving) return;

    const previousPreferences = preferences;

    setPreferences({
      ...preferences,
      [key]: value,
    });

    setPreferencesSaving(true);
    setPreferencesError("");
    setPreferencesSuccess("");

    try {
      const response = await settingsApi.updatePreferences({
        [key]: value,
      });

      setPreferences(response.preferences);
      setPreferencesSuccess("Notification preferences saved.");
    } catch (error) {
      setPreferences(previousPreferences);
      setPreferencesError(error.message);
    } finally {
      setPreferencesSaving(false);
    }
  }

  return (
    <div className="settings-page">
      <div className="page-heading-row settings-heading">
        <div>
          <span className="eyebrow">PREFERENCES</span>
          <h1>Settings</h1>
          <p>Manage your account, security and notification preferences.</p>
        </div>
      </div>

      {/* Profile settings */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-section-icon settings-icon-violet">
            <UserRound size={19} />
          </div>

          <div>
            <h2>Profile information</h2>
            <p>Update your personal account information.</p>
          </div>
        </div>

        <form className="settings-card" onSubmit={handleProfileSubmit}>
          <div className="settings-form-grid">
            <label className="form-field">
              <span>Full name</span>
              <input
                type="text"
                value={profile.full_name}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    full_name: event.target.value,
                  }))
                }
                placeholder="Your full name"
                maxLength={150}
                required
                disabled={profileSaving}
              />
            </label>

            <label className="form-field">
              <span>Email address</span>
              <input
                type="email"
                value={profile.email}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="you@example.com"
                maxLength={150}
                required
                disabled={profileSaving}
              />
            </label>
          </div>

          {profileError && (
            <div className="settings-feedback settings-feedback-error" role="alert">
              <AlertCircle size={15} />
              {profileError}
            </div>
          )}

          {profileSuccess && (
            <div className="settings-feedback settings-feedback-success" role="status">
              <CheckCircle2 size={15} />
              {profileSuccess}
            </div>
          )}

          <div className="settings-card-footer">
            <p>Your profile information is private to your account.</p>

            <button
              type="submit"
              className="button-primary settings-save-button"
              disabled={profileSaving}
            >
              <Save size={15} />
              {profileSaving ? "Saving..." : "Save profile"}
            </button>
          </div>
        </form>
      </section>

      {/* Password settings */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-section-icon settings-icon-blue">
            <ShieldCheck size={19} />
          </div>

          <div>
            <h2>Security</h2>
            <p>Keep your account protected with a strong password.</p>
          </div>
        </div>

        <form className="settings-card" onSubmit={handlePasswordSubmit}>
          <label className="form-field">
            <span>Current password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password.old_password}
              onChange={(event) =>
                setPassword((current) => ({
                  ...current,
                  old_password: event.target.value,
                }))
              }
              placeholder="Enter your current password"
              required
              disabled={passwordSaving}
            />
          </label>

          <div className="settings-form-grid">
            <label className="form-field">
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={password.new_password}
                onChange={(event) =>
                  setPassword((current) => ({
                    ...current,
                    new_password: event.target.value,
                  }))
                }
                placeholder="At least 8 characters"
                minLength={8}
                required
                disabled={passwordSaving}
              />
            </label>

            <label className="form-field">
              <span>Confirm new password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={password.confirm_new_password}
                onChange={(event) =>
                  setPassword((current) => ({
                    ...current,
                    confirm_new_password: event.target.value,
                  }))
                }
                placeholder="Re-enter new password"
                minLength={8}
                required
                disabled={passwordSaving}
              />
            </label>
          </div>

          {password.new_password &&
            password.confirm_new_password &&
            password.new_password !== password.confirm_new_password && (
              <p className="settings-inline-error" role="alert">
                Passwords do not match.
              </p>
            )}

          {passwordError && (
            <div className="settings-feedback settings-feedback-error" role="alert">
              <AlertCircle size={15} />
              {passwordError}
            </div>
          )}

          {passwordSuccess && (
            <div className="settings-feedback settings-feedback-success" role="status">
              <CheckCircle2 size={15} />
              {passwordSuccess}
            </div>
          )}

          <div className="settings-card-footer">
            <p>Use a unique password that you do not use elsewhere.</p>

            <button
              type="submit"
              className="button-primary settings-save-button"
              disabled={
                passwordSaving ||
                !password.old_password ||
                !password.new_password ||
                !password.confirm_new_password ||
                password.new_password !== password.confirm_new_password
              }
            >
              <LockKeyhole size={15} />
              {passwordSaving ? "Updating..." : "Change password"}
            </button>
          </div>
        </form>
      </section>

      {/* Notification preferences */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-section-icon settings-icon-amber">
            <Bell size={19} />
          </div>

          <div>
            <h2>Notifications</h2>
            <p>Choose which reminders you want to receive.</p>
          </div>
        </div>

        <div className="settings-card">
          {preferencesLoading ? (
            <div className="settings-loading">
              <LoaderCircle size={18} className="settings-spinner" />
              Loading notification preferences...
            </div>
          ) : preferencesError && !preferences ? (
            <div className="settings-feedback settings-feedback-error" role="alert">
              <AlertCircle size={15} />
              {preferencesError}
            </div>
          ) : preferences ? (
            <>
              <div className="settings-preference-row">
                <div className="settings-preference-icon">
                  <Bell size={17} />
                </div>

                <div className="settings-preference-copy">
                  <strong>In-app notifications</strong>
                  <p>Receive task and document reminders inside FlowSpace.</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.in_app_notifications_enabled}
                  aria-label="In-app notifications"
                  className={`settings-toggle ${
                    preferences.in_app_notifications_enabled
                      ? "settings-toggle-on"
                      : ""
                  }`}
                  onClick={() =>
                    handlePreferenceChange(
                      "in_app_notifications_enabled",
                      !preferences.in_app_notifications_enabled,
                    )
                  }
                  disabled={preferencesSaving}
                >
                  <span />
                </button>
              </div>

              <div className="settings-preference-row">
                <div className="settings-preference-icon">
                  <Mail size={17} />
                </div>

                <div className="settings-preference-copy">
                  <strong>Task email reminders</strong>
                  <p>Receive email reminders about upcoming task deadlines.</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.task_email_reminders_enabled}
                  aria-label="Task email reminders"
                  className={`settings-toggle ${
                    preferences.task_email_reminders_enabled
                      ? "settings-toggle-on"
                      : ""
                  }`}
                  onClick={() =>
                    handlePreferenceChange(
                      "task_email_reminders_enabled",
                      !preferences.task_email_reminders_enabled,
                    )
                  }
                  disabled={preferencesSaving}
                >
                  <span />
                </button>
              </div>

              <div className="settings-preference-row">
                <div className="settings-preference-icon">
                  <Mail size={17} />
                </div>

                <div className="settings-preference-copy">
                  <strong>Document expiry reminders</strong>
                  <p>Receive email reminders before your documents expire.</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.document_email_reminders_enabled}
                  aria-label="Document expiry reminders"
                  className={`settings-toggle ${
                    preferences.document_email_reminders_enabled
                      ? "settings-toggle-on"
                      : ""
                  }`}
                  onClick={() =>
                    handlePreferenceChange(
                      "document_email_reminders_enabled",
                      !preferences.document_email_reminders_enabled,
                    )
                  }
                  disabled={preferencesSaving}
                >
                  <span />
                </button>
              </div>

              {preferencesError && (
                <div className="settings-feedback settings-feedback-error" role="alert">
                  <AlertCircle size={15} />
                  {preferencesError}
                </div>
              )}

              {preferencesSuccess && (
                <div className="settings-feedback settings-feedback-success" role="status">
                  <CheckCircle2 size={15} />
                  {preferencesSuccess}
                </div>
              )}

              {preferencesSaving && (
                <div className="settings-saving-indicator">
                  Saving preferences...
                </div>
              )}
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}