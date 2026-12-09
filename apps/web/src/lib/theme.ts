/** Tints the mobile browser bar with the brand colour defined in theme.css. */
export function syncThemeColor(): void {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--theme-color').trim();
  if (!value) return;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = value;
}
