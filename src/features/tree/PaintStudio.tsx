import { type CSSProperties, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { patterns } from '../../../shared/catalog';
import type { Bubble } from '../../../shared/tree';
import { BUBBLE_RADIUS } from '../../art/bubbleArt';
import type { Point } from '../../art/manifest';
import { useModal } from '../../components/useModal';
import { useRovingRadio } from '../../components/useRovingRadio';
import { speak } from '../../lib/speech';
import snow from '../home/snowcap.module.css';
import { AskDialog } from '../games/AskDialog';
import { BallCap, BallShine, BubbleGloss, PlainBall } from './Bubble';
import { createSurface, drawLayers } from './paintPicture';
import { Painting, type Part } from './painting';
import styles from './PaintStudio.module.css';

const TITLE = 'Paint your bubble!';
/** Sharp enough for the biggest bubble on an iPad. */
const CANVAS_SIZE = 640;
const R = BUBBLE_RADIUS.large;
const VIEW = '-46 -60 92 106';

/** Kept for the next bubble: she often goes on with the same paint. */
let lastPaint = 0;

export interface PaintStudioProps {
  item: Pick<Bubble, 'pattern' | 'paint'>;
  onDone: (paint: string | null) => void;
  onClose: () => void;
}

/** One big bubble and 12 paints: the colour follows her finger. */
export function PaintStudio({ item, onDone, onClose }: PaintStudioProps) {
  const { pattern } = item;
  const [painting] = useState(() => new Painting(pattern, item.paint));
  // The painting changes in place: this draws the buttons again. The canvas follows by itself.
  const [, setChanges] = useState(0);
  const changed = () => setChanges((n) => n + 1);
  const [color, setColor] = useState(lastPaint);
  const [touched, setTouched] = useState(item.paint !== null);
  const [asking, setAsking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const brushRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);

  useLayoutEffect(() => {
    const g = canvasRef.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    drawLayers(g, pattern, painting.layers);
    const surface = createSurface(g, pattern);
    painting.surface = surface;
    return () => {
      painting.surface = null;
      surface?.close();
    };
  }, [painting, pattern]);
  useEffect(() => speak(TITLE), []);

  const close = () => (painting.canUndo || painting.isPainting ? setAsking(true) : onClose());
  const panelRef = useRef<HTMLElement>(null);
  useModal(true, panelRef, close);

  const choosePaint = (index: number) => {
    lastPaint = index;
    setColor(index);
    speak(ornamentPalette[index]!.name);
  };
  const roving = useRovingRadio(ornamentPalette.length, color, choosePaint);

  /** A place on the screen in units of the bubble's radius. */
  const placeOf = (event: { clientX: number; clientY: number }): Point => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((event.clientX - r.left) / r.width) * 2 - 1, y: ((event.clientY - r.top) / r.height) * 2 - 1 };
  };
  const showBrush = (event: PointerEvent | null) => {
    const brush = brushRef.current!;
    brush.style.opacity = event ? '1' : '0';
    if (!event) return;
    const r = brush.parentElement!.getBoundingClientRect();
    brush.style.left = `${event.clientX - r.left}px`;
    brush.style.top = `${event.clientY - r.top}px`;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || pointer.current !== null) return;
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setTouched(true);
    showBrush(event);
    painting.begin(placeOf(event), color);
    changed();
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current === null && event.pointerType === 'mouse') showBrush(event);
    if (event.pointerId !== pointer.current) return;
    showBrush(event);
    const all = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const e of all.length > 0 ? all : [event]) painting.moveTo(placeOf(e));
    changed();
  };
  const endStroke = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointer.current) return;
    pointer.current = null;
    painting.end();
    if (event.pointerType !== 'mouse') showBrush(null);
    changed();
  };

  const fillNames = [
    'Fill the ball',
    ...(patterns[pattern] === 2 ? [`Fill the ${pattern}`] : [`Fill the ${pattern}, one half`, `Fill the ${pattern}, other half`]),
  ].slice(0, patterns[pattern]);

  return createPortal(
    <div className={styles.scrim}>
      <section ref={panelRef} className={`${styles.easel} ${snow.snowcap}`} role="dialog" aria-modal="true" aria-label={TITLE} tabIndex={-1}>
        <h2 className={styles.title}>{TITLE}</h2>
        <button type="button" className={styles.close} aria-label="Close" onClick={close}>
          <span aria-hidden="true">✕</span>
        </button>

        <div
          className={styles.bubble}
          data-drag-area
          data-testid="paint-area"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onLostPointerCapture={endStroke}
          onPointerLeave={(event) => pointer.current === null && event.pointerType === 'mouse' && showBrush(null)}
        >
          <svg viewBox={VIEW} aria-hidden="true">
            <path className={styles.hook} d="M-5 -53 Q0 -62 5 -53" />
            <BallCap r={R} />
            <PlainBall pattern={pattern} r={R} />
          </svg>
          <canvas ref={canvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} aria-hidden="true" />
          <svg viewBox={VIEW} aria-hidden="true">
            <BubbleGloss id="studio-gloss" />
            <BallShine r={R} gloss="studio-gloss" outline={2} />
          </svg>
          <div ref={brushRef} className={styles.brush} style={{ background: ornamentPalette[color]!.hex }} />
          {!touched && (
            <span className={styles.finger} aria-hidden="true">
              👆
            </span>
          )}
          {/* For keyboards and screen readers: shown only while one of them has the focus. */}
          <div className={styles.fills}>
            {fillNames.map((name, part) => (
              <button
                key={name}
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => {
                  painting.fill(part as Part, color);
                  setTouched(true);
                  changed();
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.paints} role="radiogroup" aria-label="Paints">
          {ornamentPalette.map(({ id, name, hex }, index) => (
            <button
              key={id}
              ref={roving.register(index)}
              type="button"
              role="radio"
              aria-checked={index === color}
              aria-label={name}
              tabIndex={roving.tabIndex(index)}
              className={styles.paint}
              style={{ '--paint': hex } as CSSProperties}
              onClick={() => choosePaint(index)}
              onKeyDown={(event) => roving.onKeyDown(event, index)}
            />
          ))}
        </div>

        <div className={styles.tools}>
          <button
            type="button"
            disabled={!painting.canUndo}
            onClick={() => {
              painting.undo();
              changed();
            }}
          >
            <span aria-hidden="true">↩</span> Undo
          </button>
          <button
            type="button"
            disabled={painting.isWhite}
            onClick={() => {
              painting.wash();
              changed();
            }}
          >
            <span aria-hidden="true">🧽</span> Wash
          </button>
          <button type="button" className={styles.done} onClick={() => onDone(painting.toPaint())}>
            <span aria-hidden="true">✔</span> Done
          </button>
        </div>
      </section>
      {asking && (
        <AskDialog
          question={item.paint === null ? 'Throw this bubble away?' : 'Throw your new painting away?'}
          yes={{ label: 'Keep painting', icon: '🎨', onClick: () => setAsking(false) }}
          no={{ label: 'Throw away', icon: '🗑️', onClick: onClose }}
          onClose={() => setAsking(false)}
        />
      )}
    </div>,
    document.body,
  );
}
