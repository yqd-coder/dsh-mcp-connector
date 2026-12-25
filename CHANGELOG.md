# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-25

### Added

- Initial release.
- Host half reconciles the volatile `servers` configuration with the built-in
  MCP manager (register, remove, rebuild on change).
- Settings page under Plugins: server list, add/edit form with name / URL /
  token, enable and disable switches, removal.
- Optional bearer token stored as a DSH credential
  (`MCP_<SERVER>_TOKEN`) and referenced from the manager registration as
  `Bearer ${credential:...}`; token may be empty.
- English and Simplified Chinese locales.
