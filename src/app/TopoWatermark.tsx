/**
 * Cascade topographic watermark. Decorative SVG that sits behind page content,
 * meant to read as printed paper texture, not as an illustration.
 */
export function TopoWatermark() {
  // Seven nested closed contours, hand-tuned to evoke a saddle between two peaks.
  const contours: { d: string; opacity: number }[] = [
    { d: 'M -40 540 C 120 470, 260 480, 360 420 C 460 360, 540 360, 660 410 C 780 460, 920 470, 1080 530 L 1080 720 L -40 720 Z', opacity: 0.55 },
    { d: 'M -40 500 C 120 430, 260 440, 360 380 C 460 320, 540 320, 660 370 C 780 420, 920 430, 1080 490 L 1080 720 L -40 720 Z', opacity: 0.46 },
    { d: 'M -40 460 C 120 390, 260 400, 360 340 C 460 280, 540 280, 660 330 C 780 380, 920 390, 1080 450 L 1080 720 L -40 720 Z', opacity: 0.39 },
    { d: 'M -40 420 C 120 350, 260 360, 360 300 C 460 240, 540 240, 660 290 C 780 340, 920 350, 1080 410 L 1080 720 L -40 720 Z', opacity: 0.33 },
    { d: 'M -40 380 C 120 310, 260 320, 360 260 C 460 200, 540 200, 660 250 C 780 300, 920 310, 1080 370 L 1080 720 L -40 720 Z', opacity: 0.28 },
    { d: 'M -40 340 C 140 280, 280 290, 380 240 C 480 190, 540 200, 660 220 C 780 240, 920 270, 1080 320 L 1080 720 L -40 720 Z', opacity: 0.24 },
    { d: 'M -40 300 C 140 250, 280 260, 380 215 C 480 170, 540 180, 660 195 C 780 210, 920 240, 1080 280 L 1080 720 L -40 720 Z', opacity: 0.20 },
  ];

  const labels: { x: number; y: number; text: string }[] = [
    { x: 110, y: 504, text: '3,200' },
    { x: 470, y: 374, text: '3,800' },
    { x: 820, y: 444, text: '3,400' },
    { x: 270, y: 304, text: '4,200' },
    { x: 660, y: 244, text: '4,400' },
  ];

  return (
    <svg
      className="cs-topo"
      viewBox="0 0 1040 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      {contours.map((c, i) => (
        <path
          key={i}
          d={c.d}
          fill="none"
          stroke="#3F5D4A"
          strokeWidth="1"
          opacity={c.opacity}
        />
      ))}
      {labels.map((l, i) => (
        <text
          key={`l-${i}`}
          x={l.x}
          y={l.y}
          fill="#3F5D4A"
          opacity="0.45"
          style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}
        >
          {l.text}
        </text>
      ))}
    </svg>
  );
}
