<template>
	<div class="flex flex-col bg-white pb-9 mb-20 text-base text-[#1f2326] wrap-anywhere" lang="en">
		<div class="relative isolate aspect-2/1 w-full bg-white after:absolute after:inset-0 after:bg-linear-to-b after:from-transparent after:to-black/65 after:to-90% @2xl:aspect-5/2">
			<ZImage :src="cover || '/svg/product-holder.svg'" :alt="state.name" fill class="z-0 [&_img]:object-cover [&_img]:object-top" />
		</div>
		<div class="mt-10 flex w-full flex-col-reverse items-start overflow-clip @2xl:mt-20 @2xl:flex-row @2xl:px-20">
			<div class="mx-4 min-w-0 basis-3/5 self-stretch @2xl:mx-auto">
				<h2 class="mt-6 text-[28px] text-[#0c1e30] @2xl:mt-0">
					LET'S GET
					<span class="relative mx-1 inline-block px-2 pb-1">
						<img class="absolute inset-x-0 bottom-0 h-auto w-full" src="~/assets/event/bg-brush-stroke.png" alt="" />
						<span class="relative">YOUR TICKET</span>
					</span>
				</h2>
				<p v-if="!tickets.length" class="mt-3 text-sm text-[#6a7077]">{{ t('eventManagement.noActiveTickets') }}</p>
				<div class="divide-y divide-[#cacaca]">
					<article v-for="(ticket, index) in tickets" :key="index" class="py-8">
						<div class="flex flex-wrap justify-between gap-4 text-[#0c1e30]">
							<div class="min-w-0 flex-auto @2xl:basis-1/3">
								<h3 class="font-semibold uppercase">{{ state.name }}</h3>
								<h4 class="mt-1 font-semibold uppercase">{{ ticket.name }}</h4>
								<p class="mt-1 text-sm text-[#6a7077]">
									<span class="text-base font-semibold text-[#f37323]">{{ ticket.price }}</span> / person
								</p>
							</div>
							<div v-if="!ended" class="order-last flex h-12 w-full items-center @2xl:order-none @2xl:w-auto" aria-hidden="true">
								<span class="grid size-6 place-items-center rounded-full bg-[#f37323] text-white opacity-50">
									<UIcon name="i-heroicons-minus" class="size-4" />
								</span>
								<span class="mx-3 grid h-12 w-19 place-items-center border border-stone-300 text-lg font-medium @2xl:mx-4 @2xl:w-25">0</span>
								<span class="grid size-6 place-items-center rounded-full bg-[#f37323] text-white">
									<UIcon name="i-heroicons-plus" class="size-4" />
								</span>
							</div>
							<div v-if="ticket.description" class="w-full text-[#1f2326]" v-html="ticket.description" />
						</div>
					</article>
				</div>
				<section v-if="description" class="mt-8">
					<h2 class="text-[28px] leading-none text-[#0c1e30]">ABOUT THIS EVENT</h2>
					<div class="description mt-3 leading-relaxed" v-html="description" />
				</section>
			</div>
			<aside class="event-details mx-4 min-w-0 basis-2/5 self-stretch px-6 pt-6 pb-12 text-sm @2xl:sticky @2xl:top-24 @2xl:mr-0 @2xl:ml-10 @2xl:self-start">
				<div class="flex">
					<div class="min-w-0 basis-2/3">
						<h1 class="pr-4 text-base font-bold">{{ state.name || t('eventManagement.name') }}</h1>
						<p v-if="fromPrice" class="text-[#6a7077]">
							From <span class="text-base font-semibold text-[#f37323]">{{ fromPrice }}</span> / person
						</p>
					</div>
					<div v-if="state.ends_at" class="flex basis-1/3 items-start justify-end pt-2">
						<img v-if="ended" src="~/assets/event/event-ended.png" class="w-30" alt="Ended" />
						<img v-else src="~/assets/event/event-active.png" class="w-30" alt="Selling fast" />
					</div>
				</div>
				<div v-if="organizer" class="mt-4">
					<h3 class="font-semibold">Organized by</h3>
					<ZImage :src="organizer" fill class="mt-2 size-10! rounded-md @3xl:size-12.5! [&_img]:object-cover" />
				</div>
				<dl>
					<div v-for="detail in details" :key="detail.label" class="mt-4 last:border-t-2 last:border-dashed last:border-[#cacaca] last:pt-4">
						<dt class="font-semibold">{{ detail.label }}</dt>
						<dd class="mt-1 text-[#6a7077]">{{ detail.value || t('common.notSet') }}</dd>
					</div>
				</dl>
				<div class="mt-8 text-center text-[#f37323]">
					<button type="button" disabled class="w-full border-2 px-4 pt-4 pb-3 text-[1.3rem] leading-none">VIEW MORE DETAILS</button>
					<button type="button" disabled class="mt-3 flex w-full items-center justify-center gap-1 py-2 text-xl">
						<img src="~/assets/event/pdf.svg" class="size-6" alt="" /> TERMS AND PRIVACY
					</button>
				</div>
			</aside>
		</div>
	</div>
</template>

<script setup lang="ts">
import sanitizeHtml from 'sanitize-html';
import { GROUP_CODE, MERCHANT } from 'yeppi-common';
import { eventInputDate, type EventDetailsForm, type EventTicketTypeInput } from '~/utils/event-form';

const props = defineProps<{
	state: EventDetailsForm;
	cover?: string;
	ticketTypes: EventTicketTypeInput[];
}>();
const { t } = useI18n();
const merchant = useMerchantInfoStore();
const organizer = computed(() => merchant.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.THUMBNAIL)?.getString());
const ended = computed(() => {
	const { ends_at, timezone } = props.state;
	try {
		return !!ends_at && ends_at <= eventInputDate(new Date().toISOString(), timezone);
	} catch {
		return false;
	}
});

const details = computed(() => {
	const dates = [props.state.starts_at, props.state.ends_at].filter(Boolean);
	return [
		{ label: 'Date', value: [...new Set(dates.map((date) => date.slice(0, 10)))].join(' – ') },
		{ label: 'Time', value: dates.map((date) => date.slice(11, 16)).join(' – ') },
		{ label: 'Location', value: props.state.venue },
	];
});

const tickets = computed(() => props.ticketTypes.filter((ticket) => ticket.is_active).map((ticket) => ({
	name: ticket.name,
	amount: ticket.price,
	price: `${ticket.currency_code === 'MYR' ? 'RM' : ticket.currency_code} ${Number(ticket.price).toFixed(2)}`,
	description: sanitizeDescription(ticket.description?.replace(/\r\n/g, '<br>') ?? ''),
})));
const fromPrice = computed(() => tickets.value.slice().sort((a, b) => a.amount - b.amount)[0]?.price);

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
.event-details {
	background: url('~/assets/event/event-details.png') no-repeat bottom / cover;
}
.description :deep(p) {
	margin-bottom: 0.75rem;
}

.description :deep(p:last-child) {
	margin-bottom: 0;
}

.description :deep(a) {
	text-decoration: underline;
}

.description :deep(ul),
.description :deep(ol) {
	padding-left: 1.25rem;
	margin-bottom: 0.75rem;
}

.description :deep(ul) {
	list-style: disc;
}

.description :deep(ol) {
	list-style: decimal;
}

.description :deep(li) {
	margin-top: 0.2rem;
}

.description :deep(figure) {
	margin: 0;
}

.description :deep(img) {
	display: block;
	width: 100%;
	height: auto;
	margin: 0.75rem 0;
	border-radius: 0.5rem;
}
</style>
