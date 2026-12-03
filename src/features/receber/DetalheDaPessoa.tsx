import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, HandCoins, TriangleAlert } from 'lucide-react';
import { cn } from 'cn';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { ResumoFinanceiro } from '@/components/ResumoFinanceiro';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import type { Cartao, Movimento, Preferencias } from '@/data';
import { diasEntre, type DataLocal } from '@/domain/competencia';
import { chaveDoAbatimento, type Abatimento } from '@/domain/receber';
import { dataCurta } from '@/features/faturas/ListaDeCartoes';
import { emCampoDeTexto } from '@/lib/atalhos';
import { formatarMoeda } from '@/lib/formato';
import { useAcoesDeCobranca } from './acoes';
import { agruparCobrancas, dataCompleta, gruposPorItem } from './grupos';
import { ondeEQuando } from './ListaDePessoas';
import { RegistrarDeposito } from './RegistrarDeposito';
import {
  Avatar,
  cartaoDaCobranca,
  contaDaCobranca,
  faltaNaFatura,
  SeloDoTerceiro,
  type SituacaoDaPessoa,
} from './situacoes';

const dataLonga = (data: DataLocal) => `${dataCurta(data)}/${data.slice(0, 4)}`;

export function DetalheDaPessoa({
  situacao,
  cartoes,
  preferencias,
  aoRegistrar,
  fixarPessoa,
  hoje,
}: {
  situacao: SituacaoDaPessoa;
  cartoes: Cartao[];
  preferencias: Preferencias;
  aoRegistrar: () => void;
  fixarPessoa: () => void;
  hoje: DataLocal;
}) {
  const [copiado, setCopiado] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const pediuRegistro = (location.state as { registrar?: boolean } | null)?.registrar === true;
  const [destino, setDestino] = useState<string | null>(pediuRegistro ? 'todos' : null);
  const focoAnterior = useRef<HTMLElement | null>(null);
  const botaoDeposito = useRef<HTMLButtonElement>(null);
  const gravando = useRef(false);
  const { terceiro, falta, credito, prazo, status } = situacao;
  const nome = terceiro.nome;
  const nomeDoCartao = (id: number) => cartoes.find((c) => c.id === id)?.nome ?? '';

  const abertos = situacao.itens
    .filter((i) => i.aberto > 0)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const primeiro = abertos[0];
  const foraDoCartao = primeiro?.emprestimoId !== undefined || primeiro?.contaFixaId !== undefined;
  const faltaDaFatura =
    primeiro && foraDoCartao
      ? primeiro.aberto
      : primeiro
        ? (faltaNaFatura([situacao], primeiro.cartaoId, primeiro.competencia)[0]?.falta ?? 0)
        : 0;
  const grupos = agruparCobrancas(situacao.itens, cartoes);
  const gruposDoFormulario = grupos.filter(
    (g) => g.falta > 0 && (destino === 'todos' || g.chave === destino),
  );
  const porItem = gruposPorItem(grupos);
  const historico = [...situacao.depositos, ...situacao.cobrancas].sort(
    (a, b) => b.data.localeCompare(a.data) || b.id - a.id,
  );

  const { registrarDeposito, copiarCobranca } = useAcoesDeCobranca(preferencias, hoje);

  const registrar = async (valor: number, abatimentos: Abatimento[]) => {
    if (gravando.current) return false;
    gravando.current = true;
    try {
      const registrado = await registrarDeposito(terceiro, valor, abatimentos);
      if (registrado) {
        setDestino(null);
        aoRegistrar();
      }
      return registrado;
    } finally {
      gravando.current = false;
    }
  };

  const abrirDeposito = (chave: string, acionador?: HTMLElement) => {
    focoAnterior.current = acionador ?? null;
    setDestino(chave);
    fixarPessoa();
  };

  const copiar = () =>
    copiarCobranca(
      terceiro,
      {
        valor: falta,
        cartao: cartaoDaCobranca(situacao, cartoes),
        conta: contaDaCobranca(situacao),
        vencimento: prazo,
      },
      () => {
        setCopiado(true);
        setTimeout(() => {
          setCopiado(false);
        }, 2000);
      },
    );

  useEffect(() => {
    if (!pediuRegistro) return;
    const parametros = new URLSearchParams(location.search);
    parametros.set('pessoa', String(terceiro.id));
    void navigate(`${location.pathname}?${parametros.toString()}`, { replace: true, state: null });
  }, [pediuRegistro, navigate, location.pathname, location.search, terceiro.id]);

  const aoTeclar = useEffectEvent((e: KeyboardEvent) => {
    if (!e.ctrlKey || e.altKey || emCampoDeTexto(e.target) || destino !== null) return;
    if (e.shiftKey && e.key.toLowerCase() === 'c' && falta > 0) {
      e.preventDefault();
      void copiar();
    } else if (!e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      abrirDeposito('todos');
    }
  });
  useEffect(() => {
    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
    };
  }, []);

  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
      <div className="flex flex-col gap-4 rounded-lg border bg-surface p-4 xl:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar nome={nome} tamanho={40} />
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="text-xl font-semibold tracking-[-0.02em]">{nome}</h2>
            <p className="text-sm text-ink-muted">
              {primeiro?.emprestimoId !== undefined && prazo
                ? `Devolve o empréstimo até ${dataCurta(prazo)}`
                : primeiro?.contaFixaId !== undefined && prazo
                  ? `Paga a parte da conta ${primeiro.descricao} até ${dataCurta(prazo)}`
                  : prazo
                    ? `Deposita ${ondeEQuando(situacao, cartoes)}`
                    : ondeEQuando(situacao, cartoes)}
            </p>
          </div>
          {falta > 0 && (
            <Button
              variant="outline"
              aria-keyshortcuts="Control+Shift+C"
              onClick={() => void copiar()}
            >
              {copiado ? (
                <Check strokeWidth={1.75} aria-hidden />
              ) : (
                <Copy strokeWidth={1.75} aria-hidden />
              )}
              {copiado ? 'Copiado' : 'Copiar cobrança'}
            </Button>
          )}
          <Button
            ref={botaoDeposito}
            data-atalho="outro-valor"
            aria-keyshortcuts="Control+R Control+Enter"
            onClick={(evento) => {
              abrirDeposito('todos', evento.currentTarget);
            }}
          >
            <HandCoins strokeWidth={1.75} aria-hidden />
            Registrar depósito
          </Button>
        </div>

        <ResumoFinanceiro
          medidas={[
            { rotulo: 'Total', valor: formatarMoeda(situacao.total) },
            { rotulo: 'Já depositou', valor: formatarMoeda(situacao.depositado) },
            { rotulo: 'Falta receber', valor: formatarMoeda(falta), destaque: true },
            ...(credito > 0 ? [{ rotulo: 'Crédito', valor: formatarMoeda(credito) }] : []),
          ]}
        />

        {primeiro && faltaDaFatura > 0 && (
          <p
            role="status"
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-2 text-[13px]',
              status === 'atrasado'
                ? 'bg-danger-bg text-danger-text'
                : 'bg-warning-bg text-warning-text',
            )}
          >
            <TriangleAlert
              size={16}
              strokeWidth={1.75}
              aria-hidden
              className={cn('flex-none', status === 'atrasado' ? 'text-danger' : 'text-warning')}
            />
            {primeiro.contaFixaId !== undefined ? (
              <>
                Faltam {formatarMoeda(faltaDaFatura)} de {nome} na conta {primeiro.descricao}
                {status === 'atrasado'
                  ? `, que venceu em ${dataCurta(primeiro.vencimento)}.`
                  : `, que vence em ${dataCurta(primeiro.vencimento)}.`}
              </>
            ) : primeiro.emprestimoId === undefined ? (
              <>
                Faltam {formatarMoeda(faltaDaFatura)} de {nome} para fechar a fatura do{' '}
                {nomeDoCartao(primeiro.cartaoId)}
                {status === 'atrasado' ? `, que venceu em ${dataCurta(primeiro.vencimento)}.` : '.'}
              </>
            ) : (
              <>
                {nome} combinou devolver {formatarMoeda(faltaDaFatura)} do empréstimo até{' '}
                {dataCurta(primeiro.vencimento)}
                {diasEntre(primeiro.vencimento, hoje) > 0
                  ? `. Já são ${String(diasEntre(primeiro.vencimento, hoje))} dias de atraso.`
                  : '.'}
              </>
            )}
          </p>
        )}
      </div>

      <section aria-labelledby="o-que-deve" className="flex flex-col gap-3">
        <h2 id="o-que-deve" className="text-base font-semibold">
          Cobranças de {nome}
        </h2>
        {grupos.length === 0 ? (
          <p className="text-sm text-ink-muted">Nenhuma cobrança neste período.</p>
        ) : (
          <div className="divide-y overflow-hidden rounded-lg border bg-surface">
            {[...grupos]
              .sort((a, b) => Number(!a.falta) - Number(!b.falta))
              .map((grupo) => (
                <div
                  key={grupo.chave}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-4"
                >
                  <details className="group min-w-0">
                    <summary className="flex min-h-20 cursor-pointer list-none items-center gap-2 py-3">
                      <ChevronDown
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden
                        className="shrink-0 -rotate-90 group-open:rotate-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold break-words">
                          {grupo.titulo}
                        </span>
                        <span className="text-xs text-ink-muted">
                          Vence em {dataCompleta(grupo.vencimento)}
                        </span>
                      </span>
                      <span className="hidden min-w-24 flex-col text-right text-xs text-ink-muted tabular-nums lg:flex">
                        Recebido{' '}
                        <span className="text-sm font-medium text-ink">
                          {formatarMoeda(grupo.recebido)}
                        </span>
                      </span>
                      <span className="flex min-w-24 flex-col text-right text-xs text-ink-muted tabular-nums">
                        {grupo.falta > 0 ? 'Falta' : 'Quitado'}
                        <span className="text-sm font-semibold text-ink">
                          {formatarMoeda(grupo.falta || grupo.recebido)}
                        </span>
                      </span>
                    </summary>
                    <div className="mb-3 ml-6 border-t">
                      <p className="py-2 text-xs text-ink-muted">
                        Total {formatarMoeda(grupo.total)} · Recebido{' '}
                        {formatarMoeda(grupo.recebido)} · Falta {formatarMoeda(grupo.falta)}
                      </p>
                      <ul className="divide-y text-sm">
                        {grupo.itens.map((item) => (
                          <li
                            key={item.chave}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                          >
                            <span className="min-w-28 flex-1">
                              {item.descricao}
                              {item.numParcelas > 1 && ` · ${item.numero}/${item.numParcelas}`}
                            </span>
                            <span className="text-xs text-ink-muted tabular-nums">
                              Recebido {formatarMoeda(item.abatido)}
                            </span>
                            <span className="text-xs tabular-nums">
                              Falta {formatarMoeda(item.aberto)}
                            </span>
                            <SeloDoTerceiro status={item.status} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                  {grupo.falta > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-5"
                      aria-label={`Registrar em ${grupo.titulo} · ${dataCompleta(grupo.vencimento)}`}
                      onClick={(evento) => {
                        abrirDeposito(grupo.chave, evento.currentTarget);
                      }}
                    >
                      Registrar
                    </Button>
                  )}
                </div>
              ))}
          </div>
        )}
      </section>

      <Sheet
        open={destino !== null}
        onOpenChange={(aberto) => {
          if (!aberto && !gravando.current) setDestino(null);
        }}
      >
        <SheetContent
          className="w-[min(100%,480px)] gap-0"
          onCloseAutoFocus={(evento) => {
            evento.preventDefault();
            if (focoAnterior.current?.isConnected) focoAnterior.current.focus();
            else botaoDeposito.current?.focus();
          }}
        >
          {destino !== null && (
            <RegistrarDeposito
              key={destino}
              nome={nome}
              grupos={gruposDoFormulario}
              hoje={hoje}
              individual={destino !== 'todos'}
              onRegistrar={registrar}
            />
          )}
        </SheetContent>
      </Sheet>

      {historico.length > 0 && (
        <section aria-labelledby="historico" className="flex flex-col gap-3">
          <h2 id="historico" className="text-base font-semibold">
            Histórico
          </h2>
          <ol className="flex flex-col rounded-lg border bg-surface px-4 py-2">
            {historico.map((m) => (
              <li key={m.id} className="flex min-h-10 items-start gap-3 py-2.5 text-[13px]">
                {m.tipo === 'deposito' ? (
                  <HandCoins size={16} strokeWidth={1.75} aria-hidden className="text-success" />
                ) : (
                  <Copy size={16} strokeWidth={1.75} aria-hidden className="text-ink-muted" />
                )}
                <div className="min-w-0 flex-1">
                  {m.tipo === 'deposito'
                    ? `Depositou ${formatarMoeda(m.valorCentavos)}`
                    : `Cobrança copiada · ${formatarMoeda(m.valorCentavos)}`}
                  {m.tipo === 'deposito' && <DetalhesDoDeposito movimento={m} porItem={porItem} />}
                </div>
                <span className="text-xs text-ink-muted tabular-nums">{dataLonga(m.data)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function DetalhesDoDeposito({
  movimento,
  porItem,
}: {
  movimento: Movimento;
  porItem: ReturnType<typeof gruposPorItem>;
}) {
  const destinos = new Map<string, number>();
  let semDestino = movimento.valorCentavos;
  for (const abatimento of movimento.abatimentos) {
    const grupo = porItem.get(chaveDoAbatimento(abatimento));
    const rotulo = grupo
      ? `${grupo.titulo} · vence em ${dataCompleta(grupo.vencimento)}`
      : 'Cobrança fora da consulta';
    destinos.set(rotulo, (destinos.get(rotulo) ?? 0) + abatimento.valor);
    semDestino -= abatimento.valor;
  }
  if (semDestino > 0) destinos.set('Crédito no momento do depósito', semDestino);
  return (
    <ul className="mt-1 text-xs text-ink-muted">
      {[...destinos].map(([rotulo, valor]) => (
        <li key={rotulo}>
          {rotulo} · {formatarMoeda(valor)}
        </li>
      ))}
    </ul>
  );
}
