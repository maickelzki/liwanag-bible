# Test-only signing key

`test.keystore` signs the test APKs that GitHub Actions builds, so each new test APK
installs over the previous one without uninstalling.

- It is for testing only. Its password is the public default `android`.
- Never use it for Google Play or the App Store. The store build uses a separate
  upload key kept in GitHub secrets (see `.github/workflows/android.yml`).
