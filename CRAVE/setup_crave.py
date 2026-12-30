"""Run once from the project virtual environment, with MySQL running."""
from getpass import getpass
from pathlib import Path
import secrets
import mysql.connector

destination = Path.home() / ".crave-local"
destination.mkdir(mode=0o700, exist_ok=True)
key = destination / "mysql-password"
if not key.exists():
    with key.open("x") as f:
        key.chmod(0o600)
        f.write(secrets.token_urlsafe(36) + "aA1!")
password = key.read_text().strip()

with mysql.connector.connect(host="localhost", port=3306, user="root",
                             password=getpass("MySQL root password: "), database="crave_db") as db:
    with db.cursor() as c:
        c.execute("SELECT user_id, username, email, password_hash FROM users LIMIT 0")
        c.fetchall()
        c.execute("CREATE USER IF NOT EXISTS 'crave_app'@'localhost' IDENTIFIED BY %s", (password,))
        c.execute("GRANT SELECT, INSERT ON crave_db.users TO 'crave_app'@'localhost'")
from accounts import query
with query() as cursor:
    cursor.execute("SELECT COUNT(*) FROM users")
    print("Connected as crave_app. Registered users:", cursor.fetchone()["COUNT(*)"])
