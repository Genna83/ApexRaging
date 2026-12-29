FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf 'server {\n  listen 8080;\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  location = /sw.js {\n    add_header Cache-Control "no-cache, no-store, must-revalidate";\n    try_files $uri =404;\n  }\n  location = /manifest.webmanifest {\n    add_header Cache-Control "no-cache, no-store, must-revalidate";\n    types { application/manifest+json webmanifest; }\n    try_files $uri =404;\n  }\n  location /assets/ {\n    add_header Cache-Control "public, max-age=31536000, immutable";\n    try_files $uri =404;\n  }\n  location / {\n    add_header Cache-Control "no-cache, no-store, must-revalidate";\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
