"""Send one prompt to a local Ollama model, returning one complete answer."""
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException
from pydantic import BaseModel, Field

MODEL = "llama3.2:1b"
OLLAMA_URL = "http://127.0.0.1:11434/api/generate"


class Question(BaseModel):
    prompt: str = Field(min_length=1, max_length=1000, pattern=r"\S")


def generate_answer(prompt, menu):
    prices = ", ".join(f"{item['name']} Rs {item['price']}" for item in menu.values())
    payload = {
        "model": MODEL,
        "prompt": prompt.strip(),
        "system": (
            "Give a concise answer. For CRAVE menu questions, use only this demo menu: "
            + prices + ". Heat Seeker is the spicy chicken burger. Double Stack has beef. "
            "Do not invent ingredients or claim to place orders."
        ),
        "stream": False,
        "options": {"num_predict": 180, "num_ctx": 2048, "temperature": 0.2},
    }
    request = Request(OLLAMA_URL, data=json.dumps(payload).encode("utf-8"),
                      headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urlopen(request, timeout=120) as response:
            data = json.load(response)
    except HTTPError as error:
        if error.code == 404:
            raise HTTPException(503, f"Model missing. Run ollama pull {MODEL} and retry.") from error
        raise HTTPException(502, f"Ollama returned HTTP {error.code}. Check Ollama.") from error
    except (URLError, TimeoutError) as error:
        if isinstance(getattr(error, "reason", error), TimeoutError):
            raise HTTPException(504, "Ollama took too long. Try a shorter question.") from error
        raise HTTPException(503, "Open Ollama on this computer, then retry.") from error
    except (ValueError, UnicodeError) as error:
        raise HTTPException(502, "Invalid JSON from Ollama.") from error

    answer = data.get("response") if isinstance(data, dict) else None
    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(502, "Ollama returned no answer. Try again.")
    return {"model": MODEL, "answer": answer.strip()}
