# The website, served by Caddy. Only what a visitor needs is copied (see .dockerignore).
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html 404.html index.md llms.txt robots.txt sitemap.xml favicon.ico style.css app.js /srv/
COPY assets /srv/assets
COPY fonts /srv/fonts
COPY press /srv/press
