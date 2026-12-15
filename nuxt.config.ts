import { fileURLToPath } from 'node:url';

// https://nuxt.com/docs/api/configuration/nuxt-config
const isProductionBuild = process.env.NODE_ENV === 'production';
const isVitest = process.env.VITEST === 'true';

export default defineNuxtConfig({
	// The test runner also starts Nuxt. Keep its generated files out of the running Portal.
	...(isVitest && { buildDir: '.cache/nuxt-test' }),
	modules: [
		...(isProductionBuild ? [] : ['@nuxt/test-utils/module']),
		'@pinia/nuxt',
		'@nuxt/image',
		'@nuxtjs/i18n',
		'@vueuse/motion/nuxt',
		'@vueuse/nuxt',
		'@nuxt/eslint',
		'@nuxt/ui',
		'@vueuse/nuxt',
		[
			'@nuxtjs/google-fonts',
			{
				families: {
					Lato: {
						wght: '300..900',
						italic: '300..900',
					},
				},
				preload: true,
			},
		],
	],

	app: {
		head: {
			// Document title / favicon via usePlatformShell (runtimeConfig.public.appPlatform).
			title: 'Portal',
			link: [
				{ rel: 'stylesheet', href: 'https://fonts.googleapis.com/icon?family=Material+Icons' },
				{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
			],
		},
		baseURL: process.env.NODE_ENV === 'prod' ? '/' : '/',
	},

	css: ['~/assets/css/main.css'],

	colorMode: {
		preference: 'light',
	},

	// routeRules: {
	// 	'/**': {
	// 		proxy: { to: 'http://127.0.0.1:8888/**' },
	// 	},
	// },
	// nitro: {
	// 	devProxy: {
	// 		'/api': {
	// 			target: 'http://localhost:8888',
	// 			headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
	// 			prependPath: true,
	// 			changeOrigin: true,
	// 		},
	// 	},
	// },

	runtimeConfig: {
		apiKey: process.env.API_KEY,
		requestSignatureSecret: process.env.REQUEST_SIGNATURE_SECRET,
		jwtSecret: process.env.JWT_SECRET,
		public: {
			baseUrl: process.env.BASE_URL,
			version: process.env.APP_VERSION,
			// Platform Shell — empty at bake; set NUXT_PUBLIC_APP_PLATFORM at container/dev start (wemotoo|yeppi).
			appPlatform: '',
		},
	},

	alias: {
		'#root': fileURLToPath(new URL('.', import.meta.url)),
	},

	routeRules: {
		'/api**': {
			// enable CORS
			cors: true, // if enabled, also needs cors-preflight-request.ts Nitro middleware to answer CORS preflight requests
			headers: {
				// CORS headers
				'Access-Control-Allow-Origin': '*', // 'http://example:6006', has to be set to the requesting domain that you want to send the credentials back to
				'Access-Control-Allow-Methods': '*', // 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS'
				'Access-Control-Allow-Credentials': 'true',
				'Access-Control-Allow-Headers': '*', // 'Origin, Content-Type, Accept, Authorization, X-Requested-With'
				'Access-Control-Expose-Headers': '*',
				// 'Access-Control-Max-Age': '7200', // 7200 = caching 2 hours (Chromium default), https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Access-Control-Max-Age#directives
			},
		},
	},

	future: {
		compatibilityVersion: 4,
	},

	features: {
		inlineStyles: false,
	},

	compatibilityDate: '2024-04-03',

	nitro: {
		compressPublicAssets: true,
		sourceMap: !isProductionBuild,
	},

	vite: {
		cacheDir: isVitest ? 'node_modules/.cache/vite-test' : 'node_modules/.cache/vite-portal',
		...(isVitest && { server: { hmr: false } }),
		resolve: {
			// Prefer "browser" entry for client build so yeppi-common uses browser-safe bundle (no Node crypto).
			conditions: ['browser', 'import', 'module', 'default'],
		},
		// Ensure zod is pre-bundled for SSR to avoid undefined errors.
		// Keep yeppi-common out of the Vite dep cache: the git package stays at 1.0.0,
		// so new named exports are otherwise served from a stale prebundle.
		optimizeDeps: {
			include: ['zod'],
			exclude: ['yeppi-common'],
		},
		ssr: {
			noExternal: ['zod'],
		},
		css: {
			preprocessorOptions: {
				scss: {
					charset: false,
				},
			},
		},
		build: {
			cssCodeSplit: false,
			sourcemap: !isProductionBuild,
		},
		server: {
			fs: {
				allow: [
					'.', // project root
					'..', // parent directory for potential shared modules
				],
			},
		},
	},

	eslint: {
		config: {
			stylistic: {
				indent: 'tab',
				quotes: 'single',
				semi: true,
				braceStyle: '1tbs',
			},
		},
	},

	i18n: {
		locales: [
			{ code: 'en', name: 'English', file: 'en.json' },
			{ code: 'ms', name: 'Bahasa Melayu', file: 'ms.json' },
			{ code: 'zh-CN', name: '简体中文', file: 'zh-CN.json' },
		],
		defaultLocale: 'en',
		lazy: true,
		langDir: 'locales',
		strategy: 'no_prefix',
	},

	// Default `/api/_nuxt_icon` collides with Wemotoo CRM nginx (`/api/` → Nest).
	// Keep this outside `/api` so icons are served by Nuxt on the same host as Nest.
	icon: {
		localApiEndpoint: '/_nuxt_icon',
	},
});
