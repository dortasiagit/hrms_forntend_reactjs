import React, { useEffect, useRef, useState } from 'react';
import { Button, Modal } from './UIKit.jsx';

const SIZE = 512;
const CENTER = { x: 0, y: 0 };
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

function drawPhoto(canvas, image, zoom, position) {
  const context = canvas.getContext('2d');
  const scale = SIZE * zoom / Math.min(image.naturalWidth, image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const halfWidth = (width - SIZE) / 2;
  const halfHeight = (height - SIZE) / 2;
  context.clearRect(0, 0, SIZE, SIZE);
  context.drawImage(image, -halfWidth + position.x * halfWidth, -halfHeight + position.y * halfHeight, width, height);
  return { x: halfWidth, y: halfHeight };
}

export default function ProfilePhotoCrop({ file, onCancel, onApply }) {
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const [image, setImage] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState(CENTER);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    canvasRef.current?.focus();
    const url = URL.createObjectURL(file);
    const source = new Image();
    source.onload = () => setImage(source);
    source.onerror = () => setError('This image could not be opened. Choose a different photo.');
    source.src = url;
    return () => {
      source.onload = null;
      source.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (image) drawPhoto(canvasRef.current, image, zoom, position);
  }, [image, zoom, position]);

  function startDrag(event) {
    if (!image || event.button !== 0) return;
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    const limits = drawPhoto(canvas, image, zoom, position);
    drag.current = { x: event.clientX, y: event.clientY, position, limits, scale: SIZE / canvas.getBoundingClientRect().width };
  }

  function movePhoto(event) {
    const start = drag.current;
    if (!start) return;
    setPosition({
      x: start.limits.x ? clamp(start.position.x + (event.clientX - start.x) * start.scale / start.limits.x, 1) : 0,
      y: start.limits.y ? clamp(start.position.y + (event.clientY - start.y) * start.scale / start.limits.y, 1) : 0,
    });
  }

  function nudgePhoto(event) {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction || !image) return;
    event.preventDefault();
    setPosition((current) => ({
      x: clamp(current.x + direction[0] * 0.08, 1),
      y: clamp(current.y + direction[1] * 0.08, 1),
    }));
  }

  function applyPhoto() {
    if (!image || applying) return;
    setApplying(true);
    drawPhoto(canvasRef.current, image, zoom, position);
    canvasRef.current.toBlob((blob) => {
      setApplying(false);
      if (!blob) {
        setError('The crop could not be saved. Please try again.');
        return;
      }
      onApply(new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.png`, { type: 'image/png' }));
    }, 'image/png');
  }

  return (
    <Modal open onClose={applying ? undefined : onCancel} title="Adjust profile photo"
      subtitle="Drag the photo or use the arrow keys to reposition it." width={430}>
      <div className="xp-photo-crop">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} tabIndex={0}
          aria-label="Profile photo crop preview"
          onPointerDown={startDrag} onPointerMove={movePhoto} onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={nudgePhoto} />
        <label className="xp-photo-crop-zoom">
          <input type="range" min={1} max={3} step={0.05} value={zoom}
            disabled={!image || applying} onChange={(event) => setZoom(Number(event.target.value))} />
          <span>Zoom</span>
        </label>
        {error && <p className="xp-field-error" role="alert">{error}</p>}
        <div className="xp-photo-crop-actions">
          <Button variant="ghost" className="xp-btn--pill" disabled={!image || applying} onClick={() => { setZoom(1); setPosition(CENTER); }}>Reset</Button>
          <div className="xp-photo-crop-right">
            <Button variant="secondary" className="xp-btn--pill" disabled={applying} onClick={onCancel}>Cancel</Button>
            <Button className="xp-btn--pill" disabled={!image} loading={applying} onClick={applyPhoto}>Use photo</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
