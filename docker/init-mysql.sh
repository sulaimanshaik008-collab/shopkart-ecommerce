#!/bin/sh
set -eu

# Initializes the isolated Docker MySQL database (never shopkart_db on the host)
# using database/schema.sql and all Phase 7 additive migrations in version order.
TARGET_DB="${MYSQL_DATABASE:-shopkart_docker_dev}"

sed "s/shopkart_db/${TARGET_DB}/g" /opt/shopkart/schema.sql | mysql -u root -p"${MYSQL_ROOT_PASSWORD}"

if [ -d /opt/shopkart/migrations ]; then
  for migration in /opt/shopkart/migrations/V007_*.sql; do
    if [ -f "$migration" ]; then
      echo "Applying isolated Docker migration: $migration -> ${TARGET_DB}"
      mysql -u root -p"${MYSQL_ROOT_PASSWORD}" "${TARGET_DB}" < "$migration"
    fi
  done
fi
