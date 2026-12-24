// Public Android release. Update this record after uploading and verifying a
// new immutable APK in the existing public product-download bucket.
export const androidRelease = Object.freeze({
  version: '1.1.0',
  build: 4,
  bytes: 129732028,
  sha256: '22f12f3edae2ec4a2d547a5fe65c0824f4b4be76959e4bc76e8cb021f1e06eb8',
  downloadUrl:
    'https://s3.eu-central-003.backblazeb2.com/cadencea-products/updates/cadencea-mobile/android/Cadencea-1.1.0-android-build4.apk',
});

// Enable the website invitation only after the current build is available to
// external testers and its public TestFlight invitation has been verified.
export const iosBetaRelease: { version: string; invitationUrl: string | null } = {
  version: '1.1.0',
  invitationUrl: null,
};
