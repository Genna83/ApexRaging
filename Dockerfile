FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf 'server {\n\
  listen 8080;\n\
  server_name _;\n\
  root /usr/share/nginx/html;\n\
  index index.html;\n\
  gzip on;\n\
  gzip_vary on;\n\
  gzip_min_length 1024;\n\
  gzip_comp_level 6;\n\
  gzip_types text/plain text/css application/javascript application/json application/manifest+json image/svg+xml;\n\
  location = /sw.js {\n\
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    try_files $uri =404;\n\
  }\n\
  location = /manifest.webmanifest {\n\
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    types { application/manifest+json webmanifest; }\n\
    try_files $uri =404;\n\
  }\n\
  location /assets/ {\n\
    add_header Cache-Control "public, max-age=31536000, immutable" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    try_files $uri =404;\n\
  }\n\
  location /textures/ {\n\
    add_header Cache-Control "public, max-age=86400, stale-while-revalidate=604800" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    try_files $uri =404;\n\
  }\n\
  location /icons/ {\n\
    add_header Cache-Control "public, max-age=86400, stale-while-revalidate=604800" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    try_files $uri =404;\n\
  }\n\
  location / {\n\
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;\n\
    add_header X-Content-Type-Options "nosniff" always;\n\
    add_header X-Frame-Options "SAMEORIGIN" always;\n\
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;\n\
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;\n\
    try_files $uri $uri/ /index.html;\n\
  }\n\
}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
