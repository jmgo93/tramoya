FROM node:22-slim
WORKDIR /app
COPY dist dist
COPY publico publico
ENV PUERTO=8090 DATOS=/datos
RUN mkdir /datos && chown node /datos
USER node
VOLUME /datos
EXPOSE 8090
CMD ["node","--no-warnings","dist/servidor.mjs"]
