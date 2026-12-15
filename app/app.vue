<template>
	<UApp :toaster="toastToaster">
		<NuxtRouteAnnouncer />
		<main v-if="authStore.verificationUnavailable" class="flex min-h-dvh items-center justify-center bg-elevated/30 p-5">
			<UCard class="w-full max-w-sm text-center" :ui="{ body: 'space-y-4' }">
				<UIcon name="i-lucide-cloud-off" class="size-10 text-muted" />
				<div role="alert">
					<h1 class="text-xl font-semibold">{{ t('auth.serverUnreachableTitle') }}</h1>
					<p class="mt-2 text-sm text-muted">{{ t('auth.serverUnreachableDescription') }}</p>
				</div>
				<UButton block icon="i-lucide-refresh-cw" @click="retryVerification">{{ t('error.tryAgain') }}</UButton>
				<NuxtLink to="/login" class="text-sm text-muted hover:underline">{{ t('auth.backToLogin') }}</NuxtLink>
			</UCard>
		</main>
		<NuxtLayout v-else>
			<NuxtLoadingIndicator color="repeating-linear-gradient(to right,#C2C9FF 0%,#402E7A 100%)" />
			<NuxtPage />
		</NuxtLayout>
	</UApp>
</template>

<script lang="ts" setup>
import { ZModalMessage } from '#components';
import { ICONS } from '~/utils/icons';
import { getToastProgress, toastToaster } from '~/utils/toast-appearance';

const toast = useToast();
const { t } = useI18n();
const authStore = useAuthStore();

function retryVerification() {
	if (authStore.verificationUnavailable) window.location.reload();
}

onMounted(() => window.addEventListener('online', retryVerification));
onUnmounted(() => window.removeEventListener('online', retryVerification));

const appUiStore = useAppUiStore();
const { toastNotification, modal } = storeToRefs(appUiStore);

const colorMode = useColorMode();
const { platform, faviconIco, faviconPng, appleTouchIcon } = usePlatformShell();

const color = computed(() => (colorMode.value === 'dark' ? '#1b1718' : 'white'));

useHead({
	meta: [
		{ charset: 'utf-8' },
		{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
		{ key: 'theme-color', name: 'theme-color', content: color },
	],
	link: [
		{ key: 'icon-ico', rel: 'icon', type: 'image/x-icon', href: faviconIco },
		{ key: 'icon-png', rel: 'icon', type: 'image/png', href: faviconPng },
		{ key: 'apple-touch-icon', rel: 'apple-touch-icon', href: appleTouchIcon },
	],
	htmlAttrs: {
		'lang': 'en',
		'data-platform': platform,
	},
});

watch(toastNotification, () => {
	if (toastNotification.value) {
		toast.add({
			id: toastNotification.value.id,
			color: toastNotification.value.color,
			title: toastNotification.value.title,
			description: toastNotification.value.description,
			icon: toastNotification.value.icon,
			duration: toastNotification.value.timeout,
			progress: getToastProgress(toastNotification.value.color),
			closeIcon: ICONS.CLOSE_ROUNDED,
		});
	}
});

watch(modal, () => {
	const m = useOverlay();
	if (modal.value) {
		m.create(ZModalMessage, {
			props: {
				notification: modal.value,
				action: 'Ok',
				onConfirm: () => {
					appUiStore.clearModal();
				},
			},
		});
	}
});
</script>

<style scoped></style>
