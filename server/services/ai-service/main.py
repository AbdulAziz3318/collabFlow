 from fastapi import FastAPI

app = FastAPI(
    title="CollabFlow AI Service",
    description="AI-powered resume analysis and task allocation",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to CollabFlow AI Service",
        "status": "Running"
    }


@app.get("/health")
def health_check(): 
    return {
        "status": "healthy",
        "service": "CollabFlow AI Service"
    }