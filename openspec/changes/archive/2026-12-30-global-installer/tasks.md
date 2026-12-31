# Tasks

## 1. Global Installer CLI and Tests

- [x] 1.1 Implement `bin/openspec-aihero.mjs`, `src/paths.mjs`, `src/installer.mjs`, and `src/doctor.mjs` with `install`, `update`, `uninstall`, `doctor`
- [x] 1.2 Add behavioral tests in `test/00-global-installer.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Add the upstream vendor bump and verification script and use its generated pin in doctor; verify with a fixture upstream git repository and a real upstream verification.
- [x] 2.2 Add tests that every vendored file matches the manifest and that install, update, and uninstall leave OpenSpec `openspec-*` skills untouched; add the setup-specific test when setup is introduced, and verify with `npm test`.
- [x] 2.3 Add `doctor --global` and verify with a CLI test inside a repository.
- [x] 2.4 Document the vendor bump procedure and unchanged-skills rule in `README.md` and verify that a bump updates the documented commit.

## 3. Windows Hardening

- [x] 3.1 Resolve USERPROFILE and LOCALAPPDATA on Windows and normalize integrity hashes across CRLF
- [x] 3.2 Add simulated Windows path tests and a CRLF checkout integrity test

## 4. Windows Process Invocation

- [x] 4.1 Move this slice's Windows process invocation into this slice and run the tests
