ARG TRIP2G_IMAGE=ghcr.io/trip2g/trip2g:latest
FROM ${TRIP2G_IMAGE}
RUN apk add --no-cache nodejs unzip
ENV LISTEN_ADDR=0.0.0.0:8080 INTERNAL_LISTEN_ADDR=127.0.0.1:8081 DB_FILE=/data/data.sqlite3 STORAGE_BACKEND=local STORAGE_LOCAL_DIR=/data/storage OWNER_EMAIL=owner@localhost
COPY vault /vault
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/bin/sh", "/entrypoint.sh"]
