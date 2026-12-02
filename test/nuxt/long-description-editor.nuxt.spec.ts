import { describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import LongDescriptionEditor from '~/components/Z/Input/Product/LongDescriptionEditor.client.vue';

describe('LongDescriptionEditor', () => {
	it('keeps the text toolbar unless images are enabled', async () => {
		const plain = await mountSuspended(LongDescriptionEditor, {
			props: { modelValue: '<p>Hello</p>' },
		});
		expect(plain.getComponent({ name: 'QuillEditor' }).props('toolbar')).toEqual([
			['bold', 'italic', 'underline'],
			[{ list: 'ordered' }, { list: 'bullet' }],
			['link'],
		]);
		expect(plain.getComponent({ name: 'QuillEditor' }).props('options').formats).not.toContain('image');

		const withImages = await mountSuspended(LongDescriptionEditor, {
			props: { modelValue: '<p>Hello</p>', allowImages: true },
		});
		const quill = withImages.getComponent({ name: 'QuillEditor' });
		expect(quill.props('toolbar')).toEqual([
			['bold', 'italic', 'underline'],
			[{ list: 'ordered' }, { list: 'bullet' }],
			['link', 'image'],
		]);
		expect(quill.props('options').formats).toContain('image');
	});
});
