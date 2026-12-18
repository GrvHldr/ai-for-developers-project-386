// Commit messages must follow Conventional Commits.
// Enforced by the hk pre-commit hook and `make check-commits` in CI.
module.exports = {
  extends: ['@commitlint/config-conventional'],
};
