# dbtutor

Study notes, exercises, practice questions and a mock exam for the dbt Analytics Engineering Certification. dbt Core 1.11 runs in your browser, with nothing to install and no account.

**https://fuwilliam.github.io/dbtutor/**

- **Study notes:** a refresher on each exam topic, with examples, common mistakes and questions to check yourself with
- **Exercises:** 26 small dbt projects, each with a problem to fix, covering the seven official exam topics
- **Practice:** 232 original questions in all six official formats. Many can be tried on a live project
- **Mock exam:** 65 questions in 2 hours that aren't in practice, with a score for each topic
- **Progress:** levels, topic medals and trophies, saved in your browser
- **Run locally:** the same exercises in your own terminal, with `python lab.py`

## How dbt runs in a browser

[Pyodide](https://pyodide.org) runs stock `dbt-core` and `dbt-duckdb` in a web worker. dbt expects threads, processes and one compiled extension that don't exist there, so [`runtime/shims.py`](runtime/shims.py) runs each job inline under its own thread identity, and [`runtime/dbt_extractor.py`](runtime/dbt_extractor.py) stands in for the extension. dbt itself isn't modified.

Known differences from native dbt: jobs run one at a time, DuckDB is 1.1, some row counts are missing from the logs, `merge` isn't available, and `dbt deps` can't download packages.

## Develop

Needs Python 3.13 and Node 23.

```sh
python3.13 runtime/build.py        # bundle dbt for the browser (rerun after changing runtime/ or project/)
cd site && npm ci && npm run dev
```

| Folder | What it is |
|---|---|
| `project/` | The dbt project every exercise starts from |
| `content/` | Study notes, exercises, practice questions and exam questions (YAML) |
| `runtime/` | dbt in the browser, plus the content tests |
| `site/` | Astro and Preact site |

## Tests

Content is tested on the same dbt that learners use. Every exercise must fail as given and pass once solved, and every "Test it yourself" command must print what the answer claims.

```sh
node runtime/test_exercises.mjs 1/2     # shard 1 of 2, so shards can run in parallel
node runtime/test_questions.mjs
node runtime/test_study.mjs             # the commands in the study notes
node runtime/test_selectors.mjs         # the graph on the home page against real dbt ls
cd site && npx vitest run
```

## Credits

Medals and trophies are from [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, MIT licensed. See [the license](site/public/awards/LICENSE.txt).

## Disclaimer

An independent study project, not affiliated with or endorsed by dbt Labs. All questions are original and none come from the real exam. dbt is a trademark of dbt Labs.
