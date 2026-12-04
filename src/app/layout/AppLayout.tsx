import { useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { GeradorDeCobrancas } from '@/features/assinaturas/GeradorDeCobrancas';
import { FolhaDeAtalhos } from '@/features/comandos/FolhaDeAtalhos';
import { PaletaDeComandos } from '@/features/comandos/PaletaDeComandos';
import { EditarCompra } from '@/features/nova-compra/EditarCompra';
import { NovaCompra } from '@/features/nova-compra/NovaCompra';
import { DURACAO, MOVIMENTO, gsap, useGSAP } from '@/lib/gsap';
import { useAtalhosGlobais } from '../useAtalhosGlobais';
import { useAtualizacaoAoAbrir } from '@/features/atualizacao/useAtualizacao';
import { useBackupAutomatico } from '../useBackupAutomatico';
import { Cabecalho } from './Cabecalho';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  useAtalhosGlobais();
  useBackupAutomatico();
  useAtualizacaoAoAbrir();
  const { pathname } = useLocation();
  const pagina = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOVIMENTO, (contexto) => {
        const { reduzido } = contexto.conditions as { reduzido: boolean };
        gsap.from(
          pagina.current,
          reduzido
            ? { opacity: 0, duration: DURACAO.micro }
            : { opacity: 0, y: 8, duration: DURACAO.pagina, ease: 'power2.out' },
        );
      });
    },
    { dependencies: [pathname] },
  );

  return (
    <>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Cabecalho />
          <div ref={pagina} className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-4 xl:px-6 xl:pb-6">
            <Outlet />
          </div>
        </main>
      </div>
      <NovaCompra />
      <EditarCompra />
      <GeradorDeCobrancas />
      <PaletaDeComandos />
      <FolhaDeAtalhos />
    </>
  );
}
