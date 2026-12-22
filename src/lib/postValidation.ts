export const POST_BODY_MAX = 4000;
export const POST_CAPTION_MAX = 500;
export const POST_TITLE_MAX = 100;
export const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const POST_IMAGE_BUCKET = 'post-images';
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type PostDraft = {
  kind: 'text' | 'photo';
  title?: string | null;
  body?: string | null;
  imagePath?: string | null;
};

export type ImageAssetLike = {
  mimeType?: string | null;
  fileSize?: number | null;
  base64?: string | null;
  uri?: string | null;
};

const SAFE_IMAGE_PATH = /^[0-9]+\/[0-9a-fA-F-]{36}\/[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp)$/;

export function validatePostDraft(draft: PostDraft): string | null {
  const title = (draft.title ?? '').trim();
  const body = (draft.body ?? '').trim();
  const imagePath = (draft.imagePath ?? '').trim();

  if (title.length > POST_TITLE_MAX) return `Title must be ${POST_TITLE_MAX} characters or fewer.`;
  if (body.length === 0) return draft.kind === 'photo' ? 'Add a caption for your photo.' : 'Write something before publishing.';

  if (draft.kind === 'photo') {
    if (body.length > POST_CAPTION_MAX) return `Caption must be ${POST_CAPTION_MAX} characters or fewer.`;
    if (!imagePath) return 'Choose a photo to share.';
    if (!SAFE_IMAGE_PATH.test(imagePath)) return 'That photo path is not valid. Pick the photo again.';
  } else {
    if (body.length > POST_BODY_MAX) return `Post must be ${POST_BODY_MAX} characters or fewer.`;
    if (imagePath) return 'Text posts cannot include a photo.';
  }

  return null;
}

export function validateImageAsset(asset: ImageAssetLike): string | null {
  const mimeType = (asset.mimeType ?? '').toLowerCase().trim();
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return 'Choose a JPG, PNG or WebP image.';
  }
  const estimatedSize = asset.fileSize ?? (asset.base64 ? Math.floor((asset.base64.length * 3) / 4) : 0);
  if (estimatedSize <= 0) return 'That image could not be read. Try another photo.';
  if (estimatedSize > POST_IMAGE_MAX_BYTES) return 'Image must be 5 MB or smaller.';
  if (!asset.base64) return 'That image could not be prepared for upload. Try another photo.';
  return null;
}

export function extensionForMime(mimeType: string): string {
  const normalized = mimeType.toLowerCase().trim();
  if (normalized === 'image/png') return 'png';
  if (normalized === 'image/webp') return 'webp';
  return 'jpg';
}

export function buildPostImagePath(destinationId: number, userId: string, fileId: string, mimeType: string): string {
  return `${destinationId}/${userId}/${fileId}.${extensionForMime(mimeType)}`;
}

export function formatPostTime(iso: string, nowMs: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diffMinutes = Math.max(0, Math.floor((nowMs - then) / 60000));
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
