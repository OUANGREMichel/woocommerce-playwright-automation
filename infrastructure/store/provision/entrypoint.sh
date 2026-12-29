#!/usr/bin/env bash
# Installs and seeds the store, then hands over to Apache. Safe to re-run on an existing volume.
set -euo pipefail

rm -f /tmp/store-ready
cd /var/www/html

# The official entrypoint copies WordPress and writes wp-config.php only when asked to run Apache,
# so it is invoked with a harmless Apache command first.
docker-entrypoint.sh apache2 -v >/dev/null

wp() { runuser -u www-data -- env HOME=/tmp php -d memory_limit=512M /usr/local/bin/wp --path=/var/www/html "$@"; }

if ! wp core is-installed 2>/dev/null; then
  wp core install --url="$STORE_URL" --title="Northwind Outfitters" \
    --admin_user="$ADMIN_USER" --admin_password="$ADMIN_PASSWORD" \
    --admin_email="admin@store.test" --skip-email
  wp rewrite structure '/%postname%/'
  wp theme activate storefront
  wp plugin activate woocommerce sandbox-gateway
fi

wp eval-file /opt/provision/seed.php
wp rewrite flush --hard
touch /tmp/store-ready
echo "Store ready at $STORE_URL"

exec docker-entrypoint.sh "$@"
