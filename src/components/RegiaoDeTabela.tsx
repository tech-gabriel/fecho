import type { ReactNode } from 'react';
import { cn } from 'cn';

export function RegiaoDeTabela({
  rotulo,
  className,
  children,
}: {
  rotulo: string;
  className?: string;
  children: ReactNode;
}) {
  const classe = cn('min-w-0 overflow-x-auto focus-visible:-outline-offset-2', className);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- A região precisa de foco para rolar com as setas.
    <div tabIndex={0} role="region" aria-label={rotulo} className={classe}>
      {children}
    </div>
  );
}
