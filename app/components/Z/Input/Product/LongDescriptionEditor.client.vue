<template>
	<div class="product-long-desc-editor" :aria-busy="uploading">
		<QuillEditor
			v-model:content="html"
			content-type="html"
			theme="snow"
			:read-only="readOnly"
			:toolbar="toolbar"
			:options="{
				placeholder,
				formats,
			}"
			@ready="onReady"
		/>
	</div>
</template>

<script lang="ts" setup>
import { QuillEditor } from '@vueup/vue-quill';
import '@vueup/vue-quill/dist/vue-quill.snow.css';
import { uniqueImageFile } from '~/utils/event-thumbnails';

const ESSENTIAL_FORMATS = ['bold', 'italic', 'underline', 'list', 'link'] as const;

type QuillEditorHandle = {
	getModule: (name: string) => { addHandler: (name: string, handler: () => void) => void };
	getSelection: (focus?: boolean) => { index: number } | null;
	getLength: () => number;
	insertEmbed: (index: number, type: string, value: string, source?: string) => void;
	setSelection: (index: number) => void;
	enable: (enabled: boolean) => void;
	root: HTMLElement;
};

const props = withDefaults(
	defineProps<{
		modelValue?: string | null;
		placeholder?: string;
		allowImages?: boolean;
		imageDirectory?: string;
		readOnly?: boolean;
	}>(),
	{
		modelValue: '',
		placeholder: undefined,
		allowImages: false,
		imageDirectory: 'events/descriptions',
		readOnly: false,
	},
);

const emit = defineEmits<{
	'update:modelValue': [value: string];
}>();

const { t } = useI18n();
const toast = useToast();
const uploading = ref(false);
const quillRef = shallowRef<QuillEditorHandle | null>(null);

const formats = computed(() => (props.allowImages ? [...ESSENTIAL_FORMATS, 'image'] : [...ESSENTIAL_FORMATS]));
const toolbar = computed(() => [
	['bold', 'italic', 'underline'],
	[{ list: 'ordered' }, { list: 'bullet' }],
	props.allowImages ? ['link', 'image'] : ['link'],
]);

const html = computed({
	get() {
		return props.modelValue ?? '';
	},
	set(value: string) {
		emit('update:modelValue', value);
	},
});

function onReady(quill: QuillEditorHandle) {
	quillRef.value = quill;
	quill.enable(!props.readOnly);
	if (!props.allowImages) return;
	quill.getModule('toolbar').addHandler('image', () => {
		chooseImage(quill);
	});
	quill.root.addEventListener('paste', (event) => {
		if (props.readOnly || uploading.value) return;
		const file = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith('image/'));
		if (!file) return;
		event.preventDefault();
		void insertImage(quill, file);
	});
}

watch(() => props.readOnly, (locked) => {
	quillRef.value?.enable(!locked);
});

function chooseImage(quill: QuillEditorHandle) {
	if (props.readOnly || uploading.value) return;
	const input = document.createElement('input');
	input.type = 'file';
	input.accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';
	input.addEventListener('change', () => {
		const file = input.files?.[0];
		if (file) void insertImage(quill, file);
	});
	input.click();
}

async function insertImage(quill: QuillEditorHandle, file: File) {
	if (props.readOnly || uploading.value) return;
	uploading.value = true;
	try {
		const { image } = await useNuxtApp().$api.image.upload(uniqueImageFile(file), props.imageDirectory);
		if (!image?.url) throw new Error(t('components.productUpdate.longDescImageFailed'));
		const index = quill.getSelection(true)?.index ?? Math.max(quill.getLength() - 1, 0);
		quill.insertEmbed(index, 'image', image.url, 'user');
		quill.setSelection(index + 1);
	} catch (error) {
		const response = error as { data?: { message?: string } };
		toast.add({
			title: response.data?.message || (error instanceof Error ? error.message : t('components.productUpdate.longDescImageFailed')),
			color: 'error',
		});
	} finally {
		uploading.value = false;
	}
}
</script>

<style scoped>
:deep(.ql-toolbar.ql-snow) {
	background: var(--ui-bg-muted);
	border-color: var(--ui-border-accented);
	border-radius: var(--ui-radius) var(--ui-radius) 0 0;
}

:deep(.ql-container.ql-snow) {
	min-height: 9rem;
	border-color: var(--ui-border-accented);
	border-radius: 0 0 var(--ui-radius) var(--ui-radius);
}

:deep(.ql-toolbar.ql-snow button) {
	color: var(--ui-text-toned);
}

:deep(.ql-toolbar.ql-snow button:is(:hover, :focus-visible, .ql-active)) {
	background: var(--ui-bg-accented);
	color: var(--ui-text-highlighted);
}

:deep(.ql-toolbar.ql-snow button .ql-stroke) {
	stroke: currentColor;
}

:deep(.ql-toolbar.ql-snow button .ql-fill) {
	fill: currentColor;
}

:deep(.ql-snow .ql-tooltip) {
	background: var(--ui-bg-elevated);
	border-color: var(--ui-border-accented);
	box-shadow: 0 2px 8px rgb(0 0 0 / 20%);
	color: var(--ui-text);
}

:deep(.ql-snow .ql-tooltip input[type='text']) {
	background: var(--ui-bg);
	border-color: var(--ui-border-accented);
	color: var(--ui-text);
}

:deep(.ql-editor.ql-blank::before) {
	color: var(--ui-text-muted);
}

:deep(.ql-editor) {
	min-height: 9rem;
}

:deep(.ql-editor img) {
	max-width: 100%;
	height: auto;
}
</style>
