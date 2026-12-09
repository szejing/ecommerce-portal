<template>
	<UForm :schema="loginSchema" :state="state" class="w-full space-y-4" @submit="onSubmit" @error="onError">
		<UCard variant="outline" class="w-full">
			<template #header>
				<div>
					<div class="flex lg:hidden w-full">
						<NuxtImg class="my-2 mx-auto w-full max-w-56 rounded-sm" :src="logoSrc" :alt="logoAlt" />
					</div>
					<h1 class="text-center">{{ t('auth.loginTitle') }}</h1>
				</div>
			</template>

			<div class="flex flex-col gap-2">
				<UAlert
					v-if="serverReachabilityError"
					color="error"
					variant="soft"
					icon="i-lucide-wifi-off"
					:title="t('auth.serverUnreachableTitle')"
					:description="t('auth.serverUnreachableDescription')"
				/>

				<UFormField :label="t('auth.merchantId')" name="section_merchant_id" required>
					<UInput :model-value="state.merchant_id" autocomplete="section-login organization" @update:model-value="setMerchantId" />
				</UFormField>

				<UFormField :label="t('auth.email')" name="email_address" required>
					<UInput v-model="state.email_address" inputmode="email" autocomplete="section-login email" />
				</UFormField>

				<UFormField :label="t('auth.password')" name="password" required>
					<UInput v-model="state.password" autocomplete="current-password" :type="state.show ? 'text' : 'password'">
						<template v-if="state.password?.length" #trailing>
							<UButton
								type="button"
								color="neutral"
								variant="link"
								size="sm"
								:icon="state.show ? 'i-lucide-eye-off' : 'i-lucide-eye'"
								:aria-label="state.show ? t('common.hidePassword') : t('common.showPassword')"
								:aria-pressed="state.show"
								aria-controls="password"
								@click="togglePasswordVisibility"
							/>
						</template>
					</UInput>
				</UFormField>
			</div>

			<template #footer>
				<div class="flex flex-col gap-2">
					<UButton block size="md" color="primary" variant="outline" type="submit" class="max-lg:min-h-11" :loading="loading">{{ t('common.submit') }}</UButton>
					<NuxtLink to="/forgot-password" class="text-center text-sm text-muted hover:underline">{{ t('auth.forgotPassword') }}</NuxtLink>
				</div>
			</template>
		</UCard>
	</UForm>
</template>

<script lang="ts" setup>
import { isMasterLoginId } from 'yeppi-common';
import { LoginValidation } from '~/utils/schema';
import type { FormSubmitEvent, FormErrorEvent } from '#ui/types';
import type { z } from 'zod';
import { useAuthStore } from '~/stores';
import { WMID_STORAGE_KEY } from '~/utils/auth/merchant-id';

const { t } = useI18n();
const { logoSrc, logoAlt } = usePlatformShell();
const loginSchema = computed(() => LoginValidation(t));

type Schema = z.infer<ReturnType<typeof LoginValidation>>;

const LOGIN_EMAIL_KEY = 'wemotoo-login-email';

const state = reactive({
	merchant_id: undefined as string | undefined,
	email_address: undefined as string | undefined,
	password: undefined as string | undefined,
	show: false as boolean,
});

const loadStoredMerchantId = () => {
	if (import.meta.client) {
		try {
			const storedMerchantId = localStorage.getItem(WMID_STORAGE_KEY);
			if (storedMerchantId?.trim()) state.merchant_id = storedMerchantId.trim().toUpperCase();

			const storedEmail = localStorage.getItem(LOGIN_EMAIL_KEY);
			if (storedEmail?.trim()) state.email_address = storedEmail.trim();
		} catch {
			// ignore (e.g. private mode)
		}
	}
};

const authStore = useAuthStore();
const { loading, serverReachabilityError } = storeToRefs(authStore);

const HEARTBEAT_INTERVAL_MS = 5000;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

const togglePasswordVisibility = () => {
	state.show = !state.show;
};

onMounted(() => {
	loadStoredMerchantId();
	void authStore.checkHeartbeat();
	heartbeatTimer = setInterval(() => {
		void authStore.checkHeartbeat();
	}, HEARTBEAT_INTERVAL_MS);
});

onUnmounted(() => {
	if (heartbeatTimer) {
		clearInterval(heartbeatTimer);
		heartbeatTimer = null;
	}
});

const setMerchantId = (value: string | undefined) => {
	state.merchant_id = value ? value.toUpperCase() : undefined;
};

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	const { merchant_id, email_address, password } = event.data;

	const success = await authStore.login(merchant_id, email_address, password);

	if (success) {
		try {
			localStorage.setItem(WMID_STORAGE_KEY, merchant_id.trim());
			localStorage.setItem(LOGIN_EMAIL_KEY, email_address.trim());
		} catch {
			// ignore (e.g. private mode)
		}
		navigateTo(authStore.hasCustomStaffRoles ? '/my-appointments' : isMasterLoginId(merchant_id) ? '/announcements' : '/');
	}
};

const onError = async (event: FormErrorEvent) => {
	const firstError = event.errors[0];
	if (firstError?.name) {
		const element = document.getElementById(firstError.name);
		element?.focus();
		element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}
};
</script>

<style scoped>
/* Hide the password reveal button in Edge */
::-ms-reveal {
	display: none;
}
</style>
