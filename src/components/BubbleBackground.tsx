import React from 'react';

interface BubbleBackgroundProps {
  variant?: 'ambient' | 'hero' | 'dense' | 'subtle';
  className?: string;
  count?: number;
}

/**
 * BubbleBackground is deactivated to keep all backgrounds clean, flat, and minimalist
 * without any floating or animated background bubble graphics.
 */
export const BubbleBackground: React.FC<BubbleBackgroundProps> = () => {
  return null;
};
