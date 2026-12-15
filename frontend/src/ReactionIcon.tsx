import React from 'react';

export function ReactionIcon({kind}:{kind:'heart'|'paw'}) {
  if (kind === 'heart') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s-7.2-4.35-9.5-8.55C.6 9.1 2.4 5 6.3 5c2.1 0 3.5 1.1 4.4 2.4.3.4.9.4 1.2 0C12.8 6.1 14.2 5 16.3 5c3.9 0 5.7 4.1 3.8 7.45C19.2 16.65 12 21 12 21Z"/></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><ellipse cx="12" cy="15.6" rx="5.2" ry="4.2"/><ellipse cx="5.3" cy="11" rx="2" ry="2.6" transform="rotate(-22 5.3 11)"/><ellipse cx="9.2" cy="6.5" rx="2" ry="2.7" transform="rotate(-8 9.2 6.5)"/><ellipse cx="14.8" cy="6.5" rx="2" ry="2.7" transform="rotate(8 14.8 6.5)"/><ellipse cx="18.7" cy="11" rx="2" ry="2.6" transform="rotate(22 18.7 11)"/></svg>;
}
