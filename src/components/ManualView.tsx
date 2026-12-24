import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  Copy,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { EXCHANGE_GUIDES, PRIMARY_GUIDE_IDS } from '../data/exchangeGuides';
import type { ExchangeId, ServerInfoResponse } from '../types/arbitrage';

interface ManualViewProps {
  serverInfo: ServerInfoResponse | null;
  onGoToExchanges: () => void;
  onGoToScanner: () => void;
}

const FAQS = [
  {
    q: 'O ARBPULSE pode sacar meu dinheiro da corretora?',
    a: 'Não. Você nunca entrega login e senha da sua conta, apenas uma API Key criada por você com a permissão de Saque DESATIVADA. O dinheiro continua sempre dentro da sua própria corretora.',
  },
  {
    q: 'Por que a mesma operação dá lucro com $500 e prejuízo com $1.000?',
    a: 'Porque cada corretora tem uma quantidade limitada de moeda à venda no melhor preço (liquidez do livro de ordens). Se você entra maior do que o livro aguenta, sua ordem pega preços piores (slippage). O Auditor mostra isso antes de você entrar.',
  },
  {
    q: 'Preciso começar com muito dinheiro?',
    a: 'Não. Sempre comece com um valor pequeno que não faça falta enquanto aprende o fluxo Pix → USDT → scanner → leitura do livro. Só aumente depois de dominar taxas e redes.',
  },
  {
    q: 'Qual a diferença entre saldo simulado e saldo real?',
    a: 'Quando você conecta a API Key na aba Corretoras e testa, o ARBPULSE consulta seu saldo real em stablecoins (USDT/USDC) diretamente na corretora. As operações funcionam em modo semiautomático: você analisa o book, escolhe o capital e confirma cada execução em ambiente de simulação segura.',
  },
  {
    q: 'Por que algumas corretoras pedem Passphrase?',
    a: 'OKX, KuCoin e Bitget pedem uma terceira senha (criada por você no momento em que gera a API Key). Anote essa senha e cole no campo Passphrase na hora de conectar.',
  },
];

export function ManualView({ serverInfo, onGoToExchanges, onGoToScanner }: ManualViewProps) {
  const [openGuideId, setOpenGuideId] = useState<ExchangeId>('binance');
  const [copiedIp, setCopiedIp] = useState(false);

  const handleCopyIp = async () => {
    if (!serverInfo?.publicServerIp) return;
    try {
      await navigator.clipboard.writeText(serverInfo.publicServerIp);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto">
      {/* Intro */}
      <section className="cyber-panel rounded-2xl p-6 text-center flex flex-col items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#FF6B00]/15 border border-[#FF6B00]/35 flex items-center justify-center">
          <BookOpen className="w-5 h-5 text-[#FF7E1D]" />
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5FA]">Manual passo a passo</h1>
        <p className="text-sm text-[#A1A1B5] max-w-2xl">
          Tudo explicado em português simples para você configurar suas corretoras, entender o scanner e evitar erros de iniciante em cerca de 10 minutos.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onGoToExchanges}
            className="cyber-btn-neon rounded-xl px-4 py-2 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Ir para Corretoras</span>
          </button>
          <button
            type="button"
            onClick={onGoToScanner}
            className="rounded-xl bg-[#161622] border border-[#2B2B40] hover:border-[#FF6B00]/50 px-4 py-2 text-xs font-semibold text-[#F5F5FA] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#FF7E1D]" />
            <span>Abrir Scanner</span>
          </button>
        </div>
      </section>

      {/* Quick Start 4 Steps */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            n: '1',
            title: 'Tenha saldo em USDT',
            desc: 'Deposite em reais via Pix na Binance ou Mercado Bitcoin e converta para USDT.',
            icon: Wallet,
          },
          {
            n: '2',
            title: 'Crie a API Key',
            desc: 'Marque Leitura e Trade Spot. Deixe Saque SEMPRE desativado.',
            icon: ShieldCheck,
          },
          {
            n: '3',
            title: 'Conecte no painel',
            desc: 'Na aba Corretoras, clique em Conectar API, cole a chave e aperte Testar.',
            icon: KeyRound,
          },
          {
            n: '4',
            title: 'Audite antes de entrar',
            desc: 'Clique em qualquer moeda no Scanner e confira o lucro líquido após taxas.',
            icon: TrendingUp,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.n} className="cyber-panel rounded-2xl p-4 flex flex-col items-center text-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#FF6B00]/15 border border-[#FF6B00]/40 text-[#FF8A2B] font-bold text-xs flex items-center justify-center">
                {item.n}
              </div>
              <Icon className="w-4 h-4 text-[#D8D8E6]" />
              <div className="text-sm font-bold text-[#F5F5FA]">{item.title}</div>
              <p className="text-xs text-[#A1A1B5] leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Pix to USDT */}
      <section className="cyber-panel rounded-2xl p-5 flex flex-col gap-3">
        <h2 className="text-base font-bold text-[#F5F5FA] text-center">1. Como sair do Pix e ter USDT (para iniciantes)</h2>
        <ol className="text-xs sm:text-sm text-[#C6C6DA] leading-relaxed space-y-2 list-decimal list-inside max-w-2xl mx-auto">
          <li>Abra conta em uma corretora com Pix fácil (ex.: <strong className="text-[#F5F5FA]">Binance</strong> ou <strong className="text-[#F5F5FA]">Mercado Bitcoin</strong>).</li>
          <li>Faça um depósito pequeno via <strong className="text-[#F5F5FA]">Pix</strong> em reais (BRL) — comece testando com um valor baixo.</li>
          <li>Dentro da corretora, use a opção <strong className="text-[#F5F5FA]">Converter</strong> ou o par <strong className="text-[#F5F5FA]">USDT/BRL</strong> para transformar reais em USDT (dólar digital).</li>
          <li>Pronto: para enviar USDT de uma corretora para outra rapidamente, prefira redes baratas e rápidas como <strong className="text-[#F5F5FA]">TRC20 (Tron)</strong>, <strong className="text-[#F5F5FA]">BEP20 (BNB)</strong> ou <strong className="text-[#F5F5FA]">Solana</strong> — sempre confira se as duas corretoras aceitam a MESMA rede antes de enviar.</li>
        </ol>
      </section>

      {/* Per-exchange API Key Accordions */}
      <section className="cyber-panel rounded-2xl p-5 flex flex-col gap-4">
        <div className="text-center flex flex-col gap-1">
          <h2 className="text-base font-bold text-[#F5F5FA]">2. Como conectar suas corretoras (API Key segura)</h2>
          <p className="text-xs text-[#A1A1B5]">
            Você nunca coloca login nem senha aqui. Só a chave API sem permissão de saque.
          </p>
        </div>

        <div className="rounded-xl bg-[#241115] border border-[#FF4D6A]/40 px-4 py-3 text-xs text-[#FFB3C1] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#FF4D6A] shrink-0 mt-0.5" />
          <span>
            <strong>Regra de ouro:</strong> ao criar qualquer API Key, mantenha a opção <strong>Saque / Withdraw DESATIVADA</strong>. Guarde sua Secret Key só no painel e nunca mande em grupos de WhatsApp.
          </span>
        </div>

        {serverInfo?.publicServerIp && (
          <div className="rounded-xl bg-[#10101A] border border-[#25253A] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#A1A1B5]">
              IP fixo deste servidor para liberar na corretora:{' '}
              <strong className="text-[#F5F5FA] tabular-nums">{serverInfo.publicServerIp}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleCopyIp()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1C2B] border border-[#32324B] text-xs font-semibold text-[#FF8A2B] hover:text-[#F5F5FA] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedIp ? 'IP copiado' : 'Copiar IP'}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {PRIMARY_GUIDE_IDS.map((id) => {
            const guide = EXCHANGE_GUIDES[id];
            const isOpen = openGuideId === id;
            return (
              <div key={id} className="rounded-xl border border-[#222233] bg-[#090910] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenGuideId(isOpen ? ('' as ExchangeId) : id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#12121D] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-[#F5F5FA]">{guide.name}</span>
                    {guide.requiresPassphrase && (
                      <span className="text-[11px] font-medium text-[#FF8A2B]">Exige Passphrase</span>
                    )}
                    {!guide.supportsLiveTest && (
                      <span className="text-[11px] text-[#6E6E85]">Cofre salvo (sem teste direto)</span>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#A1A1B5] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-1 border-t border-[#1A1A28] flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#A1A1B5]">
                        Permissões: {guide.permissions.join(' · ')}
                      </span>
                      <a
                        href={guide.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF8A2B] hover:text-[#FFA45C]"
                      >
                        <span>{guide.portalLabel}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <ol className="text-xs text-[#C6C6DA] space-y-1.5 list-decimal list-inside leading-relaxed">
                      {guide.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                    {guide.note && (
                      <div className="rounded-lg bg-[#1A1309] border border-[#FF6B00]/30 px-3 py-2 text-[11px] text-[#FFD0A3]">
                        {guide.note}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Scanner & Auditor Guide */}
      <section className="cyber-panel rounded-2xl p-5 flex flex-col gap-3">
        <h2 className="text-base font-bold text-[#F5F5FA] text-center">3. Como ler o Scanner e o Auditor sem cair em armadilha</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#C6C6DA] leading-relaxed">
          <div className="rounded-xl bg-[#0A0A12] border border-[#1E1E2E] p-4 flex flex-col gap-1.5">
            <div className="font-bold text-[#F5F5FA]">No Scanner</div>
            <p>
              Use os filtros para mostrar apenas moedas <strong className="text-[#F5F5FA]">Com liquidez</strong> e <strong className="text-[#F5F5FA]">Redes abertas</strong>. Não escolha uma moeda só porque o spread bruto parece gigante — ela pode estar com saque travado ou livro vazio.
            </p>
          </div>
          <div className="rounded-xl bg-[#0A0A12] border border-[#1E1E2E] p-4 flex flex-col gap-1.5">
            <div className="font-bold text-[#F5F5FA]">No Auditor de Livro</div>
            <p>
              Digite exatamente o valor que você pretende usar (ex: $500 vs $1.000). O sistema varre as ordens reais de compra e venda, desconta taxa de compra, taxa de venda, rede e slippage e mostra o <strong className="text-[#10F5A0]">lucro líquido real</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="cyber-panel rounded-2xl p-5 flex flex-col gap-3">
        <h2 className="text-base font-bold text-[#F5F5FA] text-center">4. Perguntas frequentes</h2>
        <div className="divide-y divide-[#1A1A28]">
          {FAQS.map((item) => (
            <div key={item.q} className="py-3 flex flex-col gap-1">
              <div className="text-xs sm:text-sm font-bold text-[#F5F5FA]">{item.q}</div>
              <p className="text-xs text-[#A1A1B5] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Honest disclaimer */}
      <div className="text-center text-[11px] text-[#6E6E85] px-4 pb-2 leading-relaxed">
        Aviso de risco: operações com criptomoedas envolvem volatilidade, risco de rede e variação rápida de preço. O ARBPULSE é uma ferramenta de análise, cálculo e organização de corretoras — não garante lucro nem substitui sua gestão de risco.
      </div>
    </div>
  );
}
