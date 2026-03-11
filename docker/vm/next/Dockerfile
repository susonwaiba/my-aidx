FROM dx-node:latest

USER node
WORKDIR /project

RUN npx --yes create-next-app@latest project --tailwind --typescript --eslint --import-alias --app --src-dir --turbopack --empty --use-npm --yes
# RUN chown -R node /usr/local/lib/node_modules
# RUN chown -R node /usr/local/bin
# RUN source ~/.bashrc

# RUN source ~/.bashrc
# RUN /usr/local/go1.24.0/go/bin/go install github.com/isaacphi/mcp-language-server@latest
# RUN npm install -g typescript typescript-language-server
