# Repro landing page

English and Persian share one React and TypeScript page. Open `/?lang=en` or `/?lang=fa`. The language button changes the URL, direction and metadata, and remembers the selection in local storage. Without a preference, Repro uses the browser language. No analytics, external font requests or API keys are required.

## Development

Use Node.js 24. Keep the repository's `docs/` directory beside `site/` for the original desktop captures and silent videos.

```sh
cd site
npm ci
npm run dev
```

Run `npm run build` for a type check and static build. Serve the contents of `dist/` over HTTP or HTTPS. Asset paths are relative so a subdirectory also works. The desktop release and its file names are configured in `src/copy.ts`. Verify the four download URLs against each new GitHub release before changing the version.

## Browser checks

Run `npm ci` and `npx playwright install chromium` in the repository root to get the desktop project's Playwright dependency and browser. In `site/`, build and start `npm run preview`, then run `npm run check` in another terminal in that directory. The test defaults to `http://127.0.0.1:4173/`. Set `SITE_URL` to a different local preview or `CHROMIUM_PATH` to use an installed Chromium with MP4 playback.

The checks exercise both writing directions at six widths, mobile navigation, FAQs, download options, the screenshot viewer, video playback, and language preference.

## Assets

- [Motion for React](https://motion.dev/docs/react) handles transitions. [Rough Notation](https://roughnotation.com/) draws the headline mark. The page respects reduced motion preferences.
- Icons come from [Lucide](https://lucide.dev/) and [React Icons](https://react-icons.github.io/react-icons/). Vendor marks belong to their respective owners.
- [Fontsource](https://fontsource.org/) supplies Inter Tight, Vazirmatn and IBM Plex Mono locally.
- The retro computer illustration was generated for this page. [Vite Image Tools](https://github.com/JonasKruckenberg/imagetools) produces responsive WebP variants at build time. Screenshots and walkthroughs are captures from Repro.
