# CRAVE | FastAPI, SQLite and Ollama

A local burger ordering demo with an interactive 3D model, a cart and an AI prompt form. All prices are samples. Orders stay in a single local SQLite database. The model can answer questions and has no access to ordering actions.

## Run on Windows

Install Python 3.12 or 3.13 and open the Ollama desktop application. In a PowerShell terminal at the root of the repository, run the following commands. The first model download requires internet access.

```powershell
cd CRAVE
ollama pull llama3.2:1b
ollama list
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```

Open [Ask CRAVE](http://127.0.0.1:8001/#ask). Click **Send prompt**. The first answer may take a moment while the model loads. Each prompt starts a new conversation. The browser displays the model output as plain text. Check generated answers against the sample menu.

Keep the server running while you test. Press Ctrl+C to stop it. On later runs, open Ollama and repeat only the last command from the CRAVE directory.

## Demonstrate the API

1. Open [Swagger](http://127.0.0.1:8001/docs). Choose POST /ask and select **Try it out**.
2. Enter the request below and click **Execute**.
3. Check for HTTP 200 and JSON fields `model` and `answer`. For this menu the expected recommendation is Heat Seeker at ₹249. Actual model wording and accuracy may vary.
4. In the UI, open Chrome DevTools → Network → Fetch/XHR. Click Send prompt and inspect the ask request under Payload and Response. The second call runs in Python, so it does not appear in Chrome.

```json
{"prompt":"Which burger costs less than ₹250?"}
```

Alternatively, use a second PowerShell terminal while the API runs.

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8001/ask -Method Post -ContentType 'application/json' -Body '{"prompt":"Explain a REST API in two sentences."}'
```

## Code walkthrough

- `web/orders.js` handles form submission, sends JSON with fetch and displays the answer. API activity shows the most recent requests on the page.
- `main.py` validates the request through the Question model and passes the prompt and menu to generate_answer.
- `assistant_api.py` sends POST to http://127.0.0.1:11434/api/generate with the model, menu context, prompt and stream set to false. This yields a single JSON response. Python returns the model's response field as answer.
- `web/burger.js` handles the WebGL model. The original ordering flow works independently of Ollama.

## Routes

| Method | Route | Action |
| --- | --- | --- |
| GET | /menu | Read the three sample items |
| GET | /cart | Read cart and total |
| POST | /cart | Add an item with id and quantity |
| PUT | /cart/{item_id} | Set quantity |
| DELETE | /cart/{item_id} | Remove one line |
| POST | /orders | Save order and clear cart |
| GET | /orders | List saved orders |
| POST | /ask | Send one question to the local LLM |

## Troubleshooting

- HTTP 503 means Ollama is unavailable or the model is missing. Open Ollama, check `ollama list` and pull the exact model above if needed.
- HTTP 422 means the prompt is blank or exceeds 1,000 characters. HTTP 504 means the model timed out.
- For a direct test, run `ollama run llama3.2:1b "Say hello in one sentence."`.
- If port 8001 is occupied, change the port in the startup command and in the browser URL.
- This demo is for localhost only. Avoid putting secrets in prompts. The activity panel displays requests. Local database files, Python caches and virtual environments are excluded from Git.

[Ollama model](https://ollama.com/library/llama3.2:1b) · [Generate API](https://docs.ollama.com/api/generate)
