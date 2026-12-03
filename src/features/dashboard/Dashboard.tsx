import { useEffect, useRef, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { toast } from 'sonner';
import { useRepositorios } from '@/app/repositorios';
import { hojeLocal, useApp } from '@/app/store';
import { CarregandoPagina, EstadoDaPagina, FalhaDaPagina } from '@/components/EstadoDaPagina';
import { Button } from '@/components/ui/button';
import type {
  Assinatura,
  Categoria,
  ContaFixa,
  PagamentoDeConta,
  EmprestimoConcedido,
  EmprestimoTomado,
  Cartao,
  Movimento,
  PagamentoDeFatura,
  ParcelaDoMes,
  Preferencias,
  Receita,
  Terceiro,
} from '@/data';
import { projecaoDeAssinaturas } from '@/domain/assinaturas';
import { parcelasTomadasDoMes } from '@/domain/emprestimos';
import { somarMeses } from '@/domain/competencia';
import { linhasPorDono, ordemDaCarteira, resumoDaFatura } from '@/domain/faturas';
import {
  contasDoMes,
  contasParaResumo,
  minhaParteDasContas,
  type ContaDoMes,
} from '@/domain/contasFixas';
import { executar } from '@/features/cadastros/SecaoCadastro';
import { situacaoDoOrcamento } from '@/domain/orcamento';
import {
  receitasDoMes,
  rendaComprometida,
  resumoDoMes,
  resumoDosPagamentos,
  valorEmAberto,
} from '@/domain/resumo';
import { montarFaturas } from '@/features/faturas/Faturas';
import { dataCurta } from '@/features/faturas/ListaDeCartoes';
import { montarSituacoes } from '@/features/receber/situacoes';
import { formatarComSinal, formatarMoeda, nomeDoMes } from '@/lib/formato';
import { DialogRenda } from './DialogRenda';
import { GraficoComprometida } from './GraficoComprometida';
import { Carteira } from './Carteira';
import { ForaDoCartao } from './ForaDoCartao';
import { Orcamento } from './Orcamento';
import { useContagem } from './useContagem';

interface Dados {
  competencia: string;
  cartoes: Cartao[];
  terceiros: Terceiro[];
  parcelas: ParcelaDoMes[];
  futuras: ParcelaDoMes[][];
  pagamentos: PagamentoDeFatura[];
  receitas: Receita[];
  preferencias: Preferencias;
  deTerceiros: ParcelaDoMes[];
  movimentos: Movimento[];
  assinaturas: Assinatura[];
  geradas: string[];
  tomados: EmprestimoTomado[];
  concedidos: EmprestimoConcedido[];
  categorias: Categoria[];
  contas: ContaFixa[];
  pagamentosDeConta: PagamentoDeConta[];
}

const MESES_DO_GRAFICO = 6;

function Valor({ centavos, sinal = false }: { centavos: number; sinal?: boolean }) {
  const exibido = useContagem(centavos);
  return <>{sinal ? formatarComSinal(exibido) : formatarMoeda(exibido)}</>;
}

const listaDeNomes = (nomes: string[]) =>
  nomes.length <= 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1) ?? ''}`;

export function Dashboard() {
  const repos = useRepositorios();
  const competencia = useApp((s) => s.competencia);
  const versao = useApp((s) => s.versaoDosDados);
  const dadosMudaram = useApp((s) => s.dadosMudaram);
  const definirLegenda = useApp((s) => s.definirLegenda);
  const abrirNovaCompra = useApp((s) => s.abrirNovaCompra);
  const [dados, setDados] = useState<Dados | null>(null);
  const [erroDaCompetencia, setErroDaCompetencia] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [rendaAberta, setRendaAberta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const hoje = hojeLocal();

  useEffect(() => {
    let montado = true;
    const seguintes = Array.from({ length: MESES_DO_GRAFICO }, (_, i) =>
      somarMeses(competencia, i + 1),
    );
    void Promise.all([
      repos.cartoes.listar(),
      repos.terceiros.listar(),
      repos.compras.parcelasDaCompetencia(competencia),
      Promise.all(seguintes.map((c) => repos.compras.parcelasDaCompetencia(c))),
      repos.faturas.pagamentos(),
      repos.receitas.listar(),
      repos.preferencias.ler(),
      repos.compras.parcelasDeTerceiros(competencia),
      repos.receber.movimentos(),
      repos.assinaturas.listar(),
      repos.assinaturas.geradas(),
      repos.emprestimos.tomados.listar(),
      repos.emprestimos.concedidos.listar(),
      repos.categorias.listar(),
      repos.contasFixas.listar(),
      repos.contasFixas.pagamentos(),
    ]).then(
      ([
        cartoes,
        terceiros,
        parcelas,
        futuras,
        pagamentos,
        receitas,
        preferencias,
        deTerceiros,
        movimentos,
        assinaturas,
        geradas,
        tomados,
        concedidos,
        categorias,
        contas,
        pagamentosDeConta,
      ]) => {
        if (montado) {
          setErroDaCompetencia(null);
          setDados({
            competencia,
            cartoes,
            terceiros,
            parcelas,
            futuras,
            pagamentos,
            receitas,
            preferencias,
            deTerceiros,
            movimentos,
            assinaturas,
            geradas,
            tomados,
            concedidos,
            categorias,
            contas,
            pagamentosDeConta,
          });
        }
      },
      () => {
        if (montado) setErroDaCompetencia(competencia);
      },
    );
    return () => {
      montado = false;
    };
  }, [repos, competencia, versao, tentativa]);

  useEffect(() => {
    definirLegenda(nomeDoMes(competencia));
    return () => {
      definirLegenda(null);
    };
  }, [definirLegenda, competencia]);

  if (erroDaCompetencia === competencia) {
    return (
      <FalhaDaPagina
        mensagem="Não foi possível atualizar o resumo do mês."
        tentarNovamente={() => {
          setErroDaCompetencia(null);
          setTentativa((anterior) => anterior + 1);
        }}
      />
    );
  }
  if (dados?.competencia !== competencia) {
    return <CarregandoPagina mensagem="Carregando resumo do mês…" />;
  }

  const faturas = montarFaturas(dados, competencia, hoje);
  const receitas = receitasDoMes(dados.receitas, competencia);
  const contasDoMesAtual = contasDoMes(dados.contas, dados.pagamentosDeConta, competencia, hoje);
  const parcelasDeEmprestimos = parcelasTomadasDoMes(dados.tomados, competencia);
  const resumoDasContas = contasParaResumo(contasDoMesAtual);
  const resumo = resumoDoMes({
    receitas: receitas.map((r) => r.valorCentavos),
    linhas: linhasPorDono(dados.parcelas),
    faturas: faturas.map((f) => ({
      total: f.resumo.total,
      vencimento: f.vencimento,
      paga: f.pagamento !== undefined,
    })),
    parcelasEmprestimos: parcelasDeEmprestimos,
    contas: resumoDasContas,
  });
  const comprometida = rendaComprometida(
    dados.futuras.map((parcelas, i) => {
      const mes = somarMeses(competencia, i + 1);
      return {
        competencia: mes,
        minhasParcelas: resumoDaFatura(linhasPorDono(parcelas)).meu,
        assinaturas: projecaoDeAssinaturas(
          dados.assinaturas,
          mes,
          new Set(dados.geradas),
          dados.cartoes,
        ),
        contas: minhaParteDasContas(contasDoMes(dados.contas, dados.pagamentosDeConta, mes, hoje)),
        emprestimos: parcelasTomadasDoMes(dados.tomados, mes),
        renda: receitasDoMes(dados.receitas, mes).reduce((s, r) => s + r.valorCentavos, 0),
      };
    }),
  );

  const mes = nomeDoMes(competencia).split(' ')[0] ?? '';
  const situacoes = montarSituacoes({
    ...dados,
    parcelas: dados.deTerceiros,
    competencia,
    hoje,
    contasFixas: { contas: dados.contas, pagamentos: dados.pagamentosDeConta },
  });
  const devedores = situacoes.filter((s) => s.falta > 0);
  const aReceber = devedores.reduce((soma, s) => soma + s.falta, 0);
  const abatidoPorCartao = new Map<number, number>();
  const abatidoPorConta = new Map<number, number>();
  for (const { itens } of situacoes) {
    for (const item of itens) {
      if (item.competencia !== competencia || item.emprestimoId !== undefined) continue;
      const grupo = item.contaFixaId === undefined ? abatidoPorCartao : abatidoPorConta;
      const id = item.contaFixaId ?? item.cartaoId;
      grupo.set(id, (grupo.get(id) ?? 0) + item.abatido);
    }
  }
  const compromissosDeCartao = faturas.map((fatura) => ({
    valor: fatura.resumo.total,
    pago: fatura.pagamento?.valorPagoCentavos ?? 0,
    reembolso: abatidoPorCartao.get(fatura.cartao.id) ?? 0,
    vencimento: fatura.vencimento,
  }));
  const compromissosDeConta = contasDoMesAtual
    .filter((item) => !item.pagamento)
    .map((item) => ({
      valor: item.valor,
      pago: 0,
      reembolso: abatidoPorConta.get(item.conta.id) ?? 0,
      vencimento: item.vencimento,
    }));
  const caixa = resumoDosPagamentos([...compromissosDeCartao, ...compromissosDeConta], hoje);
  const temFaturas = faturas.some((f) => f.resumo.total > 0) || contasDoMesAtual.length > 0;
  if (!temFaturas && receitas.length === 0 && aReceber === 0 && parcelasDeEmprestimos === 0) {
    return (
      <>
        <EstadoDaPagina
          icone={Plus}
          mensagem={`Nada lançado em ${mes} ainda.`}
          acao={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  abrirNovaCompra();
                }}
              >
                Registrar compra
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRendaAberta(true);
                }}
              >
                Cadastrar renda
              </Button>
            </div>
          }
        />
        <DialogRenda
          aberto={rendaAberta}
          competencia={competencia}
          receitas={dados.receitas}
          onFechar={() => {
            setRendaAberta(false);
          }}
          onMudou={dadosMudaram}
        />
      </>
    );
  }

  const pagarConta = (item: ContaDoMes) =>
    executar(async () => {
      await repos.contasFixas.marcarPaga({
        contaId: item.conta.id,
        competencia: item.competencia,
        valorCentavos: item.valor,
        pagoEm: hoje,
      });
      dadosMudaram();
      toast.success(`${item.conta.descricao} marcada como paga`, {
        action: {
          label: 'Desfazer',
          onClick: () =>
            void executar(async () => {
              await repos.contasFixas.desmarcar(item.conta.id, item.competencia);
              dadosMudaram();
            }),
        },
      });
    });

  const abertas = compromissosDeCartao.filter((fatura) => fatura.valor > fatura.pago);
  const contasAbertas = compromissosDeConta.filter((conta) => conta.valor > 0);
  const plural = (n: number, um: string, varios: string) => `${String(n)} ${n === 1 ? um : varios}`;
  const composicao = [
    abertas.length > 0 &&
      `${formatarMoeda(abertas.reduce((s, f) => s + valorEmAberto(f.valor, f.pago), 0))} em ${plural(abertas.length, 'fatura', 'faturas')}`,
    contasAbertas.length > 0 &&
      `${formatarMoeda(contasAbertas.reduce((s, i) => s + i.valor, 0))} em ${plural(contasAbertas.length, 'conta', 'contas')}`,
  ].filter(Boolean);
  const naCarteira = ordemDaCarteira(faturas.filter((f) => f.resumo.total > 0));
  const semFatura = faturas
    .filter((f) => f.resumo.total === 0 && f.cartao.ativo)
    .map((f) => f.cartao.nome);

  return (
    <div ref={raiz} className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto pb-6">
      <section
        aria-labelledby="preciso-ter"
        className="cartao-do-dashboard grid gap-5 rounded-lg border bg-surface p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:p-5"
      >
        <div className="flex flex-col gap-1.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Wallet size={16} strokeWidth={1.75} aria-hidden />
            <span id="preciso-ter">A pagar no mês</span>
          </h2>
          <span className="text-[44px] leading-[48px] font-bold tracking-[-0.035em] tabular-nums">
            <Valor centavos={caixa.totalEmAberto} />
          </span>
          <p className="text-sm text-ink-muted">
            {composicao.length > 0
              ? `${composicao.join(' e ')}.`
              : `Sem faturas ou contas em aberto em ${mes}.`}
          </p>
          {caixa.totalEmAberto > 0 && (
            <dl className="mt-2 grid gap-2 border-t pt-3 text-sm tabular-nums">
              <div className="flex justify-between gap-5">
                <dt>Reembolsos que cobrem este saldo</dt>
                <dd className="font-medium">{formatarMoeda(caixa.reembolsosDisponiveis)}</dd>
              </div>
              <div className="flex justify-between gap-4 rounded-md bg-brand-subtle px-3 py-2 font-semibold">
                <dt>Quanto falta separar</dt>
                <dd>{formatarMoeda(caixa.faltaSeparar)}</dd>
              </div>
              {caixa.vencido > 0 && (
                <div className="flex justify-between gap-5 text-danger-text">
                  <dt>Em atraso</dt>
                  <dd className="font-semibold">{formatarMoeda(caixa.vencido)}</dd>
                </div>
              )}
              {caixa.proximo && (
                <div className="flex justify-between gap-5">
                  <dt>Próximo vencimento · {dataCurta(caixa.proximo.data)}</dt>
                  <dd className="font-medium">{formatarMoeda(caixa.proximo.valor)}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
        <div className="grid grid-cols-2 self-start overflow-hidden rounded-md border bg-soft/35">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setRendaAberta(true);
            }}
            className="flex flex-col items-start px-5 py-3 text-left hover:bg-soft"
          >
            <span className="text-xs text-ink-muted">Renda</span>
            <span className="text-lg font-semibold tabular-nums">
              {receitas.length > 0 ? formatarMoeda(resumo.renda) : 'Cadastrar'}
            </span>
          </button>
          <Link
            to="/lancamentos?ver=meu"
            className="flex flex-col border-l px-5 py-3 hover:bg-soft"
          >
            <span className="text-xs text-ink-muted">
              Meus gastos
              {resumo.renda > 0 &&
                ` · ${String(Math.round((resumo.meusGastos / resumo.renda) * 100))}% da renda`}
            </span>
            <span className="text-lg font-semibold tabular-nums">
              {formatarMoeda(resumo.meusGastos)}
            </span>
          </Link>
          <Link to="/lancamentos" className="flex flex-col border-t px-5 py-3 hover:bg-soft">
            <span className="text-xs text-ink-muted">Saldo do mês</span>
            <span
              className={cn(
                'text-lg font-semibold tabular-nums',
                resumo.saldoReal < 0 ? 'text-danger-text' : 'text-success-text',
              )}
            >
              <Valor centavos={resumo.saldoReal} sinal />
            </span>
            <span className="mt-1 text-xs text-ink-muted">Renda menos meus gastos</span>
          </Link>
          <Link to="/receber" className="flex flex-col border-t border-l px-5 py-3 hover:bg-soft">
            <span className="text-xs text-ink-muted">A receber acumulado</span>
            <span className="text-lg font-semibold tabular-nums">{formatarMoeda(aReceber)}</span>
            {devedores.length > 0 && (
              <span className="mt-1 text-xs text-ink-muted">
                {devedores.length > 2
                  ? plural(devedores.length, 'pessoa', 'pessoas')
                  : listaDeNomes(devedores.map((s) => s.terceiro.nome))}
              </span>
            )}
          </Link>
          <p className="col-span-2 border-t px-5 py-3 text-xs text-ink-muted">
            Meus gastos:{' '}
            {formatarMoeda(resumo.meusGastos - resumoDasContas.minhaParte - parcelasDeEmprestimos)}{' '}
            em faturas
            {' · '}
            {formatarMoeda(resumoDasContas.minhaParte)} em contas
            {' · '}
            {formatarMoeda(parcelasDeEmprestimos)} em empréstimos.
          </p>
        </div>
      </section>

      <Carteira
        mes={mes}
        faturas={naCarteira}
        semFatura={semFatura}
        terceiros={dados.terceiros}
        situacoes={situacoes}
        recebidoPorCartao={abatidoPorCartao}
        preferencias={dados.preferencias}
        hoje={hoje}
        onMudou={dadosMudaram}
        onRegistrar={() => {
          abrirNovaCompra();
        }}
      />

      <ForaDoCartao
        itens={contasDoMesAtual}
        recebidoPorConta={abatidoPorConta}
        onPagar={(item) => void pagarConta(item)}
      />

      <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5">
        <div className="cartao-do-dashboard">
          <GraficoComprometida
            meses={comprometida}
            limite={dados.preferencias.limiteRendaComprometida}
          />
        </div>
        <div className="cartao-do-dashboard">
          <Orcamento
            competencia={competencia}
            categorias={dados.categorias}
            situacoes={situacaoDoOrcamento(dados.categorias, dados.parcelas)}
          />
        </div>
      </div>

      <DialogRenda
        aberto={rendaAberta}
        competencia={competencia}
        receitas={dados.receitas}
        onFechar={() => {
          setRendaAberta(false);
        }}
        onMudou={dadosMudaram}
      />
    </div>
  );
}
