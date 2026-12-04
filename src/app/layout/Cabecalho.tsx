import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CentralDeAlertas } from '@/features/alertas/CentralDeAlertas';
import { usePaginaAtual } from '../paginas';
import { useApp } from '../store';
import { Kbd } from './apoio';

export function Cabecalho() {
  const pagina = usePaginaAtual();
  const abrirNovaCompra = useApp((s) => s.abrirNovaCompra);
  const abrirOverlay = useApp((s) => s.abrirOverlay);
  const legendaDinamica = useApp((s) => s.legendaDaPagina);
  const legenda = legendaDinamica ?? pagina?.legenda;

  return (
    <header className="flex flex-none flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-surface px-4 py-3 xl:px-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.025em]">
          {pagina?.titulo}
        </h1>
        {legenda && <p className="text-sm text-ink-muted">{legenda}</p>}
      </div>

      <div className="flex flex-none items-center gap-2">
        <Button
          variant="outline"
          aria-label="Buscar…"
          aria-keyshortcuts="Control+K"
          className="justify-start font-normal text-ink-muted xl:w-44 xl:gap-2 xl:pr-2"
          onClick={() => {
            abrirOverlay('paleta');
          }}
        >
          <Search strokeWidth={1.75} />
          <span className="flex-1 text-left">Buscar…</span>
          <Kbd className="hidden bg-soft xl:inline-flex">Ctrl K</Kbd>
        </Button>
        <CentralDeAlertas />
        <Button
          aria-keyshortcuts="Control+N"
          className="pr-2 font-semibold"
          onClick={() => {
            abrirNovaCompra();
          }}
        >
          <Plus strokeWidth={1.75} />
          Nova compra
          <Kbd className="hidden bg-on-brand/12 text-on-brand xl:inline-flex">Ctrl N</Kbd>
        </Button>
      </div>
    </header>
  );
}
