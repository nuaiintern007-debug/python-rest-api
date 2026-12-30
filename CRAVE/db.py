import mysql.connector
from getpass import getpass

password = getpass("Enter MySQL password: ")

connection = mysql.connector.connect(
    host="localhost",
    port=3306,
    user="root",
    password=password,
    database="crave_db"
)

if connection.is_connected():
    print("MySQL connected successfully!")

    cursor = connection.cursor()
    cursor.execute("SHOW TABLES")

    for table in cursor:
        print(table)

    cursor.close()
    connection.close()