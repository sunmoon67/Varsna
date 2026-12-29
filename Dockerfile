FROM python:3.12-slim

WORKDIR /app

COPY teacher_server.py portal.html teacher.html index.html styles.css offline_exam.js braille.js math_editor.js math_engine.js graph_renderer.js app.js manifest.json sw.js logo.jpg bg.jpg robots.txt sitemap.xml googlea127ef0cbff0356a.html ./

EXPOSE 10000

CMD ["python3", "-u", "teacher_server.py"]
