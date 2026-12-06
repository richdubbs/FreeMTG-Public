/** A stand-in for a screen that is not built yet. */
import type { ReactNode } from 'react';
import { ScreenHeader } from './ScreenHeader';

export function Placeholder({ title, owner, children }: { title: string; owner: string; children?: ReactNode }) {
  return (
    <div className="screen">
      <ScreenHeader title={title} />
      <div className="placeholder" role="status">
        <p>
          This screen is not built yet ({owner}).
        </p>
        {children}
      </div>
    </div>
  );
}
