const defaultDuration = 900;
const navbarOffset = 90;

export function smoothScrollToTop(duration = 760): void {
  smoothScrollToPosition(0, duration);
}

export function smoothScrollToElement(elementId: string, duration = defaultDuration): void {
  const element = document.getElementById(elementId);

  if (!element) return;

  const targetPosition = element.getBoundingClientRect().top + window.scrollY - navbarOffset;
  smoothScrollToPosition(targetPosition, duration);
}

export function smoothScrollToPosition(targetPosition: number, duration = defaultDuration): void {
  const startPosition = window.scrollY;
  const distance = Math.max(0, targetPosition) - startPosition;

  if (Math.abs(distance) < 2) return;

  let startTime: number | null = null;

  const animation = (currentTime: number) => {
    startTime ??= currentTime;

    const timeElapsed = currentTime - startTime;
    const progress = Math.min(timeElapsed / duration, 1);
    const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    window.scrollTo(0, startPosition + distance * ease);

    if (progress < 1) {
      requestAnimationFrame(animation);
    }
  };

  requestAnimationFrame(animation);
}
