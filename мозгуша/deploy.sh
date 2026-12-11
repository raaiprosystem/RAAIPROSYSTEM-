#!/bin/sh
set -eu

domain=raaiprosystem-mozgusha.duckdns.org
reference=raaiprosystem.duckdns.org
port=18763
app=/opt/mozgusha
site=/etc/nginx/sites-enabled/mozgusha.conf
unit=/etc/systemd/system/mozgusha.service
source_root="$1"

stage=setup
tmp=$(mktemp -d)
issued=0
live=0
rollback() {
    rc=$?
    if [ "$rc" -ne 0 ]; then
        if [ "$issued" -eq 1 ] && [ "$live" -eq 0 ]; then
            if [ -f "$tmp/site.old" ]; then
                sudo -n install -m 644 "$tmp/site.old" "$site"
            else
                sudo -n unlink "$site"
            fi
            sudo -n systemctl reload nginx
        fi
        printf 'FAIL %s (%s)\n' "$stage" "$rc"
    fi
    rm -rf -- "$tmp"
    exit "$rc"
}
trap rollback EXIT

stage=DNS
address=$(getent ahostsv4 "$domain" | awk 'NR == 1 {print $1}')
expected=$(getent ahostsv4 "$reference" | awk 'NR == 1 {print $1}')
if [ -z "$address" ] || [ "$address" != "$expected" ]; then
    printf 'DNS %s; expected %s\n' "$address" "$expected"
    exit 1
fi

stage=privileges
sudo -n true
stage=nginx
sudo -n systemctl is-active --quiet nginx
sudo -n nginx -T 2>/dev/null | awk '
    /^[[:space:]]*include[[:space:]]+\/etc\/nginx\/sites-enabled\/\*;/ { found=1 }
    END { exit !found }
'

stage=stage-files
raw=https://raw.githubusercontent.com/raaiprosystem/RAAIPROSYSTEM-/$source_root/%D0%BC%D0%BE%D0%B7%D0%B3%D1%83%D1%88%D0%B0
for file in server.py thonny_messages.py requirements.txt LICENSE-Thonny.txt duckdns_hook.py; do
    stage="release-$file"
    curl -fsS --max-time 25 "$raw/$file" -o "$tmp/$file"
done

stage=python-environment
sudo -n install -d -m 755 "$app"
sudo -n install -m 644 "$tmp/server.py" "$tmp/thonny_messages.py" "$tmp/requirements.txt" "$tmp/LICENSE-Thonny.txt" "$tmp/duckdns_hook.py" "$app"
if [ ! -x "$app/venv/bin/pip" ]; then
    sudo -n python3 -m venv "$app/venv" >"$tmp/venv.log" 2>&1 || {
        sudo -n apt-get install -y python3-venv >"$tmp/apt-venv.log" 2>&1
        sudo -n python3 -m venv "$app/venv" >"$tmp/venv.log" 2>&1
    }
fi
sudo -n "$app/venv/bin/python" -m pip --disable-pip-version-check install -q -r "$app/requirements.txt" >"$tmp/pip.log" 2>&1

stage=service
getent passwd mozgusha >/dev/null || sudo -n useradd --system --no-create-home --shell /usr/sbin/nologin mozgusha
cat >"$tmp/service" <<EOF
[Unit]
Description=Mozgusha Python analysis for Code School
After=network.target

[Service]
User=mozgusha
Group=mozgusha
WorkingDirectory=$app
StateDirectory=mozgusha
StateDirectoryMode=0700
ExecStart=$app/venv/bin/python $app/server.py --database /var/lib/mozgusha/history.sqlite3 serve --port $port
Restart=on-failure
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
NoNewPrivileges=yes
IPAddressDeny=any
IPAddressAllow=localhost
MemoryMax=512M
TasksMax=48

[Install]
WantedBy=multi-user.target
EOF
sudo -n install -m 644 "$tmp/service" "$unit"
sudo -n systemctl daemon-reload
sudo -n systemctl enable mozgusha.service >"$tmp/systemd.log" 2>&1
sudo -n systemctl restart mozgusha.service

stage=certificate
if ! command -v certbot >/dev/null; then
    sudo -n apt-get install -y certbot >"$tmp/apt-certbot.log" 2>&1
fi
if sudo -n test -f "$site"; then sudo -n cat "$site" >"$tmp/site.old"; fi
cat >"$tmp/http" <<EOF
server {
    listen 80;
    server_name $domain;
    location / { return 301 https://\$host\$request_uri; }
}
EOF
if ! sudo -n test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
    sudo -n certbot certonly --manual --preferred-challenges dns -d "$domain" \
        --manual-auth-hook "/usr/bin/python3 $app/duckdns_hook.py auth" \
        --manual-cleanup-hook "/usr/bin/python3 $app/duckdns_hook.py cleanup" \
        --deploy-hook "systemctl reload nginx" \
        --agree-tos --register-unsafely-without-email --non-interactive >"$tmp/certbot.log" 2>&1
fi

stage=https
cp "$tmp/http" "$tmp/site"
cat >>"$tmp/site" <<EOF
server {
    listen 443 ssl;
EOF
sudo -n nginx -T 2>/dev/null | awk '
    $1 == "listen" && $2 ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+:443;?$/ {
        sub(/;$/, "", $2)
        if ($2 != "0.0.0.0:443" && !seen[$2]++) print "    listen " $2 " ssl;"
    }
' >>"$tmp/site"
cat >>"$tmp/site" <<EOF
    server_name $domain;
    ssl_certificate /etc/letsencrypt/live/$domain/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$domain/privkey.pem;
    client_max_body_size 128k;
    location ~ ^/(health|history|analyze)\$ { proxy_pass http://127.0.0.1:$port; }
    location / { return 404; }
}
EOF
sudo -n install -m 644 "$tmp/site" "$site"
issued=1
sudo -n systemctl reload nginx

stage=final
sleep 2
if ! health=$(curl --noproxy '*' -fsS --max-time 12 --resolve "$domain:443:127.0.0.1" "https://$domain/health"); then
    expected=$(sudo -n openssl x509 -in "/etc/letsencrypt/live/$domain/fullchain.pem" -noout -subject 2>/dev/null)
    observed=$(openssl s_client -connect 127.0.0.1:443 -servername "$domain" </dev/null 2>/dev/null | openssl x509 -noout -subject 2>/dev/null)
    workers=$(sudo -n ss -Hlnpt '( sport = :443 )' | awk '{print $4, $NF}' | sed -E 's/,pid=[0-9]+,fd=[0-9]+//g' | sort -u)
    printf 'TLS file %s\nTLS peer %s\nTLS listeners %s\n' "$expected" "$observed" "$workers"
    exit 1
fi
case "$health" in *'"status": "ok"'*) ;; *) exit 1;; esac
live=1
printf 'OK https://%s\n' "$domain"
