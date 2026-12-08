# Contributing to HSR Optimizer

We'd love your input! We want to make contributing to this project as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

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
If you still see failures, please report an [issue](https://github.com/fribbels/hsr-optimizer/issues/new)!

#### Formatter & Linter

See Instructions at https://github.com/fribbels/hsr-optimizer/pull/1185 for setup

#### Confirm your environment is stable and working

`npm start` from the root directory. In a moment, your default browser should open to the local server and HSR Optimizer will load after a few moments.

## We use [Github Flow](https://docs.github.com/en/get-started/using-github/github-flow), so all code changes happen through pull requests

Pull requests are the best way to propose changes to the codebase. Steps to create a pull request:

1. Fork the hsr-optimizer repo and create your personal branch from `beta`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes.
5. Make sure your code lints with `npm run lint`
6. Issue that pull request!

## Responsive UI changes

Define a feature's labels, values, actions, and edit permissions once for its callers. In Showcase, use the tab's existing `compact` flag when an interaction needs a different presentation. Use a component's CSS Module for wrapping, column placement, and local scrolling. An embedded panel should respond to the width it receives, and a portaled dialog should measure its own content.

When changing card or comparison layouts, check a narrow view and a wide view with the same build. Preserve the build card's export dimensions, the ruler's grade marks, and the alignment between each relic substat and its roll analysis.

## Report bugs using Github's [issues](https://github.com/fribbels/hsr-optimizer/issues)

Report a bug by [opening a new issue](https://github.com/fribbels/hsr-optimizer/issues/new).
Bugs should include reproduction steps, screenshots, and if possible, the metadata to reproduce the issue. Uploading the save file is helpful as well.

## Your first issue & pull request

- Check current issues in the [BACKLOG](https://github.com/users/fribbels/projects/2)
- Priority stack ranking and rough project status can be found in the [PRIORITY BOARD](https://github.com/users/fribbels/projects/2/views/2)
- Find an issue you're interested in and comment on it that it's in progress. Feel free to ping fribbels on the discord server as well to discuss any ambiguities.

After you have forked the repo and switched to the `beta` branch, create your working branch:

```
git checkout -b [feature|fix]/[your-branch-name]
```

## Suggested commit message format

Try to use this format https://gist.github.com/joshbuchea/6f47e86d2510bce28f8e7f42ae84c716 for commit messages for clear history tracking.
