FROM oven/bun:1

RUN apt update -y && apt install -y wget net-tools vim

RUN mkdir -p /project && chown -R node /project && chmod g+s /project

RUN wget https://go.dev/dl/go1.24.0.linux-amd64.tar.gz
RUN mkdir -p /usr/local/go1.24.0
RUN tar -C /usr/local/go1.24.0 -xzf go1.24.0.linux-amd64.tar.gz
