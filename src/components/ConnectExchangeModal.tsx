import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { ExchangeCredentialMeta, ExchangeInfo, ServerInfoResponse } from '../types/arbitrage';
import { EXCHANGE_GUIDES } from '../data/exchangeGuides';
import { formatMoney } from '../utils/arbitrageEngine';

interface ConnectExchangeModalProps {
  exchange: ExchangeInfo;
  credential: ExchangeCredentialMeta | null;
  serverInfo: ServerInfoResponse | null;
  currency: 'USDT' | 'BRL';
  usdToBrl: number;
  onClose: () => void;
  onSave: (payload: {
    exchangeId: ExchangeInfo['id'];
    apiKey: string;
    apiSecret: string;
    passphrase?: string;
    label?: string;
  }) => Promise<{ ok: boolean; error?: string; credential?: ExchangeCredentialMeta | null }>;
  onTest: (
    exchangeId: ExchangeInfo['id']
  ) => Promise<{ ok: boolean; error?: string; credential?: ExchangeCredentialMeta | null }>;
  onDelete: (exchangeId: ExchangeInfo['id']) => Promise<{ ok: boolean; error?: string }>;
}

export function ConnectExchangeModal({
  exchange,
  credential,
  serverInfo,
  currency,
  usdToBrl,
  onClose,
  onSave,
  onTest,
  onDelete,
}: ConnectExchangeModalProps) {
  const guide = EXCHANGE_GUIDES[exchange.id];

  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [label, setLabel] = useState(credential?.label ?? '');
  const [showSecret, setShowSecret] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!apiKey.trim() || !apiSecret.trim()) {
      setFeedback({ type: 'err', text: 'Preencha a API Key e a API Secret.' });
      return;
    }
    if (guide.requiresPassphrase && !passphrase.trim()) {
      setFeedback({ type: 'err', text: `A ${exchange.name} exige a Passphrase.` });
      return;
    }

    setSaving(true);
    try {
      const res = await onSave({
        exchangeId: exchange.id,
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim(),
        passphrase: passphrase.trim() || undefined,
        label: label.trim() || undefined,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Erro ao salvar credencial.' });
        return;
      }
      setApiKey('');
      setApiSecret('');
      setPassphrase('');
      const msg = res.credential?.lastTestMsg || 'Chave salva e criptografada com sucesso.';
      setFeedback({
        type: res.credential?.lastTestOk === false ? 'err' : 'ok',
        text: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestExisting = async () => {
    setFeedback(null);
    setTesting(true);
    try {
      const res = await onTest(exchange.id);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Falha ao testar conexão.' });
        return;
      }
      setFeedback({
        type: res.credential?.lastTestOk === false ? 'err' : 'ok',
        text: res.credential?.lastTestMsg || 'Teste concluído.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async () => {
    setFeedback(null);
    setDeleting(true);
    try {
      const res = await onDelete(exchange.id);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Não foi possível remover a chave.' });
        return;
      }
      setFeedback({ type: 'ok', text: `Chave da ${exchange.name} removida do servidor.` });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-exchange-title"
    >
      <div className="cyber-panel w-full max-w-3xl rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E1E2E] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FF6B00]/15 border border-[#FF6B00]/35 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-[#FF7E1D]" />
            </div>
            <div className="min-w-0">
              <h2 id="connect-exchange-title" className="text-base font-bold text-[#F5F5FA] truncate">
                Conectar {exchange.name}
              </h2>
              <p className="text-xs text-[#A1A1B5] truncate">
                Use somente API Key sem permissão de saque
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F5F5FA] hover:bg-[#1A1A28] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Form */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {credential && (
              <div className="rounded-xl bg-[#0D0D15] border border-[#232336] p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F5F5FA]">
                    Chave atual: <code className="text-[#FF8A2B]">{credential.maskedKey}</code>
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      credential.lastTestOk === true
                        ? 'neon-text-green'
                        : credential.lastTestOk === false
                        ? 'neon-text-red'
                        : 'text-[#A1A1B5]'
                    }`}
                  >
                    {credential.lastTestOk === true
                      ? 'Testada OK'
                      : credential.lastTestOk === false
                      ? 'Erro no teste'
                      : 'Salva'}
                  </span>
                </div>

                {credential.realBalanceUsdt !== null && (
                  <div className="text-xs text-[#D8D8E6] tabular-nums">
                    Saldo em stablecoins detectado:{' '}
                    <strong className="text-[#10F5A0]">
                      {formatMoney(credential.realBalanceUsdt, currency, usdToBrl)}
                    </strong>
                  </div>
                )}

                {credential.withdrawWarning && (
                  <div className="rounded-lg bg-[#2B1216] border border-[#FF4D6A]/45 px-2.5 py-2 text-[11px] text-[#FF9BAE] flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Atenção: desative a permissão de SAQUE nesta chave dentro da corretora.</span>
                  </div>
                )}

                {credential.lastTestMsg && (
                  <div className="text-[11px] text-[#A1A1B5]">{credential.lastTestMsg}</div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={testing}
                    onClick={() => void handleTestExisting()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1A1A28] border border-[#2C2C42] hover:border-[#FF6B00]/55 px-3 py-2 text-xs font-semibold text-[#F5F5FA] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-[#10F5A0]" />}
                    <span>Testar agora</span>
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#231015] border border-[#FF4D6A]/35 hover:border-[#FF4D6A] px-3 py-2 text-xs font-semibold text-[#FF9BAE] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Desconectar</span>
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5">
              <div className="text-xs font-semibold text-[#F5F5FA]">
                {credential ? 'Substituir chave salva' : 'Inserir credenciais da corretora'}
              </div>

              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>Apelido (opcional)</span>
                <input
                  type="text"
                  maxLength={48}
                  placeholder={`Ex: Minha ${exchange.name} principal`}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="cyber-input rounded-xl px-3 py-2.5 text-xs text-[#F5F5FA]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>API Key</span>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Cole sua API Key aqui"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="cyber-input rounded-xl px-3 py-2.5 text-xs text-[#F5F5FA]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                <span>API Secret</span>
                <div className="relative">
                  <input
                    type={showSecret ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    spellCheck={false}
                    placeholder="Cole sua Secret Key aqui"
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    className="cyber-input w-full rounded-xl pl-3 pr-9 py-2.5 text-xs text-[#F5F5FA]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    aria-label={showSecret ? 'Ocultar Secret' : 'Mostrar Secret'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6E85] hover:text-[#F5F5FA] cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </label>

              {guide.requiresPassphrase && (
                <label className="flex flex-col gap-1.5 text-xs text-[#A1A1B5]">
                  <span>Passphrase (obrigatória na {exchange.name})</span>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Senha criada junto com a API"
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      className="cyber-input w-full rounded-xl pl-3 pr-9 py-2.5 text-xs text-[#F5F5FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Ocultar Passphrase' : 'Mostrar Passphrase'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6E85] hover:text-[#F5F5FA] cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </label>
              )}

              {feedback && (
                <div
                  className={`rounded-xl px-3 py-2.5 text-xs border ${
                    feedback.type === 'ok'
                      ? 'bg-[#0C2119] border-[#10F5A0]/40 text-[#9CFBD4]'
                      : 'bg-[#261116] border-[#FF4D6A]/40 text-[#FF9BAE]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="cyber-btn-neon rounded-xl py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Criptografando e testando...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Salvar e testar conexão</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#6E6E85] leading-relaxed">
                As chaves são criptografadas com AES-256-GCM no servidor e nunca voltam em texto aberto para o navegador.
              </p>
            </form>
          </div>

          {/* Right: Built-in step-by-step guide */}
          <div className="lg:col-span-6 rounded-2xl bg-[#0A0A12] border border-[#1E1E2E] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#F5F5FA]">Passo a passo na {guide.name}</h3>
              <a
                href={guide.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF8A2B] hover:text-[#FFA45C] whitespace-nowrap"
              >
                <span>Abrir site</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {serverInfo?.publicServerIp && (
              <div className="rounded-xl bg-[#141422] border border-[#282840] px-3 py-2 flex items-center justify-between gap-2">
                <div className="text-[11px] text-[#A1A1B5]">
                  IP do servidor (whitelist):{' '}
                  <strong className="text-[#F5F5FA] tabular-nums">{serverInfo.publicServerIp}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyIp()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF8A2B] hover:text-[#F5F5FA] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedIp ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-semibold text-[#A1A1B5]">Permissões recomendadas:</div>
              <ul className="flex flex-col gap-1">
                {guide.permissions.map((perm) => (
                  <li
                    key={perm}
                    className={`text-xs flex items-center gap-2 ${
                      perm.toUpperCase().includes('NÃO') ? 'text-[#FF9BAE] font-semibold' : 'text-[#D8D8E6]'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>

            <ol className="flex flex-col gap-2 text-xs text-[#C6C6DA] leading-relaxed list-decimal list-inside pt-1 border-t border-[#1A1A2A]">
              {guide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            {guide.note && (
              <div className="rounded-xl bg-[#1A1309] border border-[#FF6B00]/30 px-3 py-2 text-[11px] text-[#FFD0A3] mt-auto">
                {guide.note}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
