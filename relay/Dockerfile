# No npm dependencies: the relay uses only Node's built-in modules.
FROM apify/actor-node:22

COPY --chown=myuser:myuser package.json ./
COPY --chown=myuser:myuser src ./src

CMD ["npm", "start", "--silent"]
