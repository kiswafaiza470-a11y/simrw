/**
 * Utility to spawn small floating pop bubbles when user clicks interactive buttons.
 */
export const spawnBubbleRipple = (event: React.MouseEvent<HTMLElement>) => {
  // Respect user preference for reduced motion
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const target = event.currentTarget;
  if (!target) return;

  const rect = target.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  // Create primary ripple orb
  const ripple = document.createElement('span');
  ripple.className = 'bubble-click-burst';
  ripple.style.position = 'absolute';
  ripple.style.borderRadius = '9999px';
  ripple.style.pointerEvents = 'none';
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  ripple.style.width = '12px';
  ripple.style.height = '12px';
  ripple.style.transform = 'translate(-50%, -50%) scale(0.2)';
  ripple.style.background = 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(102,163,191,0.5) 45%, rgba(51,104,160,0.2) 75%, transparent 100%)';
  ripple.style.border = '1.5px solid rgba(255,255,255,0.7)';
  ripple.style.boxShadow = '0 0 12px rgba(102,163,191,0.5), inset 0 0 6px rgba(255,255,255,0.8)';
  ripple.style.transition = 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.5s ease-out';
  ripple.style.zIndex = '9999';

  // Ensure target has relative positioning
  const originalPosition = window.getComputedStyle(target).position;
  if (originalPosition === 'static') {
    target.style.position = 'relative';
  }

  target.appendChild(ripple);

  // Trigger expansion
  requestAnimationFrame(() => {
    ripple.style.transform = 'translate(-50%, -50%) scale(5.5)';
    ripple.style.opacity = '0';
  });

  setTimeout(() => {
    if (ripple.parentNode) {
      ripple.parentNode.removeChild(ripple);
    }
  }, 550);
};
