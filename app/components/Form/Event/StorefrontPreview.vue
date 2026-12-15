<template>
	<div class="@container bg-white text-sm text-slate-900 wrap-anywhere">
		<div class="relative isolate aspect-2/1 bg-slate-100 after:absolute after:inset-0 after:bg-linear-to-b after:from-transparent after:to-black/65 @2xl:aspect-5/2">
			<ZImage :src="imageUrls[selectedImage] || '/svg/product-holder.svg'" :alt="state.name" fill class="z-0 [&_img]:object-cover" />
		</div>
		<div v-if="imageUrls.length > 1" class="flex gap-2 overflow-x-auto p-3" :aria-label="t('components.productUpdate.galleryLabel')" role="group">
			<button
				v-for="(url, index) in imageUrls"
				:key="url"
				type="button"
				class="h-12 w-20 shrink-0 rounded-sm ring-offset-2"
				:class="{ 'ring-2 ring-primary': selectedImage === index }"
				:aria-pressed="selectedImage === index"
				@click="selectedImage = index"
			>
				<ZImage :src="url" :alt="`${t('components.productUpdate.galleryLabel')} ${index + 1}`" fill class="[&_img]:object-cover" />
			</button>
		</div>
		<div class="relative grid items-start gap-6 px-4 pb-6 @2xl:grid-cols-[3fr_2fr] @2xl:px-8">
			<section :class="{ '-mt-5': imageUrls.length <= 1 }" class="relative z-10 rounded-lg bg-slate-50 p-4 shadow-sm ring-1 ring-slate-200 @2xl:col-start-2 @2xl:row-start-1">
				<h3 class="text-lg font-bold">{{ state.name || t('eventManagement.name') }}</h3>
				<p v-if="fromPrice" class="mt-1 font-semibold text-orange-700">{{ t('eventManagement.fromPrice', { price: fromPrice }) }}</p>
				<dl class="mt-4 space-y-3">
					<div v-for="detail in details" :key="detail.label" class="grid grid-cols-[auto_1fr] gap-x-2 last:border-t last:border-dashed last:border-slate-300 last:pt-3">
						<UIcon :name="detail.icon" class="row-span-2 mt-0.5 size-4 text-slate-500" />
						<dt class="font-semibold">{{ detail.label }}</dt>
						<dd class="text-slate-600">{{ detail.value || t('common.notSet') }}</dd>
					</div>
				</dl>
			</section>
			<div class="min-w-0 @2xl:col-start-1 @2xl:row-start-1 @2xl:pt-6">
				<h3 class="text-xl font-black uppercase">{{ t('eventManagement.getTicket') }}</h3>
				<p v-if="!tickets.length" class="mt-3 text-slate-600">{{ t('eventManagement.noActiveTickets') }}</p>
				<section v-for="(ticket, index) in tickets" :key="index" class="border-b border-dashed border-slate-300 py-5">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div>
							<p class="font-semibold uppercase">{{ state.name }}</p>
							<h4 class="font-bold uppercase">{{ ticket.name }}</h4>
							<p class="mt-1 font-semibold text-orange-700">{{ t('eventManagement.personPrice', { price: ticket.price }) }}</p>
						</div>
						<span aria-hidden="true" class="flex items-center gap-4 rounded-md border border-slate-200 px-3 py-2 text-slate-500">
							<UIcon name="i-lucide-minus" /> 0 <UIcon name="i-lucide-plus" />
						</span>
					</div>
					<div v-if="ticket.description" class="description" v-html="sanitizeDescription(ticket.description)" />
				</section>
				<section v-if="description" class="mt-6">
					<h3 class="text-xl font-black uppercase">{{ t('eventManagement.aboutEvent') }}</h3>
					<div class="description" v-html="description" />
				</section>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import sanitizeHtml from 'sanitize-html';
import type { EventDetailsForm } from '~/utils/event-form';

const props = defineProps<{
	state: EventDetailsForm;
	imageUrls: string[];
	date: string;
	fromPrice: string;
	tickets: { name: string; price: string; description: string }[];
}>();
const { t } = useI18n();

const selectedImage = ref(0);
watch(() => props.imageUrls, () => {
	selectedImage.value = 0;
});

const details = computed(() => [
	{ icon: 'i-lucide-calendar-days', label: t('eventManagement.reviewEventDate'), value: props.date },
	{
		icon: 'i-lucide-clock',
		label: t('eventManagement.eventTime'),
		value: [props.state.starts_at, props.state.ends_at].map((date) => date.slice(11, 16)).filter(Boolean).join(' – '),
	},
	{ icon: 'i-lucide-map-pin', label: t('eventManagement.venue'), value: props.state.venue },
]);

function sanitizeDescription(html: string) {
	return sanitizeHtml(html, {
		allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ol', 'ul', 'li', 'figure', 'img'],
		allowedAttributes: { img: ['src', 'alt'] },
		allowedSchemes: ['http', 'https'],
		allowProtocolRelative: false,
	});
}
const description = computed(() => sanitizeDescription(props.state.description));
</script>

<style scoped>
.description {
	margin-top: 0.75rem;
	line-height: 1.65;
	white-space: pre-line;
}

.description :deep(ul),
.description :deep(ol) {
	padding-left: 1.25rem;
	list-style: revert;
}

.description :deep(img) {
	max-width: 100%;
	margin-block: 1rem;
}
</style>
