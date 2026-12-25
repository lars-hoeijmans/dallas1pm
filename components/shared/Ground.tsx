/** What the fire left behind: charred ground, with smoke and ash hanging over it. Drawn by lib/smoke.js. */
export default function Ground() {
  return (
    <>
      <div className="ground fresh" aria-hidden="true" />
      <div className="ground" aria-hidden="true" />
      <div className="air" aria-hidden="true"><canvas data-air /><canvas data-ash /></div>
    </>
  );
}

/** The forged blade under a section heading. */
export const Rule = () => <div className="rule" data-rise aria-hidden="true" />;
