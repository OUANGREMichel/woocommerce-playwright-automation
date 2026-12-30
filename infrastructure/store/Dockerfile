FROM wordpress:7.2.0-php8.4-apache

ARG WOOCOMMERCE_VERSION=11.4.2
ARG WOOCOMMERCE_SHA256=33b13884501c8365cbb413b7071604e2f0fa7e0bf9de7054b567f4e440498a79
ARG STOREFRONT_VERSION=4.6.2
ARG STOREFRONT_SHA256=163b5bf217dad76a823432d8c01598ab3dc3f15cbdd69067b98f5a6ddf05c1c4
ARG WP_CLI_VERSION=3.0.1
ARG WP_CLI_SHA256=9fa301a5a49818abc77f5a0c70656978487cefc53150c1abc3ac2562d733a161

# Pinned and checksum-verified: a rebuilt image always yields the same system under test.
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends unzip; \
    rm -rf /var/lib/apt/lists/*; \
    curl -fsSLo /usr/local/bin/wp "https://github.com/wp-cli/wp-cli/releases/download/v${WP_CLI_VERSION}/wp-cli-${WP_CLI_VERSION}.phar"; \
    curl -fsSLo /tmp/woo.zip "https://downloads.wordpress.org/plugin/woocommerce.${WOOCOMMERCE_VERSION}.zip"; \
    curl -fsSLo /tmp/theme.zip "https://downloads.wordpress.org/theme/storefront.${STOREFRONT_VERSION}.zip"; \
    echo "${WP_CLI_SHA256}  /usr/local/bin/wp" | sha256sum -c -; \
    echo "${WOOCOMMERCE_SHA256}  /tmp/woo.zip" | sha256sum -c -; \
    echo "${STOREFRONT_SHA256}  /tmp/theme.zip" | sha256sum -c -; \
    chmod +x /usr/local/bin/wp; \
    unzip -q /tmp/woo.zip -d /usr/src/wordpress/wp-content/plugins; \
    unzip -q /tmp/theme.zip -d /usr/src/wordpress/wp-content/themes; \
    rm /tmp/woo.zip /tmp/theme.zip; \
    chown -R www-data:www-data /usr/src/wordpress/wp-content

COPY php.ini /usr/local/etc/php/conf.d/zz-store.ini
COPY --chown=www-data:www-data sandbox-gateway /usr/src/wordpress/wp-content/plugins/sandbox-gateway
COPY --chown=www-data:www-data mu-plugins /usr/src/wordpress/wp-content/mu-plugins
COPY provision /opt/provision
RUN chmod +x /opt/provision/entrypoint.sh

ENTRYPOINT ["/opt/provision/entrypoint.sh"]
CMD ["apache2-foreground"]
