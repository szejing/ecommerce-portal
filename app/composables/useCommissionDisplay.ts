export function useCommissionDisplay() {
	const { t, n, locale } = useI18n();
	const label = (key: string) => t(`affiliateCommission.${key}`);
	const dateTimeFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
		dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur',
	}));
	function timestamp(value: string) {
		const date = new Date(value);
		return Number.isFinite(date.getTime()) ? dateTimeFormat.value.format(date) : label('unavailable');
	}
	function money(value: number | string | null, currency: string) {
		if (value == null || String(value).trim() === '' || !Number.isFinite(Number(value)) || !/^[a-z]{3}$/i.test(currency)) return label('unavailable');
		return n(Number(value), { style: 'currency', currency, currencyDisplay: 'code' });
	}
	return { label, timestamp, money, n };
}
