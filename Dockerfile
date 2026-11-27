FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --uid 10001 --create-home panel
COPY app.py socks_bundle.py .
COPY static ./static
# The installer clones with umask 077; COPY preserves those root-only modes.
# Normalize only application files inside the image so USER 10001 can read them.
RUN chmod -R u=rwX,go=rX /app
USER 10001
EXPOSE 8000
CMD ["uvicorn","app:app","--host","0.0.0.0","--port","8000","--no-access-log","--no-proxy-headers"]
