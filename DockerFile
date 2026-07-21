FROM python:3.13-slim 
##base image you build on top of
WORKDIR /app
##working directory insider the container 
COPY requirements.txt setup.py ./
COPY networksecurity/ ./networksecurity/
RUN pip install --no-cache-dir --timeout=100 --retries=10 -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
