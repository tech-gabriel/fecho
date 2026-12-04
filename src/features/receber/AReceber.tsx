import { useEffect, useState } from 'react';
import { HandCoins } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { CarregandoPagina, EstadoDaPagina, FalhaDaPagina } from '@/components/EstadoDaPagina';
import { useRepositorios } from '@/app/repositorios';
import { hojeLocal, useApp } from '@/app/store';
import { competenciaDe } from '@/domain/competencia';
import type {
  EmprestimoConcedido,
  Cartao,
  ContaFixa,
  PagamentoDeConta,
  Movimento,
  ParcelaDoMes,
  Preferencias,
  Terceiro,
} from '@/data';
import { DetalheDaPessoa } from './DetalheDaPessoa';
import { ListaDePessoas } from './ListaDePessoas';
import { montarSituacoes } from './situacoes';

interface Dados {
  cartoes: Cartao[];
  terceiros: Terceiro[];
  parcelas: ParcelaDoMes[];
  movimentos: Movimento[];
  preferencias: Preferencias;
  concedidos: EmprestimoConcedido[];
  contasFixas: { contas: ContaFixa[]; pagamentos: PagamentoDeConta[] };
}

const ORDEM = { atrasado: 0, parcial: 1, pendente: 2, pago: 3 };

export function AReceber() {
  const repos = useRepositorios();
  const competencia = useApp((s) => s.competencia);
  const irParaHoje = useApp((s) => s.irParaHoje);
  const versao = useApp((s) => s.versaoDosDados);
  const [resultado, setResultado] = useState<{
    competencia: string;
    dados?: Dados;
    erro?: boolean;
  } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [busca, setBusca] = useSearchParams();
  const hoje = hojeLocal();

  useEffect(() => {
    let montado = true;
    void Promise.all([
      repos.cartoes.listar(),
      repos.terceiros.listar(),
      repos.compras.parcelasDeTerceiros(competencia),
      repos.receber.movimentos(),
      repos.preferencias.ler(),
      repos.emprestimos.concedidos.listar(),
      repos.contasFixas.listar(),
      repos.contasFixas.pagamentos(),
    ]).then(
      ([
        cartoes,
        terceiros,
        parcelas,
        movimentos,
        preferencias,
        concedidos,
        contas,
        pagamentos,
      ]) => {
        if (montado) {
          setResultado({
            competencia,
            dados: {
              cartoes,
              terceiros,
              parcelas,
              movimentos,
              preferencias,
              concedidos,
              contasFixas: { contas, pagamentos },
            },
          });
        }
      },
      () => {
        if (montado) setResultado({ competencia, erro: true });
      },
    );
    return () => {
      montado = false;
    };
  }, [repos, competencia, versao, tentativa]);

  const atual = resultado?.competencia === competencia ? resultado : null;
  if (atual?.erro) {
    return (
      <FalhaDaPagina
        mensagem="Não foi possível carregar A receber."
        tentarNovamente={() => {
          setResultado(null);
          setTentativa((anterior) => anterior + 1);
        }}
      />
    );
  }
  const dados = atual?.dados;
  if (!dados) return <CarregandoPagina mensagem="Carregando A receber…" />;

  const situacoes = montarSituacoes({ ...dados, competencia, hoje })
    .filter((s) => s.total > 0 || s.depositado > 0)
    .sort((a, b) => ORDEM[a.status] - ORDEM[b.status] || b.falta - a.falta);

  if (situacoes.length === 0) {
    return <EstadoDaPagina icone={HandCoins} mensagem="Ninguém te deve nada neste mês." />;
  }

  const idEscolhido = Number(busca.get('pessoa'));
  const escolhida = situacoes.find((s) => s.terceiro.id === idEscolhido) ?? situacoes[0];
  const escolherPessoa = (id: number) => {
    setBusca(
      (anterior) => {
        const parametros = new URLSearchParams(anterior);
        parametros.set('pessoa', String(id));
        return parametros;
      },
      { replace: true },
    );
  };

  return (
    <div className="grid min-h-0 flex-1 lista-detalhe gap-4">
      <ListaDePessoas
        situacoes={situacoes}
        cartoes={dados.cartoes}
        escolhida={escolhida?.terceiro.id}
        onEscolher={escolherPessoa}
      />
      {escolhida && (
        <DetalheDaPessoa
          key={escolhida.terceiro.id}
          situacao={escolhida}
          cartoes={dados.cartoes}
          preferencias={dados.preferencias}
          aoRegistrar={() => {
            if (competencia < competenciaDe(hoje)) irParaHoje();
          }}
          fixarPessoa={() => {
            if (idEscolhido !== escolhida.terceiro.id) escolherPessoa(escolhida.terceiro.id);
          }}
          hoje={hoje}
        />
      )}
    </div>
  );
}
