import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

const SITE = 'https://diyorbekrasulov.github.io/larpversity';
const TITLE = 'Larpversity: talk like an engineer until you are one';
const DESCRIPTION =
  'Learn computer science by bluffing through standups, code reviews and interviews. Free, and you can try it without an account.';

// The HTML shell around every page of the web build. The title and link
// previews live here because crawlers only read the static file.
export default function Root({ children }: { children: ReactNode }) {
  // Expo's own styles, fonts and scripts for the page.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content={`${SITE}/og.png`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="theme-color" content="#F6F8F8" />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
