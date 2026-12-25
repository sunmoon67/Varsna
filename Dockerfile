FROM python:3.12-slim

WORKDIR /app

COPY teacher_server.py portal.html teacher.html index.html styles.css math_engine.js graph_renderer.js app.js manifest.json sw.js logo.jpg bg.jpg robots.txt sitemap.xml googlea127ef0cbff0356a.html ./

ENV PORT=8787
EXPOSE 8787

CMD ["python3", "teacher_server.py"]
