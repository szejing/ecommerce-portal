const publicPaths = ['/login', '/forgot-password', '/reset-password'];

export default defineNuxtPlugin(async (_) => {
	if (!import.meta.client) {
		return;
	}

	const authStore = useAuthStore();
	// Only explicit account changes invalidate another tab's in-memory user.
	if (typeof BroadcastChannel !== 'undefined') {
		const channel = new BroadcastChannel('portal-session');
		channel.onmessage = ({ data }) => {
			if (data === 'logout' && authStore.user) window.location.replace('/login');
			if (data === 'login' && authStore.user) window.location.reload();
		};
		authStore.$onAction(({ name, after }) => {
			if (name === 'login' || name === 'logout') {
				after((success) => {
					if (success) channel.postMessage(name);
				});
			}
		});
		if (import.meta.hot) import.meta.hot.dispose(() => channel.close());
	}

	const route = useRoute();
	if (publicPaths.includes(route.path)) {
		return;
	}

	try {
		if (!authStore.user) return;
		const appStore = useAppStore();
		await appStore.init();
	} catch {
		// Session gating runs in auth.global; avoid duplicate redirects that race hydration.
	}
});
