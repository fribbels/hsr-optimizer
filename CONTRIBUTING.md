# Contributing to HSR Optimizer

We'd love your input! We want to make contributing to this project as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Open an issue before writing code

Please [open a GitHub issue](https://github.com/fribbels/hsr-optimizer/issues/new/choose) to report a bug or suggest a feature.
If there's already an issue, add your findings there. For bugs, include steps to reproduce the problem, what you expected, and what happened.

Please wait for a maintainer to verify the bug or confirm the proposed change before writing code.
Anyone can open an issue. We automatically close pull requests from unvouched contributors.

## Communication via discord

We use the #dev channel on discord https://discord.gg/fribbels for communication/questions. Responses on discord will generally be faster than Issues or comments.

## Setup

#### Install NodeJS & NPM

Currently, the best balance between legacy dependencies and future direction is `node v26.1.0` - if this changes, it will be reflected in the `.nvmrc` file in the root directory.
We suggest using a Node version manager such as [NVM](https://github.com/nvm-sh/nvm) or [FNM](https://github.com/Schniz/fnm) to quickly switch between this project and any other node/js project you are working in.

#### Clone the repository

```
git clone --filter=blob:none https://github.com/fribbels/hsr-optimizer.git
```

`--filter=blob:none` skips old asset versions, cutting the download from over 1 GB to around 320 MB. You still get the full commit history and all branches; old file contents download on demand.

#### Install project dependencies

`npm install`
If you see install failures due to depedency graph failures, try:
`npm install --legacy-peer-deps`
If you still see failures, please report an [issue](https://github.com/fribbels/hsr-optimizer/issues/new/choose)!

#### Formatter & Linter

See Instructions at https://github.com/fribbels/hsr-optimizer/pull/1185 for setup

#### Confirm your environment is stable and working

`npm start` from the root directory. In a moment, your default browser should open to the local server and HSR Optimizer will load after a few moments.

## Opening a pull request as a vouched contributor

1. Fork the hsr-optimizer repo and create your personal branch from `beta`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes.
5. Make sure your code lints with `npm run lint`
6. Open your pull request and link the issue a maintainer confirmed.

## Report bugs using Github's [issues](https://github.com/fribbels/hsr-optimizer/issues)

Report a bug by [opening a new issue](https://github.com/fribbels/hsr-optimizer/issues/new/choose).
Bugs should include reproduction steps, screenshots, and if possible, the metadata to reproduce the issue. Uploading the save file is helpful as well.

## Your first issue & pull request

- Check current issues in the [BACKLOG](https://github.com/users/fribbels/projects/2)
- Priority stack ranking and rough project status can be found in the [PRIORITY BOARD](https://github.com/users/fribbels/projects/2/views/2)
- If you're interested in working on a confirmed issue, discuss your approach there before starting. You can also ask questions in the Discord #dev channel.

If you're vouched, fork the repo, switch to the `beta` branch, and create your working branch:

```
git checkout -b [feature|fix]/[your-branch-name]
```

## Suggested commit message format

Try to use this format https://gist.github.com/joshbuchea/6f47e86d2510bce28f8e7f42ae84c716 for commit messages for clear history tracking.
