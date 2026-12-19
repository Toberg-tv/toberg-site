import fs from 'node:fs';
import path from 'node:path';
import { HtmlBasePlugin } from '@11ty/eleventy';

const MANIFEST_PATH = path.join('src', '_data', 'images.json');
const PROJECTS_PATH = path.join('src', '_data', 'projects.json');
const HIDDEN_PATH = path.join('src', '_data', 'hidden.json');

function loadJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function normalizePathPrefix(value = '/') {
  if (!value) return '/';
  const trimmed = String(value).replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

const pathPrefix = normalizePathPrefix(process.env.PATH_PREFIX);

function loadManifest() {
  return loadJson(MANIFEST_PATH, {});
}

function escapeAttr(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function (eleventyConfig) {
  const images = loadManifest();

  eleventyConfig.addPlugin(HtmlBasePlugin, { baseHref: pathPrefix });

  // Projects minus anything listed in src/_data/hidden.json (reversible hiding).
  eleventyConfig.addGlobalData('visibleProjects', () => {
    const hidden = loadJson(HIDDEN_PATH, []);
    const projects = loadJson(PROJECTS_PATH, []);
    return projects.filter((project) => !hidden.includes(project.slug));
  });

  eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets' });
  if (fs.existsSync('.nojekyll')) {
    eleventyConfig.addPassthroughCopy({ '.nojekyll': '.nojekyll' });
  }

  eleventyConfig.addShortcode(
    'picture',
    function (key, alt = '', sizes = '100vw', className = '', loading = 'lazy', fetchpriority = '') {
      const entry = images[key];
      if (!entry) return '';

      const { webp, fallback, fallbackType } = entry.formats;
      const webpSet = webp.map((s) => `${s.src} ${s.width}w`).join(', ');
      const fallbackSet = fallback.map((s) => `${s.src} ${s.width}w`).join(', ');
      const largest = fallback[fallback.length - 1];
      const fallbackMime = fallbackType === 'png' ? 'image/png' : 'image/jpeg';

      return `<picture>` +
        `<source type="image/webp" srcset="${webpSet}" sizes="${escapeAttr(sizes)}">` +
        `<img src="${largest.src}" srcset="${fallbackSet}" sizes="${escapeAttr(sizes)}" ` +
        `width="${entry.width}" height="${entry.height}" alt="${escapeAttr(alt)}" ` +
        `class="${escapeAttr(className)}" loading="${loading}"` +
        (fetchpriority ? ` fetchpriority="${escapeAttr(fetchpriority)}"` : '') +
        ` decoding="async">` +
        `</picture>`;
    }
  );

  eleventyConfig.addFilter('escapeAttr', escapeAttr);

  return {
    pathPrefix,
    dir: {
      input: 'src',
      output: '_site',
      includes: '_includes',
      data: '_data',
    },
    templateFormats: ['njk', 'md', 'html'],
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
  };
}
