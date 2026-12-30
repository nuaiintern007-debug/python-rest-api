"""Start with python -m uvicorn crave_app:app from CRAVE."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field

from assistant_api import Question, generate_answer
from accounts import HOME, current, router

ROOT = Path(__file__).resolve().parent
app = FastAPI(title="CRAVE demo API")
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])
app.include_router(router)
MENU = {
    1: {"name": "Double Stack", "price": 299},
    2: {"name": "Heat Seeker", "price": 249},
    3: {"name": "Loaded Fries", "price": 149},
}


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    errors = [{"field": str(e["loc"][-1]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse({"detail": errors}, status_code=422)


@app.middleware("http")
async def guard(request: Request, call_next):
    origin = request.headers.get("origin")
    if request.method not in ("GET", "HEAD") and origin and origin != str(request.base_url).rstrip("/"):
        return JSONResponse({"detail": "Invalid origin"}, status_code=403)
    if request.url.path in ("/", "/index.html"):
        try:
            current(request)
        except HTTPException:
            return RedirectResponse("/account.html", headers={"Cache-Control": "no-store"})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@contextmanager
def database(user):
    db = sqlite3.connect(HOME / f"orders-{int(user['user_id'])}.sqlite3")
    db.row_factory = sqlite3.Row
    try:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS cart(id INTEGER PRIMARY KEY, quantity INTEGER);
            CREATE TABLE IF NOT EXISTS orders(
                id INTEGER PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP, total INTEGER);
            CREATE TABLE IF NOT EXISTS lines(
                order_id INTEGER, name TEXT, price INTEGER, quantity INTEGER);
        """)
        with db:
            db.execute("BEGIN IMMEDIATE")
            yield db
    finally:
        db.close()


class Quantity(BaseModel):
    quantity: int = Field(ge=1, le=99, strict=True)


class Addition(Quantity):
    id: int = Field(strict=True)


def basket(db):
    items = [dict(row) | MENU[row["id"]] for row in db.execute("SELECT * FROM cart")]
    total = sum(item["price"] * item["quantity"] for item in items)
    return {"items": items, "total": total}


@app.get("/menu")
def menu():
    return [{"id": key, **value} for key, value in MENU.items()]


@app.get("/cart")
def get_cart(user=Depends(current)):
    with database(user) as db:
        return basket(db)


@app.post("/cart")
def add(item: Addition, user=Depends(current)):
    if item.id not in MENU:
        raise HTTPException(404, "Unknown menu item.")
    with database(user) as db:
        row = db.execute("SELECT quantity FROM cart WHERE id=?", (item.id,)).fetchone()
        quantity = item.quantity + (row[0] if row else 0)
        if quantity > 99:
            raise HTTPException(400, "Limit of 99 per item.")
        db.execute("INSERT OR REPLACE INTO cart VALUES (?,?)", (item.id, quantity))
        return basket(db)


@app.put("/cart/{item_id}")
def change(item_id: int, item: Quantity, user=Depends(current)):
    with database(user) as db:
        result = db.execute("UPDATE cart SET quantity=? WHERE id=?", (item.quantity, item_id))
        if not result.rowcount:
            raise HTTPException(404, "Item no longer in cart. Refresh the page.")
        return basket(db)


@app.delete("/cart/{item_id}")
def remove(item_id: int, user=Depends(current)):
    with database(user) as db:
        db.execute("DELETE FROM cart WHERE id=?", (item_id,))
        return basket(db)


@app.post("/orders", status_code=201)
def checkout(user=Depends(current)):
    with database(user) as db:
        cart = basket(db)
        if not cart["items"]:
            raise HTTPException(400, "Your cart is empty.")
        order_id = db.execute("INSERT INTO orders(total) VALUES (?)", (cart["total"],)).lastrowid
        for item in cart["items"]:
            db.execute("INSERT INTO lines VALUES (?,?,?,?)",
                       (order_id, item["name"], item["price"], item["quantity"]))
        db.execute("DELETE FROM cart")
        return {"id": order_id, **cart}


@app.get("/orders")
def history(user=Depends(current)):
    with database(user) as db:
        orders = [dict(row) for row in db.execute("SELECT * FROM orders ORDER BY id DESC")]
        for order in orders:
            order["items"] = [dict(row) for row in db.execute(
                "SELECT name, price, quantity FROM lines WHERE order_id=?", (order["id"],))]
        return orders


@app.post("/ask")
def ask(question: Question):
    return generate_answer(question.prompt, MENU)


app.mount("/", StaticFiles(directory=ROOT / "web", html=True))
