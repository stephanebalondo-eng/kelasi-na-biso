FROM php:8.3-cli-alpine

RUN apk add --no-cache oniguruma sqlite-libs \
    && apk add --no-cache --virtual .build-deps $PHPIZE_DEPS oniguruma-dev sqlite-dev \
    && docker-php-ext-install mbstring pdo_sqlite \
    && apk del .build-deps

WORKDIR /app
COPY server/ /app/server/
RUN mkdir -p /var/data /var/empty

ENV APP_ENV=production
ENV KELASI_DATA_DIR=/var/data

EXPOSE 10000
CMD ["sh", "-c", "php -S 0.0.0.0:${PORT:-10000} -t /var/empty /app/server/router.php"]
