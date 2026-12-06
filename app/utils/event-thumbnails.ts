import { PRODUCT_GALLERY_MAX } from 'yeppi-common';

export const EVENT_THUMBNAIL_MAX = PRODUCT_GALLERY_MAX;

type EventThumbnailSource = {
	thumbnail_urls?: string[] | null;
	thumbnail_url?: string | null;
	thumbnail?: { url?: string | null } | null;
	images?: Array<{ url?: string | null }> | null;
} | null | undefined;

function trimUrls(urls: Array<string | null | undefined>): string[] {
	return urls.map((url) => url?.trim() ?? '').filter(Boolean);
}

export function eventThumbnailUrls(event: EventThumbnailSource): string[] {
	const listed = trimUrls(event?.thumbnail_urls ?? []);
	if (listed.length) return listed.slice(0, EVENT_THUMBNAIL_MAX);

	const fromImages = trimUrls((event?.images ?? []).map((image) => image?.url));
	if (fromImages.length) return fromImages.slice(0, EVENT_THUMBNAIL_MAX);

	const cover = event?.thumbnail_url?.trim() || event?.thumbnail?.url?.trim();
	return cover ? [cover] : [];
}

export function appendEventThumbnails(existing: string[], uploaded: string[]): string[] {
	return [...existing, ...uploaded].map((url) => url.trim()).filter(Boolean).slice(0, EVENT_THUMBNAIL_MAX);
}

export function withoutEventThumbnail(existing: string[], removed: unknown): string[] {
	const url = typeof removed === 'string'
		? removed
		: removed && typeof removed === 'object' && 'url' in removed
			? String((removed as { url?: string }).url ?? '')
			: '';
	if (!url) return existing;
	return existing.filter((item) => item !== url);
}

export function uniqueImageFile(file: File): File {
	const dot = file.name.lastIndexOf('.');
	const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
	const stem = (dot >= 0 ? file.name.slice(0, dot) : file.name)
		.replace(/[^\w.-]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40) || 'image';
	const safeExt = /^\.[a-z0-9]+$/.test(ext) ? ext : '';
	return new File([file], `${stem}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`, { type: file.type });
}
