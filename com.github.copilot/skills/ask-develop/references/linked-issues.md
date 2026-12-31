# Linked issues

For a plan whose frontmatter names `issues`. The issue owns the request, status, priority, and owner; the plan owns the approach, checklist, and gates.

## Read the status

1. A number is an issue in the repository behind `origin`. An `https://` URL is an issue in the repository or tracker it names. Read it with the tool or connector for that tracker (`gh` for GitHub). Without one, treat the issue as unreachable; do not fetch the URL directly.
2. Note the current UTC time, then load the status fields of every linked issue, not the text:

   ```bash
   gh issue view <number or URL> --json number,title,state,stateReason,updatedAt,labels,blockedBy,subIssuesSummary
   ```

   An older `gh` may reject a field. Drop that field and keep at least `title,state,updatedAt`.
3. Read the body and the new comments only for an issue whose `updatedAt` is later than `issues_seen`, or for every issue when the plan has no `issues_seen`. Compare them with the Destination and with the slices of that issue. Never load the whole backlog.
4. When every issue was read and compared, set `issues_seen` to the time from step 2. When one was unreachable, leave it as it was.

## Act on the difference

Issues are independent: a difference touches only the slices of that issue, and the other slices go on. A slice that names no issue belongs to the whole plan.

| Found | Do |
|---|---|
| No difference, or only a comment, label, or assignee changed | Continue without a question |
| Issue closed while its slices are open | Say so and ask whether those slices are dropped; meanwhile continue with a slice of another issue |
| Every linked issue closed while the plan is open | Say so and ask whether the plan stops |
| Request, scope, or acceptance changed | Show the difference and ask before changing the checklist |
| Issue blocked | Name the blocker and continue with a slice of another issue; with none left, report the plan as blocked |
| Issue unreachable | Say which issue was not checked and continue from the plan |

State the result in one line before continuing: each issue with its status, and the next step.

## Before calling the plan done

Read the status again. The plan is done when every slice has an outcome, even when all issues are already closed. Report which issues the work resolves and leave closing them to the user, or to the pull request when the user wants that.
