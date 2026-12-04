import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { lerReais } from '@/domain/money';
import { distribuir, type Abatimento } from '@/domain/receber';
import type { DataLocal } from '@/domain/competencia';
import { entradaDeDinheiro } from '@/lib/entrada';
import { formatarDecimal, formatarMoeda } from '@/lib/formato';
import { dataCompleta, type GrupoDeCobranca } from './grupos';

function lerValor(texto: string) {
  try {
    return Math.max(0, lerReais(texto));
  } catch {
    return 0;
  }
}

function distribuirEntreGrupos(
  grupos: GrupoDeCobranca[],
  valor: number,
  manuais: Record<string, string>,
) {
  let restante = Math.max(
    0,
    valor - grupos.reduce((soma, grupo) => soma + lerValor(manuais[grupo.chave] ?? ''), 0),
  );
  return grupos.map((grupo) => {
    const manual = manuais[grupo.chave];
    if (manual !== undefined) return lerValor(manual);
    const parte = Math.min(restante, grupo.falta);
    restante -= parte;
    return parte;
  });
}

export function RegistrarDeposito({
  nome,
  grupos,
  hoje,
  individual,
  onRegistrar,
}: {
  nome: string;
  grupos: GrupoDeCobranca[];
  hoje: DataLocal;
  individual: boolean;
  onRegistrar: (valor: number, abatimentos: Abatimento[]) => Promise<boolean>;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [manuais, setManuais] = useState<Record<string, string>>({});
  const [excluidos, setExcluidos] = useState<ReadonlySet<string>>(new Set());
  const [salvando, setSalvando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const emEnvio = useRef(false);
  const valor = lerValor(texto);
  const falta = grupos.reduce((soma, grupo) => soma + grupo.falta, 0);
  const destinos = grupos.map((grupo) => {
    const itens = grupo.itens.filter((item) => !excluidos.has(item.chave));
    return { ...grupo, itens, falta: itens.reduce((soma, item) => soma + item.aberto, 0) };
  });
  const partes = distribuirEntreGrupos(destinos, valor, manuais);
  const totalDistribuido = partes.reduce((soma, parte) => soma + parte, 0);
  const excesso = partes.some((parte, indice) => parte > (destinos[indice]?.falta ?? 0));
  const saldoSemDestino = valor - totalDistribuido;
  const restante = falta - totalDistribuido;
  const credito = saldoSemDestino > 0 && restante === 0 ? saldoSemDestino : 0;
  const faltaDistribuir = saldoSemDestino > 0 && restante > 0;
  const valido = valor > 0 && !excesso && saldoSemDestino >= 0 && !faltaDistribuir;

  async function confirmar() {
    if (!valido || emEnvio.current) return;
    emEnvio.current = true;
    setSalvando(true);
    setFalhou(false);
    try {
      const abatimentos = destinos.flatMap(
        (grupo, indice) => distribuir(partes[indice] ?? 0, grupo.itens).abatimentos,
      );
      setFalhou(!(await onRegistrar(valor, abatimentos)));
    } catch {
      setFalhou(true);
    } finally {
      emEnvio.current = false;
      setSalvando(false);
    }
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>Registrar depósito</SheetTitle>
        <SheetDescription>
          {nome} · Recebido em {dataCompleta(hoje)}
        </SheetDescription>
      </SheetHeader>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(evento) => {
          evento.preventDefault();
          void confirmar();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-4">
          <div className="grid gap-2">
            <label htmlFor={id} className="text-sm font-medium">
              Quanto {nome} depositou?
            </label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-muted"
                >
                  R$
                </span>
                <Input
                  id={id}
                  {...entradaDeDinheiro}
                  className="pl-9 tabular-nums"
                  autoComplete="off"
                  value={texto}
                  disabled={salvando}
                  onChange={(evento) => {
                    setTexto(evento.target.value);
                  }}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={salvando || falta === 0}
                onClick={() => {
                  setTexto(formatarDecimal(falta));
                  setManuais({});
                }}
              >
                Usar saldo total
              </Button>
            </div>
          </div>

          {grupos.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">
                {individual ? 'Fatura selecionada' : 'Distribuição do depósito'}
              </legend>
              <ul className="divide-y rounded-lg border">
                {grupos.map((grupo, indice) => (
                  <li
                    key={grupo.chave}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium break-words">{grupo.titulo}</div>
                      <div className="text-xs text-ink-muted">
                        Vence em {dataCompleta(grupo.vencimento)}
                      </div>
                      <div className="mt-1 text-xs text-ink-muted">
                        Em aberto {formatarMoeda(grupo.falta)}
                      </div>
                    </div>
                    {individual ? (
                      <span className="text-sm font-medium tabular-nums">
                        {formatarMoeda(partes[indice] ?? 0)}
                      </span>
                    ) : (
                      <Input
                        {...entradaDeDinheiro}
                        className="w-28 text-right tabular-nums"
                        aria-label={`Abater em ${grupo.titulo} · ${dataCompleta(grupo.vencimento)}`}
                        value={manuais[grupo.chave] ?? formatarDecimal(partes[indice] ?? 0)}
                        disabled={salvando}
                        onChange={(evento) => {
                          setManuais({ ...manuais, [grupo.chave]: evento.target.value });
                        }}
                      />
                    )}
                    {grupo.itens.filter((item) => item.aberto > 0).length > 1 && (
                      <details className="col-span-2">
                        <summary className="w-fit cursor-pointer text-xs font-medium text-ink-muted">
                          Escolher itens
                        </summary>
                        <div className="mt-2 grid gap-2">
                          {grupo.itens
                            .filter((item) => item.aberto > 0)
                            .map((item) => (
                              <label key={item.chave} className="flex items-center gap-2 text-xs">
                                <Checkbox
                                  checked={!excluidos.has(item.chave)}
                                  disabled={salvando}
                                  onCheckedChange={(marcado) => {
                                    setExcluidos((anteriores) => {
                                      const proximos = new Set(anteriores);
                                      if (marcado === true) proximos.delete(item.chave);
                                      else proximos.add(item.chave);
                                      return proximos;
                                    });
                                  }}
                                />
                                <span className="flex-1">{item.descricao}</span>
                                <span className="tabular-nums">{formatarMoeda(item.aberto)}</span>
                              </label>
                            ))}
                        </div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
              {!individual && Object.keys(manuais).length > 0 && (
                <Button
                  className="mt-2"
                  type="button"
                  variant="ghost"
                  disabled={salvando}
                  onClick={() => {
                    setManuais({});
                  }}
                >
                  Restaurar distribuição sugerida
                </Button>
              )}
            </fieldset>
          )}

          <dl className="grid gap-2 rounded-lg bg-soft p-4 text-sm tabular-nums" aria-live="polite">
            <div className="flex justify-between gap-3">
              <dt>Será abatido</dt>
              <dd>{formatarMoeda(totalDistribuido)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Continua em aberto</dt>
              <dd>{formatarMoeda(Math.max(0, restante))}</dd>
            </div>
            {credito > 0 && (
              <div className="flex justify-between gap-3">
                <dt>Fica como crédito</dt>
                <dd>{formatarMoeda(credito)}</dd>
              </div>
            )}
          </dl>
          {excesso && (
            <p role="alert" className="text-sm text-danger-text">
              O abatimento de uma cobrança ultrapassa o saldo em aberto.
            </p>
          )}
          {saldoSemDestino < 0 && (
            <p role="alert" className="text-sm text-danger-text">
              A distribuição supera o valor do depósito.
            </p>
          )}
          {faltaDistribuir && (
            <p role="alert" className="text-sm text-danger-text">
              Ainda faltam distribuir {formatarMoeda(saldoSemDestino)}.
            </p>
          )}
          {falhou && (
            <p role="alert" className="text-sm text-danger-text">
              Não foi possível registrar o depósito. Confira os valores e tente novamente.
            </p>
          )}
        </div>
        <SheetFooter className="justify-end">
          <Button type="submit" disabled={!valido || salvando}>
            {salvando ? 'Registrando…' : 'Confirmar depósito'}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}
