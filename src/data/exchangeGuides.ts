import type { ExchangeId } from '../types/arbitrage';

export interface ExchangeGuide {
  id: ExchangeId;
  name: string;
  portalUrl: string;
  portalLabel: string;
  requiresPassphrase: boolean;
  supportsLiveTest: boolean;
  permissions: string[];
  steps: string[];
  note?: string;
}

export const PRIMARY_GUIDE_IDS: ExchangeId[] = [
  'binance',
  'bybit',
  'okx',
  'kucoin',
  'gate',
  'mexc',
  'bitget',
  'htx',
  'kraken',
  'mercadobitcoin',
];

export const EXCHANGE_GUIDES: Record<ExchangeId, ExchangeGuide> = {
  binance: {
    id: 'binance',
    name: 'Binance',
    portalUrl: 'https://www.binance.com/pt-BR/my/settings/api-management',
    portalLabel: 'Gerenciar API na Binance',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Habilitar Leitura (Read)',
      'Habilitar Trading Spot & Margem (opcional)',
      'NÃO habilitar Saques (Withdrawals)',
    ],
    steps: [
      'Acesse sua conta na Binance, clique no ícone do perfil e entre em Gerenciamento de API.',
      'Clique em Criar API, escolha a opção Gerada pelo sistema e dê um apelido (ex.: ARBPULSE).',
      'Confirme a verificação de segurança (2FA / e-mail).',
      'Copie a API Key e a Secret Key imediatamente (a Secret só aparece uma vez).',
      'Em Editar restrições, deixe Saques desativado e, se tiver IP fixo do servidor, restrinja o acesso a ele.',
    ],
    note: 'Atenção: se você habilitar restrição por IP na Binance, informe o IP fixo do servidor exibido acima.',
  },
  bybit: {
    id: 'bybit',
    name: 'Bybit',
    portalUrl: 'https://www.bybit.com/app/user/api-management',
    portalLabel: 'Gerenciar API na Bybit',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Somente leitura ou Leitura e Escrita (Spot)',
      'Conta Unificada (Unified Account) — Leitura',
      'NÃO habilitar Saques (Withdrawals)',
    ],
    steps: [
      'Na Bybit, clique no ícone do perfil e acesse API.',
      'Selecione Criar nova chave → Chaves API geradas pelo sistema.',
      'Escolha Transação de API, nomeie a chave e marque apenas permissões de leitura/Spot.',
      'Deixe qualquer opção de saque ou transferência desmarcada.',
      'Conclua o 2FA e cole a API Key e o API Secret no painel.',
    ],
    note: 'O teste automático consulta o saldo em stablecoins da sua Unified Account (Spot/USDT/USDC).',
  },
  okx: {
    id: 'okx',
    name: 'OKX',
    portalUrl: 'https://www.okx.com/account/my-api',
    portalLabel: 'Gerenciar API na OKX',
    requiresPassphrase: true,
    supportsLiveTest: true,
    permissions: [
      'Leitura (Read)',
      'Negociação / Trade (opcional)',
      'NÃO habilitar Saque (Withdraw)',
    ],
    steps: [
      'Entre na OKX, vá ao ícone de perfil e clique em API.',
      'Clique em Criar chave de API V5 e escolha a finalidade Negociação.',
      'Crie uma Passphrase (senha da API) e anote — ela será obrigatória aqui no painel.',
      'Deixe a permissão de Saque desativada e finalize a validação 2FA.',
      'Cole API Key, Secret Key e Passphrase no formulário ao lado.',
    ],
    note: 'A OKX exige obrigatoriamente a Passphrase criada no momento da geração da chave.',
  },
  kucoin: {
    id: 'kucoin',
    name: 'KuCoin',
    portalUrl: 'https://www.kucoin.com/account/api',
    portalLabel: 'Gerenciar API na KuCoin',
    requiresPassphrase: true,
    supportsLiveTest: true,
    permissions: [
      'General (Leitura)',
      'Spot (opcional)',
      'NÃO habilitar Transfer / Withdraw',
    ],
    steps: [
      'Na KuCoin, acesse Perfil → Gerenciamento de API → Criar API.',
      'Defina um nome e crie a Passphrase da API (guarde essa senha com cuidado).',
      'Marque apenas General (e Spot se desejar), mantendo Transfer/Withdraw desmarcado.',
      'Confirme o código 2FA/e-mail e copie a Key e a Secret exibidas.',
      'Preencha API Key, API Secret e Passphrase no ARBPULSE e clique em Salvar e testar.',
    ],
    note: 'O teste ao vivo consulta sua conta Trade na KuCoin (API versão 2).',
  },
  gate: {
    id: 'gate',
    name: 'Gate.io',
    portalUrl: 'https://www.gate.io/myaccount/api_key_manage',
    portalLabel: 'Gerenciar API na Gate.io',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Spot Trade — Somente Leitura (Read Only)',
      'NÃO habilitar Wallet / Withdraw',
    ],
    steps: [
      'Na Gate.io, acesse Configurações → API Management → Create API Key.',
      'Escolha API v4 Key, dê um rótulo e defina permissão apenas para Spot (Read Only).',
      'Deixe Withdraw e Wallet completamente desabilitados.',
      'Confirme a senha de fundo e o 2FA.',
      'Copie a Key e o Secret e cole no formulário ao lado.',
    ],
  },
  mexc: {
    id: 'mexc',
    name: 'MEXC',
    portalUrl: 'https://www.mexc.com/user/openapi',
    portalLabel: 'Gerenciar API na MEXC',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Visualizar detalhes da conta (Spot)',
      'NÃO habilitar Saque (Withdraw)',
    ],
    steps: [
      'Entre na MEXC, clique no perfil e abra Gerenciamento de API.',
      'Marque Visualizar detalhes da conta em Spot e dê um nome à chave.',
      'Mantenha Saque desmarcado e opcionalmente informe o IP fixo do servidor.',
      'Conclua a verificação de segurança.',
      'Cole Access Key e Secret Key no painel para validar o saldo.',
    ],
  },
  bitget: {
    id: 'bitget',
    name: 'Bitget',
    portalUrl: 'https://www.bitget.com/account/newapi',
    portalLabel: 'Gerenciar API na Bitget',
    requiresPassphrase: true,
    supportsLiveTest: true,
    permissions: [
      'Read-only (Leitura)',
      'Spot Account — Leitura',
      'NÃO habilitar Saque ou Transferência',
    ],
    steps: [
      'Na Bitget, vá em Gerenciamento de API → Criar API Key → Gerada pelo sistema.',
      'Defina uma Passphrase exclusiva para esta chave e anote.',
      'Selecione permissões de leitura (Spot) e mantenha Saques desativados.',
      'Confirme a verificação de segurança e copie API Key e Secret Key.',
      'Informe as três credenciais (Key, Secret e Passphrase) no ARBPULSE.',
    ],
    note: 'A Bitget exige Passphrase obrigatória em todas as chamadas autenticadas.',
  },
  htx: {
    id: 'htx',
    name: 'HTX',
    portalUrl: 'https://www.htx.com/en-us/apikey/',
    portalLabel: 'Gerenciar API na HTX',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Read (Leitura)',
      'NÃO habilitar Withdraw',
    ],
    steps: [
      'Acesse Perfil → API Management na HTX.',
      'Crie uma nova chave com a permissão Read ativada.',
      'Deixe Withdraw desativado e, se quiser, vincule o IP do servidor.',
      'Confirme os códigos de segurança e copie Access Key e Secret Key.',
      'Salve e teste a conexão no painel.',
    ],
    note: 'O teste da HTX valida a autenticação e a leitura da conta principal.',
  },
  kraken: {
    id: 'kraken',
    name: 'Kraken',
    portalUrl: 'https://www.kraken.com/u/security/api',
    portalLabel: 'Gerenciar API na Kraken',
    requiresPassphrase: false,
    supportsLiveTest: true,
    permissions: [
      'Query Funds (Consultar saldos)',
      'NÃO habilitar Withdraw Funds',
    ],
    steps: [
      'Na Kraken, clique no perfil → Security → API → Add key.',
      'Em Funds Permissions, marque apenas Query Funds.',
      'Deixe Withdraw Funds e Deposit Funds desmarcados.',
      'Gere a chave e copie a API Key e a Private Key (em formato Base64).',
      'Cole os dados no ARBPULSE e clique em Salvar e testar.',
    ],
    note: 'A Secret Key (Private Key) da Kraken deve estar no formato Base64 original gerado pela corretora.',
  },
  mercadobitcoin: {
    id: 'mercadobitcoin',
    name: 'Mercado Bitcoin',
    portalUrl: 'https://www.mercadobitcoin.com.br/',
    portalLabel: 'Acessar Mercado Bitcoin',
    requiresPassphrase: false,
    supportsLiveTest: false,
    permissions: [
      'Consulta de saldo / ordens (API v4)',
      'NÃO habilitar permissão de saque ou transferência',
    ],
    steps: [
      'Acesse sua conta no Mercado Bitcoin e vá até Configurações → Chaves de API.',
      'Gere uma credencial da API v4 (ID e Secret) com permissão apenas de leitura/negociação.',
      'Certifique-se de que permissões de saque estejam desabilitadas.',
      'Cole o ID no campo API Key e o Secret no campo API Secret para guardar no cofre criptografado.',
    ],
    note: 'Suas chaves ficam salvas com criptografia AES-256-GCM no servidor. O teste automático ao vivo ainda não está habilitado para o Mercado Bitcoin nesta versão.',
  },
  coinbase: {
    id: 'coinbase',
    name: 'Coinbase',
    portalUrl: 'https://www.coinbase.com/settings/api',
    portalLabel: 'Gerenciar API na Coinbase',
    requiresPassphrase: false,
    supportsLiveTest: false,
    permissions: [
      'View (Leitura)',
      'NÃO habilitar Transfer / Send / Withdraw',
    ],
    steps: [
      'Na Coinbase, acesse Configurações → API e crie uma nova chave.',
      'Selecione apenas permissões de visualização (View).',
      'Nunca marque permissões de envio, saque ou transferência.',
      'Salve as credenciais no cofre criptografado do ARBPULSE.',
    ],
    note: 'Credenciais salvas com criptografia no servidor (sem teste direto ao vivo nesta versão).',
  },
  cryptocom: {
    id: 'cryptocom',
    name: 'Crypto.com',
    portalUrl: 'https://crypto.com/exchange/user/settings/api-management',
    portalLabel: 'Gerenciar API na Crypto.com',
    requiresPassphrase: false,
    supportsLiveTest: false,
    permissions: [
      'Can Read (Leitura)',
      'NÃO habilitar Enable Withdraw',
    ],
    steps: [
      'Na Crypto.com Exchange, vá em Configurações → API Management.',
      'Clique em Create a New API Key e mantenha apenas Can Read ativado.',
      'Deixe Enable Withdraw desmarcado.',
      'Cole a API Key e o Secret Key no formulário para armazenar no cofre.',
    ],
    note: 'Credenciais salvas com criptografia no servidor (sem teste direto ao vivo nesta versão).',
  },
  upbit: {
    id: 'upbit',
    name: 'Upbit',
    portalUrl: 'https://upbit.com/mypage/open_api_management',
    portalLabel: 'Gerenciar API na Upbit',
    requiresPassphrase: false,
    supportsLiveTest: false,
    permissions: [
      'Assets Inquiry (Leitura de saldo)',
      'NÃO habilitar Withdrawal',
    ],
    steps: [
      'Na Upbit, acesse My Page → Open API Management.',
      'Selecione apenas consulta de ativos (Assets Inquiry) e informe o IP do servidor se necessário.',
      'Deixe saque (Withdrawal) desativado.',
      'Cole Access Key e Secret Key no formulário para guardar no cofre.',
    ],
    note: 'Credenciais salvas com criptografia no servidor (sem teste direto ao vivo nesta versão).',
  },
};
