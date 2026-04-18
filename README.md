# THA 2026 Revision Hub

This is a static, GitHub Pages friendly version of the Word revision guide:

- Source document: `THA 2026 Revision Guide FINAL UPDATE.docx`
- Main site file: `index.html`
- Extracted content data: `site-data.json`

## Publish On GitHub Pages

1. Push this folder to a GitHub repository.
2. In GitHub, open `Settings` -> `Pages`.
3. Set the source to deploy from the main branch and the repository root.
4. Save, then wait for GitHub Pages to publish the site.

## Rebuild The Content Data

If the Word document changes, regenerate the extracted site data with:

```bash
'/Users/tomharrison/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3' scripts/build_revision_site.py '/Users/tomharrison/Library/CloudStorage/OneDrive-TheEducationAllianceMAT/THA 2026 Revision Guide FINAL UPDATE.docx' site-data.json
```
