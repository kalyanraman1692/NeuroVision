# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| Latest (`main`) | ✅ |
| Older branches | ❌ |

## Reporting a Vulnerability

NeuroVision AI handles sensitive medical data (MRI scans, patient records). We take security vulnerabilities extremely seriously.

**Please do NOT open a public GitHub Issue for security vulnerabilities.**

Instead, report them privately via one of these methods:

1. **GitHub Private Vulnerability Reporting** — Use the [Security tab](../../security/advisories/new) on this repository to submit a private advisory.
2. **Email** — Send details to the maintainer listed in the repository's profile.

### What to Include in Your Report

- A clear description of the vulnerability and its potential impact.
- Steps to reproduce the issue.
- Any relevant logs, screenshots, or proof-of-concept code.
- Your suggested fix (optional but appreciated).

### What to Expect

- **Acknowledgement** within 48 hours of receiving your report.
- **Status update** within 7 days as we assess the severity.
- **Credit** in the release notes if you wish, once the issue is resolved.

## Scope

The following are in scope for security reports:

- Authentication bypass or JWT token forgery
- Unauthorized access to patient MRI data or records
- SQL injection or unsafe database queries
- Insecure file upload leading to remote code execution
- Exposure of encrypted MRI files or encryption keys
- API rate-limit bypass leading to denial of service

## Out of Scope

- Issues on branches other than `main`
- Bugs that do not have a security impact
- Social engineering attacks

Thank you for helping keep NeuroVision AI and the patients it serves safe. 🙏
