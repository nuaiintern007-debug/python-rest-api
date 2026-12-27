
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI()

students = {}

class Student(BaseModel):
    name: str
    age: int
    course: str

# CREATE
@app.post("/student/{student_id}", status_code=201)
def add_student(student_id: int, student: Student):
    if student_id in students:
        raise HTTPException(409, "Student already exists")

    students[student_id] = student
    return {"message": "Student added successfully"}

# READ
@app.get("/students")
def get_students():
    return students

# UPDATE
@app.put("/student/{student_id}")
def update_student(student_id: int, student: Student):
    if student_id not in students:
        raise HTTPException(404, "Student not found")

    students[student_id] = student
    return {"message": "Student updated successfully"}

# DELETE
@app.delete("/student/{student_id}")
def delete_student(student_id: int):
    if student_id not in students:
        raise HTTPException(404, "Student not found")

    del students[student_id]
    return {"message": "Student deleted successfully"}
