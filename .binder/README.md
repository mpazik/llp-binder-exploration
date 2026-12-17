# Binder configuration for LLP

[config.yaml](config.yaml) sets `docsPath` to [llp/](../llp/), where each
Markdown file maps to one `LLP` record

[llp.yaml](llp.yaml) defines two configuration transactions
— the first creates the fields and record type, the second maps records to files

## Fields and document view

The `llp` view maps the heading to `number` and `title`, then reads
**Type** as `kind`, **Status** as `state` and **Systems** as a list of names

The `related` field is optional and holds references to other `LLP` records
— `preamble: [related]` puts those keys in YAML front matter

## Filename mapping

The `documents` navigation uses `{key}.{suffix}` to preserve the filename
before the Markdown extension

For `0001-trust-model.principles.md`, the key is `0001-trust-model` and
the suffix is `principles`
