import { cn } from 'cn';

interface Medida {
  rotulo: string;
  valor: string;
  legenda?: string;
  destaque?: boolean;
}

export function ResumoFinanceiro({ medidas }: { medidas: readonly Medida[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] overflow-hidden rounded-md border bg-soft/35">
      {medidas.map(({ rotulo, valor, legenda, destaque }) => (
        <div
          key={rotulo}
          className={cn(
            'min-w-0 border-l px-4 py-3 first:border-l-0',
            destaque && 'bg-brand-subtle',
          )}
        >
          <dt
            className={cn(
              'text-xs font-medium text-ink-muted',
              destaque && 'text-ink-muted-on-tint',
            )}
          >
            {rotulo}
          </dt>
          <dd className="mt-1 text-xl leading-6 font-semibold tracking-[-0.02em] tabular-nums">
            {valor}
          </dd>
          {legenda && <dd className="mt-1 text-xs leading-4 text-ink-muted">{legenda}</dd>}
        </div>
      ))}
    </dl>
  );
}
