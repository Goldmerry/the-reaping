# Security Policy

## Supported versions

Only the latest release gets security fixes. The hosted app at https://goldmerry.github.io/the-reaping/ always runs the latest version.

| Version | Supported |
|---|---|
| 1.1.x | Yes |
| Older than 1.1 | No. Please update. |

## What's in scope

The Reaping runs entirely in your browser. It has no server or accounts, and it collects no data. Setups, saved Games and preferences stay in your browser's storage on your own device.

The main risk is untrusted input: setup files, setup codes, recordings and image links that someone shares with you. Examples of what to report:

- A setup file, code or recording that runs script, breaks out of the page, or reads data it shouldn't.
- An image link or name that injects markup into the page.
- Anything that lets a shared file affect other sites or your other saved data.

Bugs in the story itself (a tribute acting after dying, say) aren't security problems. Please report those as normal [bug reports](https://github.com/Goldmerry/the-reaping/issues/new/choose).

## Reporting a vulnerability

Please report privately, not in a public issue:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.

Include what you found, how to reproduce it (attach the file or code if one is involved), and what an attacker could do with it.

You should get a reply within a week. Once a fix is released, you'll be credited in the release notes unless you'd rather not be.
