import { defaultVoucherScope, voucherScopeFields, type VoucherMetadata, type VoucherScope, type VoucherScopeOptions } from '~/utils/voucher/scope';

export function useVoucherScopeForm(original?: () => VoucherMetadata | null | undefined) {
	const create = !original;
	const { $api } = useNuxtApp();
	const { t } = useI18n();
	const options = ref<VoucherScopeOptions>();
	const draft = ref<VoucherScope>();
	const loading = ref(true);
	const showError = ref(false);

	function reset() {
		const saved = original?.()?.scope;
		draft.value = saved ? JSON.parse(JSON.stringify(saved)) as VoucherScope : undefined;
		showError.value = false;
	}

	if (original) watch(original, reset, { immediate: true });

	async function load() {
		loading.value = true;
		try {
			const result = await $api.voucher.getScopeOptions();
			options.value = result;
			if (create) draft.value = defaultVoucherScope(result.package);
		} catch {
			options.value = undefined;
		} finally {
			loading.value = false;
		}
	}

	onMounted(load);

	const dirty = computed(() => {
		const initial = create && options.value ? defaultVoucherScope(options.value.package) : original?.()?.scope;
		return JSON.stringify(draft.value) !== JSON.stringify(initial);
	});
	const result = computed(() => voucherScopeFields(draft.value, original?.(), options.value, create));
	const error = computed(() => showError.value && result.value.error
		? t(`components.voucherScope.${result.value.error}`)
		: undefined);

	function submitFields() {
		if (!result.value.error) return result.value.fields;
		showError.value = true;
		const section = document.getElementById('section-voucher-eligibility');
		section?.scrollIntoView?.({ block: 'start' });
		section?.focus();
	}

	return { options, draft, loading, load, reset, dirty, error, submitFields };
}
