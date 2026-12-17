# Exploring Linked Literate Programming with Binder

[Expo’s code review CLI](https://github.com/expo/code-review-cli) uses
[Linked Literate Programming](https://github.com/ccheever/llp) (LLP) to document
its design in [Markdown files](llp/)

This fork adapts those documents so readers can browse them in the LLP Explorer,
agents can query selected fields and authors can edit the same files in Markdown

The [CI adoption guide (LLP 0009)](llp/0009-adoption-templates-and-ci-workflows.guide.md)
lists three related documents — **which documents link to the guide?**

![The Explorer shows three incoming-only links and three mutual links for LLP 0009](screenshots/connections.png)

Six active documents list the guide under **Related**, including three
that the guide itself doesn’t list

To make those relationships queryable, this fork replaces Expo’s clickable
**Related** links with document keys in YAML front matter

## What is Binder?

[Binder](https://github.com/mpazik/Binder) is a local-first database that
syncs structured records with Markdown files

You can work with the same records through the CLI, HTTP API and MCP or
edit the Markdown files with Language Server Protocol (LSP) support

## How Binder can model LLP

Each Markdown file in `llp/` represents one `LLP` record

The [schema](.binder/llp.yaml) defines the fields — `state` holds one of the
allowed statuses, `systems` lists names and `related` links to other LLPs

A template maps these fields to Markdown so edits sync in both directions

### How Markdown becomes queryable

```markdown
**Type:** Guide
**Status:** Draft
**Systems:** Templates, CI, Security
```

```markdown
**Type:** {kind}
**Status:** {state}
**Systems:** {systems}
```

Binder reads `Draft` as the value of `state` and `CI` as one of three values
in `systems`, so this query finds the guide

```sh
binder search systems=CI state=Draft -f 'number,title'
```

<details>
<summary>How Binder links related documents</summary>

The guide lists three document keys in its YAML front matter

```yaml
related:
  - 0001-trust-model
  - 0006-config-schema-loading-routing
  - 0007-cli-commands-and-ci
```

The schema defines `related` as a list of references to other LLPs

```yaml
- key: related
  type: Field
  name: Related LLPs
  dataType: relation
  allowMultiple: true
  range: [LLP]
```

That lets you query the titles and statuses of related documents without
copying those values into the guide

</details>

## What Binder enables

### Explore design documents in a custom interface

The [LLP Explorer](.binder/explorer/) uses Binder’s HTTP API directly,
with no custom backend or importer

Filter by system, type or status, browse the timeline and follow links in
both directions

<details>
<summary>See the full document view for the review engine</summary>

![LLP 0002 open beside the other Engine documents, with a link to LLP 0005 in the text](screenshots/reader.png)

</details>

### Give agents structured context

One query returns the number, title and status of LLP 0009 and its three
related documents without sending the agent four full documents

![Binder returns the draft guide and the titles and statuses of LLPs 0001, 0006 and 0007](screenshots/agent-query.png)

### Edit Markdown with autocomplete and navigation

In Neovim, choose **Author Feedback on Findings** from Binder’s suggestions
to insert `0011-author-feedback` under `related:`

Save the file and the same query returns a fourth related document

Use **Go to Definition** on the key to open the linked Markdown file

![Neovim completing a fourth reference by title in a test copy of LLP 0009](screenshots/completion.png)

### Catch invalid statuses and broken references

**For authors**, Binder’s language server flags the misspelled key
`0011-author-feedbak` and the invalid status `Approved` before you save

![Neovim underlines 0011-author-feedbak on line 3 and Approved on line 12 in LLP 0009](screenshots/validation.png)

**For agents**, `binder update` rejects either value and exits with code
`1` without changing the record or the Markdown file

## Current limitations

- **Markdown links** — To keep **Related** links clickable, Binder needs
  to read and update them in Expo’s original Markdown format
- **Formatting** — Binder can reformat unrelated text on sync, adding noise
  to Git diffs
- **Code references** — The Explorer follows only **Related** entries
  — an index of `@ref` comments would let readers find the code and
  templates that refer to a specific design section

<details>
<summary>What changed in the Markdown and why</summary>

The [LLP metadata header](https://github.com/ccheever/llp/blob/main/llp/0000-linked-literate-programming.explainer.md#metadata-header)
uses plain Markdown — compare [Expo’s guide](https://github.com/expo/code-review-cli/blob/bf66ad8044ee2d6d3a2964282fdd7a775a1f871f/llp/0009-adoption-templates-and-ci-workflows.guide.md)
with [the adapted guide](llp/0009-adoption-templates-and-ci-workflows.guide.md)

Document keys worked for both initial sync and later edits with Binder 0.4.2
— three alternatives failed in testing

- **Markdown links** — A nested template used the guide’s suffix for a link
  to 0001, producing `.guide.md` instead of `.principles.md`
  — one edit also changed the target’s stored suffix
- **Document numbers** — Adding 0004 tried to create a duplicate record
- **Both formats** — Keeping the Markdown list alongside YAML keys produced
  conflicting values for `related`

Binder reformatted all 14 files during conversion
— preserving the content required three manual changes

- Separate `Role: Root` from the date in 0000 with a blank line
- Convert reference-style links in 0005 and 0012 to inline links
- Use quotation marks inside a nested backtick example in 0005

All 70 directed relationships, 128 headings and 310 other Markdown links
matched the upstream revision after conversion

In a fresh checkout, sync created 14 records without changing the adapted
files and a second sync reported no changes

</details>

<details>
<summary>Validation, editor and query limits</summary>

- **Filenames** — Binder accepts any single word for **Type**
  — use `./ref-check` to check it against the filename suffix
- **Validation** — Both `binder update` and `binder docs sync llp` rejected
  the status `Approved` and the missing reference `0011-author-feedbak`,
  but `binder docs lint llp` missed both errors
- **Editor** — Neovim offered titles under `related:` but no completions
  for inline status values
- **Explorer** — The Explorer computes incoming links from one page of up
  to 100 LLP records
- **CLI** — Filtering a relation and selecting fields on it in the same
  query failed with `Cannot use 'in' operator to search for 'number'`

  ```sh
  binder search systems=CI -f 'number,related[state=Draft](number,title)' --format yaml
  ```

</details>

## Install and run locally

Start with a fresh checkout of this fork, Node.js 22.12 or later and [Bun](https://bun.sh/)

From the repository root, install Binder, import the schema once and sync the Markdown files

```sh
npm install -g @binder.do/cli@0.4.3
binder tx import .binder/llp.yaml
binder docs sync llp
```

Build the Explorer and start Binder’s HTTP server

```sh
(cd .binder/explorer && bun install --frozen-lockfile --ignore-scripts && bun run build)
binder http
```

Open [LLP 0009 in the Explorer](http://127.0.0.1:4000/?system=CI&doc=0009&links)
and compare the three incoming-only links with the three mutual links

Select **Document** to read the guide or **Details → Copy Binder query**
to get the command for the current document

<details>
<summary>Query the same documents from the CLI</summary>

In another terminal, run these commands from the repository root

Find the draft about CI and expand its three outgoing links

```sh
binder search systems=CI state=Draft -f 'key,title,related(number,title,state)' --format yaml
```

Find the six active documents that list the guide

```sh
binder search related=0009-adoption-templates-and-ci-workflows -f 'number,title,state' --format yaml
```

Read selected fields or the full body of the guide

```sh
binder read '0009-adoption-templates-and-ci-workflows' -f 'number,title,state,related(number,title,state)' --format yaml
binder read 0009-adoption-templates-and-ci-workflows -f body --format yaml
```

</details>

<details>
<summary>Try navigation, validation and completion in Neovim</summary>

From the repository root, open the guide in Neovim with Binder’s language
server attached for this session

```sh
nvim -u NONE -i NONE llp/0009-adoption-templates-and-ci-workflows.guide.md \
  -c 'lua vim.diagnostic.config({virtual_text={source=true}})' \
  -c 'lua vim.lsp.start({name="binder", cmd={"binder", "lsp"}, root_dir=vim.fn.getcwd()})'
```

To follow a reference, place the cursor on `0001-trust-model` under
`related:` and run `:lua vim.lsp.buf.definition()`

Press Ctrl-O to return to the guide

### Check both errors

1. Change **Status** from `Draft` to `Approved`
2. Insert `- 0011-author-feedbak` as the first item under `related:` with
   the same indentation as the other entries
3. Check that Neovim reports both errors, then undo both changes without saving

To test the same errors through the CLI, run each command separately
from the repository root in another terminal

```sh
binder update 0009-adoption-templates-and-ci-workflows state=Approved
binder update 0009-adoption-templates-and-ci-workflows related+=0011-author-feedbak
```

Expect exit code `1` and no change to the guide after each command

### Complete a valid reference

In Neovim, add a new line below the last `related:` entry with the same indentation

Type a hyphen and a space, press Ctrl-X then Ctrl-O in insert mode and
choose **Author Feedback on Findings**

Save the file and repeat the `binder read` query with
`related(number,title,state)` to see the fourth relationship, then refresh
the Explorer

If you edit without the language server, run `binder docs sync llp` before
querying again

Sync can rewrite files, so review the diff before committing

</details>

[Binder configuration](.binder/README.md) ·
[Expo’s original README](https://github.com/expo/code-review-cli/blob/bf66ad8044ee2d6d3a2964282fdd7a775a1f871f/README.md)
