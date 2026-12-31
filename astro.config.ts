import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { unified } from '@astrojs/markdown-remark'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import Compress from 'astro-compress'
import { defineConfig } from 'astro/config'
import rehypeKatex from 'rehype-katex'
import rehypeMermaid from 'rehype-mermaid'
import rehypeSlug from 'rehype-slug'
import remarkDirective from 'remark-directive'
import remarkMath from 'remark-math'
import UnoCSS from 'unocss/astro'
import { base, defaultLocale, themeConfig } from './src/config'
import { langMap } from './src/i18n/config'
import { rehypeCodeCopyButton } from './src/plugins/rehype-code-copy-button.mjs'
import { rehypeExternalLinks } from './src/plugins/rehype-external-links.mjs'
import { rehypeHeadingAnchor } from './src/plugins/rehype-heading-anchor.mjs'
import { rehypeImageProcessor } from './src/plugins/rehype-image-processor.mjs'
import { remarkContainerDirectives } from './src/plugins/remark-container-directives.mjs'
import { remarkLeafDirectives } from './src/plugins/remark-leaf-directives.mjs'
import { remarkReadingTime } from './src/plugins/remark-reading-time.mjs'

// Twikoo 2.x loads these locale shards by their original file names at runtime.
const twikooLocaleAssetPattern = /(?:^|\/)(?:twikoo\/dist\/locales\/)?(ja-JP|ko-KR|zh-TW)(?:\.js)?$/
const twikooDist = fileURLToPath(new URL('./node_modules/twikoo/dist', import.meta.url))
const astroAssetOutput = {
  assetFileNames(assetInfo: { names?: string[] }) {
    const locale = (assetInfo.names ?? [])
      .map(name => name.replaceAll('\\', '/'))
      .find(name => twikooLocaleAssetPattern.test(name))
      ?.match(twikooLocaleAssetPattern)?.[1]
    if (locale) {
      return `_astro/locales/${locale}.js`
    }

    // Keep Astro's default asset naming for everything else.
    const name = assetInfo.names?.[0] ?? ''
    if (name.includes('@_@')) {
      const [sanitizedName] = name.split('@_@')
      return `_astro/${sanitizedName}.[hash][extname]`
    }
    return '_astro/[name].[hash][extname]'
  },
}

const site = process.env.SITE_URL || process.env.PUBLIC_SITE_URL || themeConfig.site.url
const imageConfig = {
  image: {
    remotePatterns: [{ protocol: 'https' }],
    service: { entrypoint: 'astro/assets/services/noop' },
  },
}

export default defineConfig({
  site,
  base,
  compressHTML: true,
  trailingSlash: 'always', // Not recommended to change
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport', // hover, tap, viewport, load
  },
  ...imageConfig,
  i18n: {
    locales: Object.entries(langMap).map(([path, codes]) => ({
      path,
      codes: [...codes] as [string, ...string[]],
    })),
    defaultLocale,
  },
  integrations: [
    UnoCSS({
      injectReset: true,
    }),
    mdx(),
    // partytown({
    //   config: {
    //     forward: ['dataLayer.push', 'gtag'],
    //   },
    // }),
    sitemap(),
    Compress({
      CSS: false,
      HTML: true,
      Image: true,
      JavaScript: true,
      SVG: true,
    }),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkDirective,
        remarkMath,
        remarkContainerDirectives,
        remarkLeafDirectives,
        remarkReadingTime,
      ],
      rehypePlugins: [
        rehypeKatex,
        [rehypeMermaid, { strategy: 'pre-mermaid' }],
        rehypeSlug,
        rehypeHeadingAnchor,
        rehypeImageProcessor,
        rehypeExternalLinks,
        rehypeCodeCopyButton,
      ],
    }),
    syntaxHighlight: {
      type: 'shiki',
      excludeLangs: ['mermaid'],
    },
    shikiConfig: {
      // Available themes: https://shiki.style/themes
      themes: {
        light: 'material-theme-lighter',
        dark: 'material-theme-darker',
      },
    },
  },
  vite: {
    resolve: {
      // Twikoo 2.x only exports the package root; the theme imports dist assets directly.
      alias: {
        'twikoo/dist': twikooDist,
      },
    },
    environments: {
      client: { build: { rolldownOptions: { output: astroAssetOutput } } },
      prerender: { build: { rolldownOptions: { output: astroAssetOutput } } },
      ssr: { build: { rolldownOptions: { output: astroAssetOutput } } },
    },
    plugins: [
      {
        name: 'prefix-font-urls-with-base',
        transform(code, id) {
          if (!id.split('?')[0].endsWith('src/styles/font.css')) {
            return null
          }

          return code.replace(/url\(\s*(['"]?)\/fonts\//g, `url($1${base}/fonts/`)
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 600,
    },
  },
  devToolbar: {
    enabled: false,
  },
  // For local development
  server: {
    headers: {
      'Access-Control-Allow-Origin': 'https://comment.eaverse.top',
    },
  },
})
