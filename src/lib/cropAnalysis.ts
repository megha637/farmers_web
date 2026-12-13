import type { CropQualityAnalysis, Profile } from '../types/database';

export async function fileToCompressedBase64(
  file: File,
  maxDimension = 1024
): Promise<{ imageBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not prepare image canvas.');
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const base64 = dataUrl.split(',')[1] || '';
        URL.revokeObjectURL(objectUrl);
        resolve({ imageBase64: base64, mimeType: 'image/jpeg' });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read the selected image file.'));
    };

    img.src = objectUrl;
  });
}

export async function analyzeCropPhoto(params: {
  file?: File;
  imageUrl?: string;
  cropName?: string;
  profile?: Pick<Profile, 'village' | 'district' | 'state'>;
}): Promise<CropQualityAnalysis> {
  let imageBase64: string | undefined;
  let mimeType: string | undefined;
  let remoteUrl: string | undefined;

  if (params.file) {
    const compressed = await fileToCompressedBase64(params.file);
    imageBase64 = compressed.imageBase64;
    mimeType = compressed.mimeType;
  } else if (params.imageUrl) {
    if (params.imageUrl.startsWith('data:')) {
      const [header, data] = params.imageUrl.split(',');
      const mimeMatch = header?.match(/^data:([^;]+)/);
      mimeType = mimeMatch?.[1] || 'image/jpeg';
      imageBase64 = data;
    } else if (params.imageUrl.startsWith('/')) {
      remoteUrl = `${window.location.origin}${params.imageUrl}`;
    } else {
      remoteUrl = params.imageUrl;
    }
  }

  const response = await fetch('/api/analyze-crop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64,
      mimeType,
      imageUrl: remoteUrl,
      cropName: params.cropName,
      location: params.profile
        ? {
            village: params.profile.village,
            district: params.profile.district,
            state: params.profile.state,
          }
        : undefined,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    analysis?: CropQualityAnalysis;
    error?: string;
  };

  if (!response.ok || !payload.analysis) {
    throw new Error(
      payload.error || `Crop analysis failed (${response.status}).`
    );
  }

  return payload.analysis;
}
