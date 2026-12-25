import type { ButtonHTMLAttributes, CSSProperties } from 'react';

/** The canvas the metal renderer paints into. 0 = steel, 1 = red, 2 = dark. */
export const Plate = ({ kind }: { kind: 0 | 1 | 2 }) => <canvas className="mt" data-mt={kind} aria-hidden="true" />;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: 'red' | 'dark';
  shape?: string;
  edge?: string;
  fill?: string;
  labelStyle?: CSSProperties;
};

/** A button cut from metal: chrome or flat edge, a face, and the live plate on top. */
export function MetalButton({ variant, shape = 'hex', edge, fill = '#121315', labelStyle, className = '', children, ...rest }: Props) {
  return (
    <button type="button" className={`btn ${shape} press ${className}`} {...rest}>
      <span className={edge ? 'edge' : 'edge chrome'} style={edge ? { background: edge } : undefined} />
      <span className={variant === 'red' ? 'fill redfill' : 'fill'} style={variant === 'red' ? undefined : { background: fill }} />
      <Plate kind={variant === 'red' ? 1 : 2} />
      <span style={labelStyle}>{children}</span>
    </button>
  );
}
