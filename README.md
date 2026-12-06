<p align="center">
  <img src="assets/icon.png" alt="Quabble app icon" width="160" />
</p>

<h1 align="center">Quabble</h1>

## Description

A solo crossword-style word game. Roll 12 lettered dice, then arrange every letter into a single grid
of valid NWL2023 words. Works offline. Built with Expo for iOS, Android and web.

## Development

Requires Node 24 and npm.

```bash
npm install           # install dependencies
npm run ios           # build and run the dev client (or: npm run android)
npm start             # dev server, once a dev client is installed
npm run web           # run in the browser
npm run check         # lint, formatting, types and tests
npm run doctor        # Expo dependency checks
```

Build for TestFlight:

```bash
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

Bump `version` in `app.json` whenever native code changes, so updates only reach compatible builds.
