/**
 * A prompt's row of action buttons (Pass priority, Auto pay, Attack with all, OK ...). Always stays in the prompt bar on the right side panel,
 * except when a decision is drawn on the board's centered stage overlay (stage.tsx), where it portals under the stage. A portal keeps it in the
 * prompt's React tree, so the prompt bar's handlers (clearing a rejection on a click, the keys) still see its clicks.
 */
import { createContext, useContext, type HTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { StageHostContext } from './stage';

export interface PromptActionGroup {
  cancellable: boolean;
  besideTable: boolean;
  setBesideTable: (v: boolean) => void;
}

export const PromptActionGroupContext = createContext<PromptActionGroup>({
  cancellable: false,
  besideTable: false,
  setBesideTable: () => {},
});

export function PromptActions({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const stage = useContext(StageHostContext)?.actions ?? null;
  const classes = ['prompt-actions', className, stage ? 'prompt-on-stage' : undefined].filter(Boolean).join(' ');
  const row = (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
  return stage ? createPortal(row, stage) : row;
}
