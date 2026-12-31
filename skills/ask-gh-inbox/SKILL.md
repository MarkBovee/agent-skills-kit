---
name: ask-gh-inbox
disable-model-invocation: true
description: "GitHub Inbox: Triages issues, discussions, PRs and releases. Use when checking the GitHub inbox or catching up on repo activity."
execution_tier: standard
delegation_default: owner-only
triggers:
  - github inbox
  - gh inbox
  - triage issues
  - check issues
  - check discussions
  - reply to issue
  - process inbox
  - gh-inbox
---

# ASK GitHub Inbox

Process the current repository's GitHub inbox. Detect the repository from the current
working directory, triage issues, discussions, and PR conversations, apply appropriate
existing issue labels, and assess open PRs and a potential release. Reply where the
action is clear and persist inbox state to the local `.gh-inbox-state.json` file.

All GitHub replies, issue drafts, and report text must be written in English. Preserve
user quotes and proper nouns as written. Never infer repository-specific behavior from
this skill; inspect the repository, its documentation, and its existing GitHub
conversation first.

GitHub replies must use clean Markdown: complete sentences, correct punctuation,
paragraphs separated by blank lines, and new lines for lists or distinct points. Do not
post compressed, run-on, or caveman-style prose to GitHub.

## Evidence-aware communication

Before asking a reporter for more information, apply this policy:

1. Read the complete issue, all comments, linked attachments, relevant fixtures, and recent implementation or release history.
2. Separate evidence already available from the facts still unknown. Do not request an existing dump, log, or reproduction again.
3. Identify the phase: `report → investigation → evidence → implementation → release → verification`.
4. When an implementation or release exists, switch to verification mode. Confirm what changed and ask only for evidence of the remaining integration or real-world gap.
5. Ask for the smallest fresh capture needed, and state what it will verify. Fresh evidence is justified when version, configuration, or hardware state changed.

Example: if existing raw data proves that registers are exposed and a released fix changes their integration mapping, request a fresh integration discovery capture from the new release. Do not restart with a generic diagnostic checklist or request the raw register proof again.

## Flow

### 1. Fetch current state

First resolve the repository without hard-coded owner or name:

```bash
gh repo view --json nameWithOwner
```

**Sync the local checkout** before reading any code for triage, so replies are judged against what shipped, not a stale branch:

```bash
git fetch --tags origin
git status -sb
```

When the default branch is behind its remote, fast-forward it (`git merge --ff-only`). When the tree is dirty, another branch is checked out, or the branch has diverged, do not fast-forward: report it and compare against `origin/<default>` and the latest tag instead. Done when every code reference in the triage comes from a ref at or after the newest remote tag.

**Issues** (sorted by most recently updated first):

```bash
gh issue list --state open --json number,title,updatedAt,comments,labels --limit 50
```

Also fetch the repository's existing labels and their descriptions, the latest published
release and its tag, changes on the default branch since that tag, and open PRs targeting
the default branch. Inspect release conventions and changelog where available. Paginate
or raise limits as needed for the assessment; if access or limits prevent a complete
inventory, state the missing scope rather than treating it as empty. If there is no
published release or tag, say so and assess available history without inventing a baseline.

For each open PR, fetch and paginate its conversation comments, submitted review bodies,
and inline review threads and replies, including stable IDs, authors, timestamps, and
thread roots. Report any inaccessible or incomplete activity; do not treat it as empty.

**Discussions** (number, title, updatedAt, latest comments and replies with author + date):

```bash
OWNER=$(gh repo view --json owner --jq '.owner.login')
NAME=$(gh repo view --json name --jq '.name')
gh api graphql -f owner="$OWNER" -f name="$NAME" -f query='query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { discussions(first: 50, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes { number title updatedAt url comments(last: 20) { totalCount nodes { id createdAt author { login } body replies(first: 20) { totalCount nodes { id createdAt author { login } body } } } } } } } }'
```

Run the snippets in `bash` (`bash -c '...'` from fish or zsh); the `$VAR` handling and quoting below assume bash.

`comments(last: 20)` returns the newest top-level comments; `first` returns the oldest, so a busy discussion would hide its latest post. When `totalCount` exceeds the 20 fetched, page older comments with `comments(last: 20, before: <cursor>)` (request `pageInfo { startCursor hasPreviousPage }`) only if the state diff needs them. GitHub rejects a query that can return more than 500,000 nodes (`MAX_NODE_LIMIT_EXCEEDED`); keep `discussions(first: 50)` × `comments(last: 20)` × `replies(first: 20)` and lower one of the three instead of raising any.

`Discussion.comments` returns only top-level comments; threaded replies hide under each comment's
`replies` connection and do not bump `comments.totalCount`. When scanning, treat reply nodes as
comments (author + body), so a threaded user reply is triaged like any other new comment.

For every item, derive the **activity marker** from what you fetched: the newest `createdAt` among
its comments and replies (`activity_at`) and that comment's author login (`activity_by`). Issues use
the `createdAt` and `author` of the newest entry in `comments`; an issue without comments has no marker.

### 2. Diff against stored state

Read `.gh-inbox-state.json` from the repository root. The file is local, git-ignored
state and must not be committed.

```bash
test -f .gh-inbox-state.json && cat .gh-inbox-state.json || printf '{}\n'
```

Stored entries use key `issue-<n>` or `discussion-<n>`, value JSON:
`{"last_updated_at": "<iso>", "last_comment_count": <int>, "last_activity_at": "<iso>", "last_activity_by": "<login>", "replied_to": <bool>}`.

An item is **new** when a comment or reply is newer than the marker: `activity_at > last_activity_at`.
`last_activity_by` tells you who had the last word. When it is the repository owner (or you), the
user is not waiting for an answer, so report the item as changed but do not draft a reply.
An entry with `pending_triage_ids` must be revisited even if the latest activity is by
the owner or agent; inspect each saved message in its thread before deciding whether it
has already been answered.

`last_comment_count` stays an exact check for issues (`comments.length`). For discussions it is only
comparable while `comments.totalCount` and every fetched `replies.totalCount` fit the query window
(20 top-level comments, 20 replies each); beyond that the count depends on the window, so use the
marker alone and never compare counts.

Items with no stored entry are always new. An entry saved before the marker existed has no
`last_activity_at`: compare `updatedAt` and the count once, then store the marker. When `updatedAt` moved but
no comment or reply is newer than the marker, the item was only edited or reacted to: report it as touched,
do not triage it. If a discussion exceeds the window and `updatedAt` moved with nothing newer in view,
page older comments (see above) or read the thread by hand before calling it touched.

### 3. Triage and reply

For each **new** item, decide:

**Reply directly** (post without asking the repository owner) only when all of these apply:
- The response is factual, low-risk, and supported by repository evidence.
- The response does not promise unapproved work, change product behavior, or make a support commitment.
- The response is a short acknowledgment, clarification, duplicate reference, or confirmation of an already completed action.

**Suggest to the repository owner** (do not post) when:
- The request would change product behavior, scope, or support commitments
- The request is stale, contradicts earlier info, or needs investigation before answering
- The user reports a bug on unsupported/unknown hardware
- Multiple interpretations exist

Draft new issues from discussion feature requests only as suggestions. Create issues only
after explicit approval with `gh issue create`.

**Check the draft against the source** before showing or posting it, for direct replies and suggestions alike. Look up every command, option, parameter name and value, limit, path, and version the reply tells someone to use, in the code of the release that person runs (the newest tag when unknown). A value must fall inside the limits the code enforces, not only look plausible. Fix or remove what does not match; when something cannot be checked, do not post it: suggest the reply and name the unchecked part. For a third-party tool, its official documentation or help output counts as the source. Done when each instruction in the draft has a source that supports it.

Post a direct reply with `gh issue comment <n> --body "<text>"` (for discussions, reply via
`gh api` GraphQL `addDiscussionComment`; REST cannot create discussion comments — POST returns
404). When replying inside a thread, `replyToId` must be the thread's **root** comment: pointing
it at a reply already inside the thread is rejected ("Parent comment is already in a thread,
cannot reply to it"). After posting, mark the item `replied_to: true`.

**PR conversations:** Apply the same evidence and reply criteria to newly observed user
comments and review feedback. Track each conversation or review thread independently,
and read its live messages before replying; skip if the owner or agent already answered
the activity. Reply to an inline review comment in its existing thread using the root
comment ID, not as a new PR comment. For a review body or general conversation, use a
PR conversation comment that identifies the feedback. If the correct target or history
is unclear, suggest a reply and report the blocker instead of posting. Do not approve,
dismiss, or resolve reviews or threads as part of triage.

### 4. Label issues

Assess every fetched open issue, including unchanged issues, against its full context and
the repository's existing label names, descriptions, and usage. Add an existing label
without asking only when its meaning and fit are clear; keep all existing labels and do
not add duplicates or conflicting labels. Do not infer priority, severity, or commitments
without evidence. When no existing label fits, propose a new name, description, and
relevant issues in the report; do not create it or apply an uncertain label without
explicit approval. Report applied labels, suggestions, and any access or update failures.

### 5. Assess PRs and a release

Compare default-branch changes since the latest published release with the project's
release and versioning conventions. Recommend a release and a version or bump only when
the evidence supports it; explain the user-visible changes, relevant issues, and
uncertainties. If there is nothing releasable, say so; if the baseline or evidence is
incomplete, report that rather than guessing.

Inspect each open PR targeting the default branch for its purpose and release relevance,
draft/mergeability status, required reviews, and CI/check status where accessible. For
each release-relevant PR, recommend including it before the release, deferring it, or
investigating it, with reasons and blockers. Distinguish changes already merged from
proposed PR changes, and make the version recommendation conditional if unmerged PRs
would change it. Missing or pending checks, reviews, or mergeability are unknown or
blockers, not passes. Do not claim merge or release readiness from this triage alone.
Never merge a PR, create a release or tag, or change release files without explicit
approval and the repository's required review and release gates.

### 6. Report

Give a compact English summary per item, for example:

```
#123 User report - reply posted; follow-up: investigate
#122 Feature report - no reply needed; existing fix covers it
Discussion 7 Feature request - reply suggested; issue creation needs approval
```

Also list items that changed since the last run but were already replied to, and any
closed issues that were open before. Summarize label actions and proposed labels,
release recommendation or reason to wait, and release-relevant PR recommendations
with their blockers. State inaccessible or truncated scope.

### 7. Persist state

Refresh metadata for items changed by this run before updating state, so label changes
and replies do not appear as new activity on the next run. Advance activity markers only
through messages actually triaged or posted by this run. If the refresh reveals another
user message, leave it beyond the saved marker and report it for the next run; never
skip it by saving the refreshed latest marker. Store those message IDs in the item's
`pending_triage_ids` array, retaining them until actually triaged, even if a later
owner or agent message becomes the latest activity. If a refresh fails, report it and
do not advance that item's markers past the last successfully triaged activity.
Update `.gh-inbox-state.json` with one entry per scanned item:

```bash
python3 - <<'PY'
import json
from pathlib import Path

path = Path(".gh-inbox-state.json")
state = json.loads(path.read_text()) if path.exists() else {}
state.setdefault("issue-<n>", {}).update({
    "last_updated_at": "<iso>",
    "last_comment_count": <int>,
    "last_activity_at": "<iso>",
    "last_activity_by": "<login>",
    "replied_to": <bool>,
})
path.write_text(json.dumps(state, indent=2) + "\n")
PY
```

Use the same shape for discussions. Do this for every scanned item, not just the new
ones. Preserve existing `replied_to: true` values unless a reply was never posted.

For each `pr-<n>`, store a `threads` object keyed by a stable conversation, review, or
inline thread ID. Each entry records `last_activity_at`, `last_activity_id`,
`last_activity_by`, `replied_activity_id` (the user activity answered, or null), and
`pending_activity_ids` (all feedback still needing a decision or reply). Compare new
activity within its own thread, not against the latest comment on the PR. Revisit and
report each pending item even when there is no newer activity; remove its ID only after
it is answered or the owner explicitly decides no reply is needed. If a stored thread
has no `pending_activity_ids` field, inspect its live history to recover unresolved
feedback before treating the pending list as empty.
Preserve unscanned thread entries and record only successfully observed activity; do not
advance a thread after a failed fetch or post. Recheck the live thread before posting to
avoid duplicates, including on a first scan or after a state write failure.

## Use with

- `session-review` when inbox triage surfaces a workflow gap worth filing
- `verification` when repo cleanup follows an inbox pass

## Avoid

- Replying twice to the same thread (check `replied_to` and the live thread before posting)
- Telling a reporter to run a command or value that was not checked against the source
- Fabricating answers about behavior, support, compatibility, or planned work
- Closing, assigning, removing labels from, or otherwise modifying issues without
  explicit approval, except for adding clearly applicable existing labels as above
- Creating labels, merging PRs, or publishing releases without explicit approval
- Guessing when repository metadata, discussion access, local state, or a reply target is unclear — stop and report the blocker
