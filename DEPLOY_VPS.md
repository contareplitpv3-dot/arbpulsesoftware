# Subindo o ARBPULSE na sua VPS hoje (Passo a Passo)

Guia rápido para colocar o ARBPULSE no ar em **Ubuntu 22.04 / 24.04** com banco persistente SQLite, criptografia **AES-256-GCM** das chaves das corretoras, HTTPS automático e stream ao vivo sem travar.

---

## 1. Requisitos mínimos da VPS
- Ubuntu 22.04 ou 24.04
- 1 vCPU · 1–2 GB RAM · 20 GB SSD
- IP fixo (útil para seus clientes autorizarem na corretora)
- Domínio apontado (registro `A`) para o IP da VPS

---

## 2. Enviar os arquivos para a VPS
No servidor, crie a pasta `/opt/arbpulse` e suba o código (via `git clone`, SFTP ou `scp`).

```bash
sudo mkdir -p /opt/arbpulse
sudo chown -R $USER:$USER /opt/arbpulse
cd /opt/arbpulse
```

---

## 3. Gerar as chaves obrigatórias do `.env`
**Muito importante:** nunca suba sem definir `SESSION_SECRET` e `CREDENTIALS_ENCRYPTION_KEY`. Sem elas, as chaves das corretoras dos clientes deixam de abrir após reiniciar o servidor.

```bash
cp .env.example .env
echo "SESSION_SECRET=$(openssl rand -hex 32)"
echo "CREDENTIALS_ENCRYPTION_KEY=$(openssl rand -hex 32)"
curl -s https://api.ipify.org; echo
```

Abra o `.env` (`nano .env`) e preencha:
```env
NODE_ENV=production
PORT=3000
DATABASE_PATH=./data/arbpulse.sqlite
PUBLIC_SERVER_IP=SEU_IP_FIXO_AQUI
SESSION_SECRET=cole_o_primeiro_hash_aqui
CREDENTIALS_ENCRYPTION_KEY=cole_o_segundo_hash_aqui
```

Proteja o arquivo:
```bash
chmod 600 .env
```

---

## 4. Escolher como rodar (Docker OU PM2)

### Opção A — Docker (mais simples)
```bash
docker compose up -d --build
docker compose logs -f arbpulse
```
Seu banco SQLite ficará salvo em `./data/arbpulse.sqlite` (não apaga quando atualizar o container).

### Opção B — Direto no servidor com Node 22 + PM2
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g pm2

npm install
npm run build:vps
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Teste se subiu localmente:
```bash
curl http://127.0.0.1:3000/api/health
```
Deve retornar `{"ok":true,...}`.

---

## 5. Configurar domínio + HTTPS grátis (Nginx + Certbot)
```bash
sudo apt-get update && sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo cp nginx.arbpulse.conf.example /etc/nginx/sites-available/arbpulse
sudo nano /etc/nginx/sites-available/arbpulse  # troque SEU_DOMINIO.COM
sudo ln -s /etc/nginx/sites-available/arbpulse /etc/nginx/sites-enabled/arbpulse
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d SEU_DOMINIO.COM -d www.SEU_DOMINIO.COM
```

---

## 6. Backup rápido do banco
Todo cadastro de usuário e credenciais criptografadas fica em **`/opt/arbpulse/data/arbpulse.sqlite`**.
Faça backup diário da pasta `data/` **e** guarde uma cópia segura do seu `.env` fora do servidor (perder `CREDENTIALS_ENCRYPTION_KEY` impede descriptografar chaves antigas).

```bash
cp /opt/arbpulse/data/arbpulse.sqlite /root/backup-arbpulse-$(date +%F).sqlite
```

---

## Checklist final antes de ligar o tráfego
- [ ] `https://SEU_DOMINIO.COM` abre a Home com cadeado SSL ativo
- [ ] Aviso "defina CREDENTIALS_ENCRYPTION_KEY" **não** aparece mais na aba Corretoras
- [ ] IP fixo aparece no Manual e no modal "Conectar API" para o cliente copiar
- [ ] Cadastro + login + recarregar página funcionam normalmente
- [ ] `curl https://SEU_DOMINIO.COM/api/health` responde `ok: true`
- [ ] Stream do Scanner atualiza a cada 1 segundo atrás do Nginx (`proxy_buffering off;`)
