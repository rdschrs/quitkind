FROM node:22-alpine AS build

WORKDIR /app

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

COPY package*.json ./
RUN npm ci

RUN test -n "$VITE_API_URL"

COPY . .
RUN npm run build

FROM nginx:1.29-alpine

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
EXPOSE 80
