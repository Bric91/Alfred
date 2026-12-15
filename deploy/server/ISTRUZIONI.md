# Installazione del server Alfred sul VPS

Tempo richiesto: circa 10 minuti. Tutti i comandi vanno eseguiti sul VPS via SSH.

## 1. DNS

Crea un record **A** per `alfred.bricstudio.it` che punta all'IP pubblico del VPS.
Se usi Cloudflare, il record deve essere "solo DNS" (nuvola grigia, senza proxy).

Verifica dal VPS:

```bash
getent hosts alfred.bricstudio.it
curl -4 -s ifconfig.me; echo
```

I due IP devono coincidere.

## 2. Cartella e file

```bash
sudo mkdir -p /opt/alfred-server && sudo chown $USER: /opt/alfred-server
cd /opt/alfred-server
nano docker-compose.yml     # incolla qui il contenuto del file docker-compose.yml allegato
```

## 3. Porte

Servono queste porte in ingresso:

| Porta | Protocollo | Uso |
|-------|------------|-----|
| 21115 | TCP | test del tipo di NAT |
| 21116 | TCP e UDP | registrazione ID e connessioni |
| 21117 | TCP | relay |

Le porte 21118 e 21119 (client web) restano chiuse perché non le usiamo.

Controlla prima se il firewall `ufw` è attivo:

```bash
sudo ufw status
```

Se risponde `Status: active`, apri le porte:

```bash
sudo ufw allow 21115:21117/tcp
sudo ufw allow 21116/udp
```

Se risponde `inactive`, non attivarlo adesso (rischieresti di chiudere fuori l'SSH).
In ogni caso, se il provider del VPS ha un proprio firewall nel pannello di controllo
(Hetzner, OVH, AWS, ecc.), apri le stesse porte anche lì.

## 4. Avvio

```bash
cd /opt/alfred-server
docker compose up -d
docker compose ps
docker logs alfred-hbbs --tail 20
```

Entrambi i container devono risultare `running`.

## 5. Chiave pubblica

Al primo avvio il server genera la coppia di chiavi in `./data`. Mostra quella pubblica:

```bash
cat /opt/alfred-server/data/id_ed25519.pub; echo
```

È una riga di circa 44 caratteri che termina con `=`. **Copiala e incollala nella chat**:
va integrata nel client Alfred. È una chiave pubblica, quindi non è un segreto.

Il file `data/id_ed25519` (senza `.pub`) è invece la chiave privata: non condividerla
e includi la cartella `data` nei backup del VPS. Se va persa, tutti i client già
distribuiti andranno ricompilati con la nuova chiave.

## Aggiornamenti futuri

```bash
cd /opt/alfred-server && docker compose pull && docker compose up -d
```
