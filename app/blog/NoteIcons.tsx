// The tab icons for the pages under /blog that work out their metadata per
// request. When icons are part of that metadata, vinext marks each one with
// "/blog/<slug>:<hash>:<n>", and Google follows the mark as if it were an
// address, so every article added another 404 to Search Console. These pages
// therefore set `icons: null` and write the same links the root layout names;
// React lifts them into <head>.
export function NoteIcons() {
  return (
    <>
      <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
      <link rel="icon" href="/icon-512.png" type="image/png" sizes="512x512" />
      <link rel="apple-touch-icon" href="/apple-touch-icon.png" type="image/png" sizes="180x180" />
    </>
  );
}
