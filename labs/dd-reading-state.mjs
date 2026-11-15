// Pure state: no cookies, network, DOM, user identifiers or wall-clock timestamps.
export class ReadingMeter {
  constructor(emit) {
    this.emit = emit;
    this.activeMs = 0;
    this.reportedMs = 0;
    this.depth = 0;
    this.lastTick = null;
    this.lastInput = -Infinity;
    this.active = false;
    this.started = false;
    this.sent = new Set();
  }

  start(now) {
    if (this.started) return;
    this.started = true;
    this.lastTick = now;
    this.once('dd_article_view');
  }

  input(now) {
    this.tick(now);
    this.lastInput = now;
  }

  setActive(now, active) {
    this.tick(now);
    this.active = active;
  }

  tick(now) {
    if (!this.started) return;
    const previous = this.lastTick;
    this.lastTick = now;
    // Cap timer gaps: a sleeping/throttled browser must not accumulate reading time.
    if (this.active && previous !== null && now >= previous && now - previous <= 5000) {
      this.activeMs += Math.max(0, Math.min(now, this.lastInput + 30000) - previous);
    }
    for (const seconds of [15, 30, 60, 120]) {
      if (this.activeMs >= seconds * 1000) this.once(`dd_read_${seconds}s`);
    }
    this.checkEngaged();
  }

  scroll(percent) {
    if (!this.started || !this.active || !Number.isFinite(percent) || this.lastInput === -Infinity) return;
    this.depth = Math.max(this.depth, Math.min(100, Math.max(0, Math.floor(percent))));
    for (const level of [25, 50, 75, 90]) {
      if (this.depth >= level) this.once(`dd_scroll_${level}`);
    }
    this.checkEngaged();
  }

  checkEngaged() {
    if (this.activeMs >= 30000 && this.depth >= 75) this.once('dd_engaged_read');
  }

  params() {
    return { active_seconds: Math.floor(this.activeMs / 1000), scroll_percent: this.depth };
  }

  once(name) {
    if (this.sent.has(name)) return;
    this.sent.add(name);
    this.emit(name, this.params());
  }

  flush(now) {
    this.tick(now);
    const delta = Math.floor(this.activeMs - this.reportedMs);
    if (delta <= 0) return;
    this.reportedMs += delta;
    this.emit('dd_read_summary', { ...this.params(), active_read_msec: delta });
  }

  click(now) {
    this.flush(now);
    // Count one app intent per article load, including modified/middle clicks.
    this.once('dd_app_click');
  }
}
