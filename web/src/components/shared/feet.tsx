const SOLE = "M-1 26C-7 26-7 18-6.5 10C-6 2-9.5-6-9.5-14C-9.5-22-5-26 1-26C8-26 9.5-19 9-12C8.5-4 6.5 2 6 10C5.8 18 5 26-1 26Z"; // the left foot

/** Where the feet stand, for every exercise: 17 cm apart, heels 7 cm from the back edge of the board (74 x 37 cm).
 *  0, 0 is the middle of the board, and 1 = 5 mm. */
export const Feet = ({ className }: { className: string }) => (
  <g className={className}><path d={SOLE} transform="translate(-17 -3)" /><path d={SOLE} transform="translate(17 -3) scale(-1 1)" /></g>
);
