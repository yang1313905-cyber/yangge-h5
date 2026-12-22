import { useEffect, useRef, type MouseEvent } from 'react';
import { SHEEP_PERSONAS } from '../../../../shared/quizConfig.ts';
import type { SheepTypeId } from '../../../../shared/types.ts';

interface SharePageProps {
  sheepType: SheepTypeId;
  wishLabel?: string;
}

export function SharePage({ sheepType, wishLabel }: SharePageProps) {
  const persona = SHEEP_PERSONAS[sheepType];
  const src = `./images/yangge/share/${sheepType}.png`;
  const filename = `${persona.name}-${persona.badgeTitle}.png`;
  const file = useRef<File | null>(null);

  // 分享页先展示原图。提前准备好文件，避免轻点时等待网络而失去系统分享权限。
  useEffect(() => {
    if (!navigator.canShare || !navigator.share) return;
    const controller = new AbortController();
    fetch(src, { signal: controller.signal })
      .then(response => response.ok ? response.blob() : null)
      .then(blob => {
        if (blob?.type === 'image/png' && !controller.signal.aborted) {
          file.current = new File([blob], filename, { type: blob.type });
        }
      })
      .catch(() => { /* 原图链接仍可下载或长按保存。 */ });
    return () => {
      controller.abort();
      file.current = null;
    };
  }, [src, filename]);

  const sharePoster = async (event: MouseEvent<HTMLAnchorElement>) => {
    const payload = file.current && { files: [file.current] };
    if (!payload || !navigator.canShare?.(payload)) return;
    event.preventDefault();
    try {
      const withWish = { ...payload, text: wishLabel };
      await navigator.share(wishLabel && navigator.canShare(withWish) ? withWish : payload);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      const link = document.createElement('a');
      link.href = src;
      link.download = filename;
      link.click();
    }
  };

  return (
    <a className="artboard" href={src} download={filename} onClick={sharePoster}
      aria-label={`分享或保存${persona.name}海报`}>
      <img id="share-poster" src={src} width={286} height={508}
        alt={[persona.name, persona.badgeTitle, ...persona.shortTags, persona.vehicle.modelCode, wishLabel]
          .filter(Boolean).join(' ')} />
    </a>
  );
}
