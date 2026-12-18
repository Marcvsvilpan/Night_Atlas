from pathlib import Path
import hashlib, json, os, sys
here = Path(__file__).resolve().parent
repo = Path(os.environ.get("PAPER_ORCHESTRA", here.parents[3] / "paper-orchestra"))
sys.path.insert(0, str(repo))
from methods.agents import outline_agent as outline
from utils.gemini_utils import parse_gemini_json_results

def codex_handoff(contents, model_name):
    payload = "\n\n".join(part.text for part in contents)
    digest = hashlib.sha256(payload.encode()).hexdigest()
    if sys.argv[1] == "prepare":
        Path(sys.argv[2]).write_text(payload)
        print(digest)
        raise SystemExit(0)
    if sys.argv[1] != "collect":
        raise ValueError("use prepare request.txt or collect response.json")
    response = parse_gemini_json_results(Path(sys.argv[2]).read_text())
    if not isinstance(response,dict) or set(response) != {"plotting_plan","intro_related_work_plan","section_plan"}:
        raise ValueError("Expected PaperOrchestra outline object")
    if not all(response.values()):
        raise ValueError("Empty plan")
    print("Request SHA-256",digest)
    return {"parsed_response": response}

if __name__ == "__main__":
    outline.call_gemini_with_contents = codex_handoff
    outline.OutlineAgent(model_name="Codex file handoff", cutoff_date="2026-12").run(
        *(str(here / f) for f in ["idea.md","experimental_log.md","template.tex","guidelines.md"]),
        output_filepath=str(here / "outline.json"))
