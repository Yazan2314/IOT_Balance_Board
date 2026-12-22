// When does the voice speak, and what does it say? (used by voice.html, tested in tests/cues.test.js)
// The voice is quiet while the patient stays in the target zone.
(function (root) {
  const OUT_S = 0.7;      // must be outside for this long: a short wobble gives no cue
  const AGAIN_S = 3;      // at least this long between two cues

  // x, y = distance from the middle in mm (right and front are +). Says where to go BACK to.
  function direction(x, y) {
    if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'Lean left' : 'Lean right';
    return y > 0 ? 'Lean back' : 'Lean forward';
  }

  function Coach(zoneMm) {
    this.zone = zoneMm; this.out = 0; this.quiet = AGAIN_S;
    this.cues = 0; this.inSec = 0; this.allSec = 0; this.run = 0; this.best = 0;
  }
  // Call it for every measurement, dt = seconds since the last one. Returns the words to say, or ''.
  Coach.prototype.step = function (x, y, dt) {
    this.allSec += dt; this.quiet += dt;
    if (Math.hypot(x, y) <= this.zone) {
      this.inSec += dt; this.run += dt; this.best = Math.max(this.best, this.run); this.out = 0;
      return '';
    }
    this.run = 0; this.out += dt;
    if (this.out < OUT_S || this.quiet < AGAIN_S) return '';
    this.quiet = 0; this.cues++;
    return direction(x, y);
  };
  // After a pause: a new start, but the numbers stay
  Coach.prototype.pause = function () { this.out = 0; this.run = 0; };
  Coach.prototype.result = function () {
    return { in_zone: this.allSec ? Math.round(this.inSec / this.allSec * 100) : 0,
             cues: this.cues, longest_s: Math.round(this.best) };
  };

  const api = { Coach, direction };
  if (typeof module !== 'undefined') module.exports = api; else root.Cues = api;
})(this);
