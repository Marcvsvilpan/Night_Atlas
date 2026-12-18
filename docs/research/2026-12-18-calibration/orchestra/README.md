# How PaperOrchestra contributed

We ran the upstream [OutlineAgent at revision 4e3c0c0](https://github.com/google-research/paper-orchestra/blob/4e3c0c0a9a8407653d751ca9f44e77dd7498e01b/methods/agents/outline_agent.py) with a local file handoff for model inference. This agent directly calls a Gemini function in the downloaded version. The [adapter](bridge.py) replaces that transport only, leaving the checkout unchanged. The native agent assembled the request from the idea, machine-generated experiment log, template and guidelines. A separate Codex agent read the request and checked bibliography, supplied the model response and the upstream parser and agent saved [outline.json](outline.json). The request SHA-256 was `093b9777c871e9f9cbef239e8d76fdbb5675121adb2140855ad5ca9ea98c67cc`.

The outline shaped the two figures, the single-reading counterexample, and the separation between training and evaluation. The paper puts the adaptive series in a table to avoid overlapping curves. The final per-orientation example and separate target-ring audit come from [orientations.csv](../orientations.csv), added as further checks. The review used the literature prompt structure with direct source checks. Codex wrote the manuscript, performed the analysis and drew figures from numeric results. We did not run the full cloud writing pipeline, use generated citations or submit any data to an external model API. This is AI-assisted work, without independent human review.

## Reuse the handoff

From this directory, set PAPER_ORCHESTRA to the absolute path of a checkout of the linked revision if it is outside the Night Atlas root. Python 3.11 with google-genai 3.11.1 and python-dotenv 1.2.4 or compatible versions is sufficient. No API credentials are required.

    node log.mjs > experimental_log.md
    python3 bridge.py prepare /tmp/outline-request.txt
    python3 bridge.py collect /tmp/outline-response.json

The middle step is a model handoff. Give the prepared request and verified literature note to the chosen model, and save its JSON as the response before running collect. The supplied outline already contains the result. To test the adapter with this saved response, use a copy of outline.json as input. Collect writes outline.json in this directory. New inference is not deterministic. The quantitative replay runs without Python or any language model.
