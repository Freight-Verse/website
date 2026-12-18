const files = import.meta.glob<string>('./assets/{img,video}/*.{avif,webp}', { eager: true, query: '?url', import: 'default' });

function list(dir: string, name: string, ext: string) {
  const re = new RegExp(`/${dir}/${name}-(\\d+)\\.${ext}$`);
  const found = Object.entries(files)
    .flatMap(([path, url]) => {
      const m = path.match(re);
      return m ? [{ url, w: Number(m[1]) }] : [];
    })
    .sort((a, b) => a.w - b.w);
  if (!found.length) throw new Error(`No ${ext} files for ${dir}/${name}`);
  return found;
}

export const srcset = (dir: string, name: string, ext: 'avif' | 'webp') =>
  list(dir, name, ext).map((f) => `${f.url} ${f.w}w`).join(', ');
export const largest = (dir: string, name: string, ext: 'avif' | 'webp') => list(dir, name, ext).at(-1)!.url;
