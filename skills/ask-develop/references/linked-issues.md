# Linked issues

For a plan whose frontmatter names `issues`. The issue owns the request, status, priority, and owner; the plan owns the approach, checklist, and gates.

## Read the status

1. A number is an issue in the repository behind `origin`. An `https://` URL is an issue in the repository or tracker it names. Read it with the tool or connector for that tracker (`gh` for GitHub). Without one, treat the issue as unreachable; do not fetch the URL directly.
2. Note the current UTC time, then load the status fields of every linked issue, not the text:

   ```bash
   gh issue view <number> -R "$(git remote get-url origin)" --json number,title,state,stateReason,updatedAt,labels,blockedBy,subIssuesSummary
   ```

   Keep `-R` for a number: in a fork `gh` may otherwise pick the upstream repository. For a URL, pass the URL and leave `-R` out.

   An older `gh` may reject a field. Drop that field and keep at least `title,state,updatedAt`.
3. Read the body and the new comments only for an issue whose `updatedAt` is later than `issues_seen`, or for every issue when the plan has no `issues_seen`. Compare them with the Destination and with the slices of that issue. Never load the whole backlog.
4. Set `issues_seen` to the time from step 2 only when every issue was read and every changed request is settled: the plan was updated, or the user declined the change. While an issue is unreachable or a question about a change is open, leave it as it was, so the next session finds the change again.

## Act on the difference

Issues are independent: a difference touches only the slices of that issue, and the other slices go on. A slice that names no issue belongs to the whole plan.

| Found | Do |
|---|---|
| No difference, or only a label, an assignee, or a comment that leaves the request as it was | Continue without a question |
| Request, scope, or acceptance changed, in the text or in a comment | Show the difference and ask before changing the checklist |
| Issue closed while a slice of it is open | Say so and ask whether that slice is dropped; meanwhile continue with a slice of another open issue, and with none left ask whether the plan stops |
| Issue closed and its slices are all done | Continue; nothing to ask |
| Issue reopened while its slices are done | Read why and ask whether the plan needs a new slice |
| Issue blocked | Name the blocker and continue with a slice of another issue; with none left, report the plan as blocked |
| Issue unreachable | Say which issue was not checked and continue from the plan |

State the result in one line before continuing: each issue with its status, and the next step.

## Before calling the plan done

Read the status again. The plan is done when every slice has an outcome, even when all issues are already closed. Report which issues the work resolves and leave closing them to the user, or to the pull request when the user wants that.
