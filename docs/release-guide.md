# Release guide

## Before release

- [ ] `npm test` passes.
- [ ] `npm run test:e2e` passes.
- [ ] `python -m pytest` passes in `server/`.
- [ ] `npm run example` prints the output in `examples/README.md`.
- [ ] If a planning model changed: `npm run bench` and `python benchmarks/exact_optimum.py` have been run again, and `benchmarks/README.md` is updated.
- [ ] Documentation is updated: `README.md`, `docs/`, and the numbers in `tests/documented-numbers.test.mjs`.
- [ ] `CHANGELOG.md`: the **Unreleased** heading becomes `## [X.Y.Z] - YYYY-MM-DD`, with the real date.
- [ ] `RELEASE-NOTES.md` has a section for the new version.
- [ ] The version is the same in `package.json`, `package-lock.json`, `CITATION.cff`, `server/app/main.py` and `extension/manifest.json`.
- [ ] `CITATION.cff` is valid: `cffconvert --validate -i CITATION.cff`. Add `date-released` with the release date.
- [ ] Secrets scan is clean: no `.env` file, API key, password or personal data in the files or the history. For example, run `git grep -nIE "sk-|api[_-]?key|password|BEGIN .*PRIVATE"` and check each match.
- [ ] `LICENSE` and `NOTICE` are correct.
- [ ] Links in the documents work.
- [ ] The websites still say they are a simulation, and claim nothing is certified, deployed or endorsed.

## Versioning

Use semantic versioning, `MAJOR.MINOR.PATCH`, with a lowercase `v` in tags: `v1.0.0`, `v1.1.0`, `v1.1.1`, `v2.0.0`.

| Part | When it goes up | Example |
| --- | --- | --- |
| MAJOR | A change that breaks existing use: a renamed or removed agent function, a changed shared read, a changed network address format | `v1.4.2` to `v2.0.0` |
| MINOR | New backward-compatible functionality: a new agent function, a new model, a new page | `v1.1.0` to `v1.2.0` |
| PATCH | Backward-compatible fixes and documentation corrections | `v1.1.0` to `v1.1.1` |

Do not use tags such as `V_1.1`, `Version_1` or `release_new`. Do not make a release only because time has passed: a release marks a stable, tested milestone.

## GitHub release

1. Commit every change, and wait for CI to pass on that commit.
2. Create an annotated tag on it:

   ```shell
   git tag -a v1.0.0 -m "EqualView v1.0.0"
   git push origin v1.0.0
   ```

3. On GitHub, open **Releases**, then **Draft a new release**, and choose the tag.
4. Title: `EqualView vX.Y.Z`, with a short subtitle if useful. Description: the version's section of `RELEASE-NOTES.md`.
5. Publish.

## Zenodo

If the repository is connected to Zenodo:

```text
GitHub release → Zenodo reads it → Zenodo archives that version → a version DOI is created
```

Zenodo reads its metadata from `CITATION.cff`. Do not add a `.zenodo.json` as well: if both exist, Zenodo uses `.zenodo.json` and ignores `CITATION.cff`.

To connect it the first time (the owner must do this, with their own accounts):

1. Sign in to [zenodo.org](https://zenodo.org).
2. Connect GitHub, and optionally ORCID.
3. Open **GitHub** in Zenodo's account menu, press **Sync now**, and turn on `Plan_View_Edge_IoT_Web_AI_Agents`.
4. Publish a GitHub release as above. Zenodo archives it in a few minutes.

If Zenodo already archives releases from GitHub, do not also upload the same release by hand.

## Post-release

After Zenodo creates the DOI:

- Check the Zenodo record: title, author, ORCID, licence, version and description.
- Add the DOI badge and the DOI to `README.md`:

  ```markdown
  [![DOI](https://zenodo.org/badge/DOI/<DOI>.svg)](https://doi.org/<DOI>)
  ```

- Add `doi: <DOI>` to `CITATION.cff`, together with the next version's changes.
- Keep the software DOI and any paper DOI apart. They identify different things.
- Record the release in `CHANGELOG.md`.

Never change an archived release to make the history look cleaner. A change to the software needs a new version.
