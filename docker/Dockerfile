# Battle als kleiner Webserver. Das Spiel besteht nur aus statischen Dateien.
FROM nginx:1.30.9-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY spiel/ /usr/share/nginx/html/
