# QuitKind mobile

Expo / React Native prototype. Internal package identifiers retain the original Puffless name.

```sh
npm ci
npm run start
```

Use Expo Go with a local development API. Set `EXPO_PUBLIC_API_URL` in a local `.env` file to an API reachable from your device. Public environment values are visible in the client bundle; never put credentials there.

```sh
npm run typecheck
npm run export:pilot
```

Internal EAS builds use the profiles in `eas.json`. Sign in with your own Expo account and configure your own application identifiers before distributing a build. Release API URLs must use HTTPS. Native session tokens use Expo SecureStore; other non-sensitive preferences use AsyncStorage.

See [security notes](../SECURITY.md) before distribution. Do not run the demo seeder against a shared or production database.
