import { describe, expect, it } from 'vitest';
import { PRODUCT_GALLERY_MAX } from 'yeppi-common';
import { appendEventThumbnails, eventThumbnailUrls, uniqueImageFile, withoutEventThumbnail } from '~/utils/event-thumbnails';

describe('event thumbnails', () => {
	it('uses the saved list, otherwise the cover, and drops a removed url', () => {
		expect(eventThumbnailUrls({ thumbnail_url: 'https://cdn.example/cover.webp', thumbnail_urls: [] })).toEqual([
			'https://cdn.example/cover.webp',
		]);
		expect(eventThumbnailUrls({
			thumbnail_url: 'https://cdn.example/cover.webp',
			thumbnail_urls: [' https://cdn.example/a.webp ', 'https://cdn.example/b.webp'],
		})).toEqual(['https://cdn.example/a.webp', 'https://cdn.example/b.webp']);
		expect(withoutEventThumbnail(
			['https://cdn.example/a.webp', 'https://cdn.example/b.webp'],
			{ url: 'https://cdn.example/a.webp' },
		)).toEqual(['https://cdn.example/b.webp']);
	});

	it('reads Image-backed thumbnail and images when derived thumbnail_urls are absent', () => {
		expect(eventThumbnailUrls({
			thumbnail: { url: 'https://cdn.example/cover.webp' },
			images: [
				{ url: 'https://cdn.example/cover.webp' },
				{ url: ' https://cdn.example/gallery.webp ' },
			],
		})).toEqual(['https://cdn.example/cover.webp', 'https://cdn.example/gallery.webp']);
		expect(eventThumbnailUrls({
			thumbnail: { url: 'https://cdn.example/cover.webp' },
			images: [{ url: 'https://cdn.example/gallery.webp' }, { url: 'https://cdn.example/cover.webp' }],
		})).toEqual(['https://cdn.example/cover.webp', 'https://cdn.example/gallery.webp']);
		expect(eventThumbnailUrls({
			thumbnail: { url: 'https://cdn.example/only-cover.webp' },
		})).toEqual(['https://cdn.example/only-cover.webp']);
	});

	it('appends uploads up to the gallery cap and gives each file a unique name', () => {
		const existing = Array.from({ length: PRODUCT_GALLERY_MAX - 1 }, (_, index) => `https://cdn.example/${index}.webp`);
		expect(appendEventThumbnails(existing, ['https://cdn.example/new.webp', 'https://cdn.example/extra.webp'])).toEqual([
			...existing,
			'https://cdn.example/new.webp',
		]);
		const file = new File(['image'], 'Hall Photo.PNG', { type: 'image/png' });
		const named = uniqueImageFile(file);
		expect(named.name).toMatch(/^Hall-Photo-\d+-[a-z0-9]+\.png$/);
		expect(named.type).toBe('image/png');
	});
});
