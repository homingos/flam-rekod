/** One source for the extension's download and its install steps: the landing
 *  page and the dashboard's first-run checklist both read them. Internal build:
 *  not on the Chrome Web Store. The zip is built into public/ by `pnpm ext:zip`
 *  on every dev and build, from apps/extension/ as it is. */
export const EXTENSION_URL = '/flam-rekod-extension.zip';

export const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="mono text-[13px] text-ink">{children}</code>
);

export const INSTALL_STEPS: React.ReactNode[] = [
  <>Download the extension and unzip it. Keep the folder: Chrome loads it from there.</>,
  <>Open <Code>chrome://extensions</Code> and turn on <strong className="font-medium text-ink">Developer mode</strong>, top right.</>,
  <>Click <strong className="font-medium text-ink">Load unpacked</strong> and pick the unzipped folder.</>,
  <>Pin Flam Rekod, then sign in on the dashboard. The extension uses that session.</>,
  <>On any page, press <Code>⌥⇧J</Code> to record.</>,
];
