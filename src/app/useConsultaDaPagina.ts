import { useEffect, useState } from 'react';

export function useConsultaDaPagina<T>(
  chave: string | number,
  versao: number,
  carregar: () => Promise<T>,
) {
  const [resultado, setResultado] = useState<{ chave: string | number; dados?: T } | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let montado = true;
    void carregar().then(
      (dados) => {
        if (montado) setResultado({ chave, dados });
      },
      () => {
        if (montado) setResultado({ chave });
      },
    );
    return () => {
      montado = false;
    };
  }, [carregar, chave, versao, tentativa]);

  const atual = resultado?.chave === chave ? resultado : null;
  const tentarNovamente = () => {
    setResultado(null);
    setTentativa((anterior) => anterior + 1);
  };
  return {
    dados: atual?.dados,
    erro: atual !== null && atual.dados === undefined,
    tentarNovamente,
  };
}
