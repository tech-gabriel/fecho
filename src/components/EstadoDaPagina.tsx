import type { ReactNode } from 'react';
import { CircleAlert, LoaderCircle, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';

export function EstadoDaPagina({
  mensagem,
  icone: Icone,
  acao,
  papel,
  className,
}: {
  mensagem: string;
  icone: LucideIcon;
  acao?: ReactNode;
  papel?: 'status' | 'alert';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid min-h-48 flex-1 place-items-center rounded-lg border bg-surface p-6 text-center',
        className,
      )}
    >
      <div className="flex max-w-sm flex-col items-center gap-3">
        <span className="grid size-10 place-items-center rounded-md bg-soft text-ink-muted-on-tint">
          <Icone
            size={20}
            strokeWidth={1.75}
            aria-hidden
            className={papel === 'status' ? 'motion-safe:animate-spin' : undefined}
          />
        </span>
        <p role={papel} className="text-sm font-medium text-ink">
          {mensagem}
        </p>
        {acao}
      </div>
    </div>
  );
}

export function CarregandoPagina({ mensagem }: { mensagem: string }) {
  return <EstadoDaPagina mensagem={mensagem} icone={LoaderCircle} papel="status" />;
}

export function FalhaDaPagina({
  mensagem,
  tentarNovamente,
}: {
  mensagem: string;
  tentarNovamente: () => void;
}) {
  return (
    <EstadoDaPagina
      mensagem={mensagem}
      icone={CircleAlert}
      papel="alert"
      acao={
        <Button variant="outline" onClick={tentarNovamente}>
          Tentar novamente
        </Button>
      }
    />
  );
}
