module.exports = {
  "*.ts": ["eslint --fix", "prettier --write"],
  "*.{js,cjs,json,md,yml,yaml}": ["prettier --write"],
};
