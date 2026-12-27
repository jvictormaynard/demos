#!/bin/sh
# Starts a clean WordPress with the plugin on and a page that has the form.
set -e
cd "$(dirname "$0")"
docker compose down -v >/dev/null 2>&1 || true
docker compose up -d --quiet-pull
wp() { docker compose exec -T cli wp "$@"; }
until docker compose exec -T cli test -f /var/www/html/wp-config.php; do sleep 1; done
wp core install --url=http://127.0.0.1:5698 --title="Marsh Lane Pottery" --admin_user=owner --admin_password=owner-for-trying --admin_email=owner@example.com --skip-email
wp plugin activate kept-enquiries
wp user create helper helper@example.com --role=author --user_pass=helper-for-trying --porcelain >/dev/null
wp post create --post_type=page --post_status=publish --post_title="Ask us" --post_name=ask --post_content='<!-- wp:kept/enquiry-form /-->' --porcelain > .page
echo ready
