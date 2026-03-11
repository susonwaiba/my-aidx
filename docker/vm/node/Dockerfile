FROM node:lts

RUN apt update -y && apt install -y wget net-tools vim

RUN mkdir -p /project && chown -R node:node /project && chmod g+s /project
RUN mkdir -p /home/node/.npm && chown -R node:node /home/node/.npm && chmod g+s /home/node/.npm

RUN wget https://go.dev/dl/go1.24.0.linux-amd64.tar.gz
RUN mkdir -p /usr/local/go1.24.0
RUN tar -C /usr/local/go1.24.0 -xzf go1.24.0.linux-amd64.tar.gz

RUN echo 'export PATH="$PATH:/usr/local/go1.24.0/go/bin"' >> /home/node/.bashrc
RUN echo 'export PATH="$PATH:/home/node/go/bin"' >> /home/node/.bashrc

RUN chown -R node:node /usr/local/lib/node_modules
RUN chown -R node:node /usr/local/bin

USER node
WORKDIR /project

# Node ts lsp
RUN /usr/local/go1.24.0/go/bin/go install github.com/isaacphi/mcp-language-server@latest
RUN npm install -g typescript typescript-language-server
