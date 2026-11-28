import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Check, X } from 'lucide-react';

type Point = { x: number; y: number };
type Props = { image: string; onCancel: () => void; onComplete: (image: string) => void };

export default function ScreenSnipOverlay({ image, onCancel, onComplete }: Props) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);
  const [selecting, setSelecting] = useState(false);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  const pointFromEvent = (event: PointerEvent): Point => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(bounds.width, event.clientX - bounds.left)), y: Math.max(0, Math.min(bounds.height, event.clientY - bounds.top)) };
  };
  const rect = start && end ? {
    left: Math.min(start.x, end.x), top: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y),
  } : null;

  const finish = () => {
    const img = imageRef.current;
    if (!img || !rect || rect.width < 8 || rect.height < 8) return;
    const bounds = img.getBoundingClientRect();
    const scaleX = img.naturalWidth / bounds.width;
    const scaleY = img.naturalHeight / bounds.height;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(rect.width * scaleX);
    canvas.height = Math.round(rect.height * scaleY);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(img, rect.left * scaleX, rect.top * scaleY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    onComplete(canvas.toDataURL('image/png'));
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/25 cursor-crosshair select-none touch-none" onPointerDown={(event) => {
      if ((event.target as HTMLElement).closest('[data-snip-controls]')) return;
      const point = pointFromEvent(event); setStart(point); setEnd(point); setSelecting(true);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }} onPointerMove={(event) => { if (selecting) setEnd(pointFromEvent(event)); }} onPointerUp={() => setSelecting(false)}>
      <img ref={imageRef} src={image} alt="Captured screen" draggable={false} className="absolute inset-0 w-full h-full object-fill pointer-events-none" />
      <div className="absolute inset-0 bg-black/25 pointer-events-none" />
      {rect && <div className="absolute border-2 border-emerald-400 bg-emerald-300/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.3)] pointer-events-none" style={rect} />}
      <div data-snip-controls className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-xl bg-[#17191f]/95 px-4 py-2 text-white shadow-xl cursor-default">
        <span className="text-sm">Drag to select text - Esc to cancel</span>
        <button onClick={finish} disabled={!rect || rect.width < 8 || rect.height < 8} className="flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-sm disabled:opacity-40"><Check size={15} /> Extract</button>
        <button onClick={onCancel} aria-label="Cancel screen capture" className="rounded-md p-1 hover:bg-white/15"><X size={16} /></button>
      </div>
    </div>
  );
}
