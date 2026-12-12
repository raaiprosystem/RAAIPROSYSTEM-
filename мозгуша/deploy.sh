#!/bin/sh
set -eu

domain=raaiprosystem-mozgusha.duckdns.org
reference=raaiprosystem.duckdns.org
port=18763
https_port=28443
app=/opt/mozgusha
site=/etc/nginx/sites-enabled/mozgusha.conf
unit=/etc/systemd/system/mozgusha.service
source_root="$1"
release_ip=${2:-}

stage=setup
tmp=$(mktemp -d)
issued=0
live=0
rollback() {
    rc=$?
    if [ "$rc" -ne 0 ]; then
        if [ "$issued" -eq 1 ] && [ "$live" -eq 0 ]; then
            if [ -f "$tmp/nginx.old" ]; then
                sudo -n cp "$tmp/nginx.old" "$nginx_config"
            fi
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
nginx_config=$(systemctl show nginx -p ExecReload --value | sed -n 's/.* -c \([^ ]*\) .*/\1/p')
nginx_config=${nginx_config:-/etc/nginx/nginx.conf}
sudo -n nginx -T -c "$nginx_config" >"$tmp/nginx.active" 2>"$tmp/nginx.log"
if ! awk -v site="$site" '
    $1 == "include" && ($2 == site ";" || $2 == "/etc/nginx/sites-enabled/*;" || $2 == "/etc/nginx/sites-enabled/*.conf;") { found=1 }
    END { exit !found }
' "$tmp/nginx.active"; then
    stage=nginx-include
    sudo -n cat "$nginx_config" >"$tmp/nginx.original"
    awk -v site="$site" '
        { print }
        !found && /^[[:space:]]*http[[:space:]]*\{[[:space:]]*(#.*)?$/ {
            print "    include " site ";"
            found=1
        }
        END { exit !found }
    ' "$tmp/nginx.original" >"$tmp/nginx.new"
fi

stage=stage-files
raw=https://raw.githubusercontent.com/raaiprosystem/RAAIPROSYSTEM-/$source_root/%D0%BC%D0%BE%D0%B7%D0%B3%D1%83%D1%88%D0%B0
set --
if [ -n "$release_ip" ]; then
    set -- --resolve "raw.githubusercontent.com:443:$release_ip"
fi
for file in server.py thonny_messages.py requirements.txt LICENSE-Thonny.txt duckdns_hook.py; do
    stage="release-$file"
    curl "$@" -fsS --max-time 25 "$raw/$file" -o "$tmp/$file"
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
if ! sudo -n test -s "/etc/letsencrypt/live/$domain/fullchain.pem"; then
    sudo -n certbot certonly --manual --preferred-challenges dns -d "$domain" \
        --manual-auth-hook "/usr/bin/python3 $app/duckdns_hook.py auth" \
        --manual-cleanup-hook "/usr/bin/python3 $app/duckdns_hook.py cleanup" \
        --deploy-hook "systemctl reload nginx" \
        --agree-tos --register-unsafely-without-email --non-interactive >"$tmp/certbot.log" 2>&1
fi

stage=https
listeners=$(sudo -n ss -Hlnpt "sport = :$https_port")
if [ -n "$listeners" ] && [ ! -f "$tmp/site.old" ]; then
    stage=port-in-use
    exit 1
fi
cat >"$tmp/site" <<EOF
server {
    listen $https_port ssl;
    server_name $domain;
    ssl_certificate /etc/letsencrypt/live/$domain/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$domain/privkey.pem;
    client_max_body_size 128k;
    location ~ ^/(health|history|analyze)\$ { proxy_pass http://127.0.0.1:$port; }
    location = /projects {
        client_max_body_size 100m;
        proxy_read_timeout 60s;
        proxy_pass http://127.0.0.1:$port;
    }
    location / { return 404; }
}
EOF
sudo -n install -m 644 "$tmp/site" "$site"
issued=1
if [ -f "$tmp/nginx.new" ]; then
    mv "$tmp/nginx.original" "$tmp/nginx.old"
    sudo -n cp "$tmp/nginx.new" "$nginx_config"
fi
sudo -n systemctl reload nginx

stage=final
sleep 2
health=$(curl --noproxy '*' -fsS --max-time 12 --resolve "$domain:$https_port:127.0.0.1" "https://$domain:$https_port/health")
case "$health" in *'"status": "ok"'*) ;; *) exit 1;; esac
live=1
printf 'OK https://%s:%s\n' "$domain" "$https_port"
