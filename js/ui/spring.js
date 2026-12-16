// Analytic critically damped spring; re-targeting preserves position and velocity.
export function springStep(value, velocity, target, elapsedSeconds, response = 0.35) {
  const omega = 2 * Math.PI / response;
  const displacement = value - target;
  const coefficient = velocity + omega * displacement;
  const decay = Math.exp(-omega * elapsedSeconds);
  return {
    value: target + (displacement + coefficient * elapsedSeconds) * decay,
    velocity: (velocity - omega * coefficient * elapsedSeconds) * decay
  };
}

export function createSpring(render) {
  let value = 0, velocity = 0, target = 0, frame = null, previousTime;
  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }
  function tick(time) {
    const elapsed = Math.min((time - previousTime) / 1000, 0.064);
    previousTime = time;
    ({ value, velocity } = springStep(value, velocity, target, elapsed));
    if (Math.abs(value - target) < 0.1 && Math.abs(velocity) < 0.5) {
      value = target;
      velocity = 0;
      frame = null;
    } else frame = requestAnimationFrame(tick);
    render(value);
  }
  return {
    get value() { return value; },
    set(next) { stop(); value = next; velocity = 0; render(value); },
    pause() { stop(); return value; },
    to(next, releaseVelocity = velocity) {
      target = next;
      velocity = releaseVelocity;
      if (frame !== null) return;
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
}
