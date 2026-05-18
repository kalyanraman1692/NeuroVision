# Contributing to NeuroVision AI

First off, thank you for considering contributing to NeuroVision AI! It's people like you that make NeuroVision a great tool for the medical community.

## Code of Conduct

By participating in this project, you are expected to uphold our [Code of Conduct](CODE_OF_CONDUCT.md).

## How Can I Contribute?

### Reporting Bugs
This section guides you through submitting a bug report for NeuroVision AI.
- Ensure the bug was not already reported by searching on GitHub under [Issues](https://github.com/your-org/neurovision/issues).
- If you're unable to find an open issue addressing the problem, open a new one using the **Bug Report** template.

### Suggesting Enhancements
- Open a new issue using the **Feature Request** template.
- Provide as much detail as possible about the use case and clinical value.

## Pull Requests
1. Fork the repo and create your branch from `main`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes (`pytest`).
5. Make sure your code lints (using `flake8` and `black` for python, `eslint` for Next.js).
6. Issue that pull request!

## Commit Message Convention
We use a structured commit message format to generate our changelogs. Please prefix all your commits with one of the following:

- `feat`: A new feature (e.g., `feat: add WhatsApp notifications`)
- `fix`: A bug fix (e.g., `fix: resolve Pydantic validation error in schemas`)
- `docs`: Documentation only changes
- `refactor`: A code change that neither fixes a bug nor adds a feature
- `test`: Adding missing tests or correcting existing tests
- `chore`: Changes to the build process or auxiliary tools and libraries such as documentation generation

## Local Development Setup
1. Clone the repository.
2. Run `start.bat` on Windows or `start.sh` on macOS/Linux to spin up the backend and frontend automatically.
3. Navigate to `http://localhost:3000`.
