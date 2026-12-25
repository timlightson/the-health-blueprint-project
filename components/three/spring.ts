/**
 * A spring described the way Apple describes them: `response` is how quickly it
 * reaches the target in seconds, `damping` 1 settles without overshoot and
 * anything lower bounces. Retargeting keeps the current velocity, so every
 * motion built on this can be interrupted or reversed at any moment.
 */
export class Spring {
  value: number;
  target: number;
  velocity = 0;

  constructor(
    value = 0,
    readonly response = 0.4,
    readonly damping = 1,
  ) {
    this.value = value;
    this.target = value;
  }

  step(dt: number) {
    const omega = (2 * Math.PI) / this.response;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 120);
      const pull = -omega * omega * (this.value - this.target);
      const drag = -2 * this.damping * omega * this.velocity;
      this.velocity += (pull + drag) * h;
      this.value += this.velocity * h;
      left -= h;
    }
    if (this.settled) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }

  snap(value = this.target) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  get settled() {
    return (
      Math.abs(this.value - this.target) < 0.0005 &&
      Math.abs(this.velocity) < 0.002
    );
  }
}
