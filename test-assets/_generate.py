# -*- coding: utf-8 -*-
"""One-shot generator for manual test assets. Run: python _generate.py"""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
pubs = root / "publications"
avs = root / "avatars"
pubs.mkdir(parents=True, exist_ok=True)
avs.mkdir(parents=True, exist_ok=True)

# ---- TXT ----
(pubs / "статья-машинное-обучение.txt").write_text(
    """Исследование методов машинного обучения

Автор: Иванов И.И.
Год: 2024
Тип: статья

Аннотация
В работе рассматриваются современные подходы к обучению моделей классификации
на несбалансированных данных. Приведены результаты экспериментов на открытых датасетах.

Ключевые слова: машинное обучение, классификация, несбалансированные данные
""",
    encoding="utf-8",
)

(pubs / "тезисы-конференция.txt").write_text(
    """Тезисы доклада: Распределённые системы хранения

Автор: Петрова А.С.
Год: 2023

Краткое описание архитектуры распределённого хранилища для научных публикаций.
""",
    encoding="utf-8",
)


# ---- PDF ----
def write_pdf(path: Path, title: str, body_lines: list[str]) -> None:
    content_lines = [f"BT /F1 16 Tf 50 750 Td ({title}) Tj", "/F1 11 Tf"]
    for line in body_lines:
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        content_lines.append(f"0 -18 Td ({safe}) Tj")
    content_lines.append("ET")
    stream = "\n".join(content_lines).encode("latin-1", errors="replace")

    objs = [
        b"1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
        b"2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n",
        (
            b"3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n"
        ),
        f"4 0 obj<< /Length {len(stream)} >>stream\n".encode()
        + stream
        + b"\nendstream\nendobj\n",
        b"5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n".encode())
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode())
    out.extend(
        f"trailer<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    )
    path.write_bytes(out)


write_pdf(
    pubs / "статья-нейронные-сети.pdf",
    "Neural Networks in Research",
    [
        "Author: Ivanov I.I.  Year: 2024  Type: article",
        "",
        "Abstract: This paper surveys modern neural network",
        "architectures for scientific publication ranking.",
        "",
        "Keywords: neural networks, ranking, IR",
    ],
)

write_pdf(
    pubs / "отчёт-аналитика.pdf",
    "Department Analytics Report",
    [
        "Author: Smirnov P.K.  Year: 2025  Type: report",
        "",
        "Summary of publication activity by department",
        "for academic year 2024/2025.",
    ],
)


# ---- DOCX ----
def write_docx(path: Path, paragraphs: list[str]) -> None:
    content_types = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"""
    rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""
    body = ""
    for p in paragraphs:
        escaped = p.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        body += f'<w:p><w:r><w:t xml:space="preserve">{escaped}</w:t></w:r></w:p>'
    document = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>{body}<w:sectPr/></w:body>
</w:document>"""
    with ZipFile(path, "w", ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", rels)
        z.writestr("word/document.xml", document)


write_docx(
    pubs / "монография-базы-данных.docx",
    [
        "Монография: Современные системы управления базами данных",
        "Автор: Козлова Е.В.",
        "Год: 2022",
        "Тип: монография",
        "",
        "В монографии систематизированы подходы к проектированию",
        "реляционных и документно-ориентированных СУБД в научных организациях.",
    ],
)

write_docx(
    pubs / "учебное-пособие.docx",
    [
        "Учебное пособие: Введение в программную инженерию",
        "Автор: Николаев Д.А.",
        "Год: 2021",
        "Тип: учебник",
        "",
        "Материал предназначен для студентов направления «Программная инженерия».",
    ],
)


# ---- DOC (OLE magic + text; enough for extension/upload testing) ----
def write_doc(path: Path, text: str) -> None:
    data = bytearray()
    data.extend(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")
    data.extend(b"\x00" * 504)
    data.extend(text.encode("utf-16-le"))
    path.write_bytes(data)


write_doc(
    pubs / "статья-legacy.doc",
    "Legacy DOC: Методы оптимизации запросов. Автор: Орлов С.Н. Год: 2020.",
)


# ---- ODT ----
def write_odt(path: Path, paragraphs: list[str]) -> None:
    manifest = """<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>"""
    paras = ""
    for p in paragraphs:
        escaped = p.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        paras += f"<text:p>{escaped}</text:p>"
    content = f"""<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
 xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:body><office:text>{paras}</office:text></office:body>
</office:document-content>"""
    mimetype = "application/vnd.oasis.opendocument.text"
    with ZipFile(path, "w") as z:
        info = ZipInfo("mimetype")
        info.compress_type = 0
        z.writestr(info, mimetype)
        z.writestr("META-INF/manifest.xml", manifest, compress_type=ZIP_DEFLATED)
        z.writestr("content.xml", content, compress_type=ZIP_DEFLATED)


write_odt(
    pubs / "статья-opendocument.odt",
    [
        "Статья: Визуализация научных данных",
        "Автор: Васильева М.Р.",
        "Год: 2024",
        "Тип: статья",
        "",
        "Рассматриваются подходы к интерактивной визуализации результатов исследований.",
    ],
)


# ---- AVATARS ----
def make_avatar(path: Path, color: tuple[int, int, int], initials: str, fmt: str, size: int = 256) -> None:
    img = Image.new("RGB", (size, size), color)
    draw = ImageDraw.Draw(img)
    margin = 8
    draw.ellipse([margin, margin, size - margin, size - margin], fill=color, outline=(255, 255, 255), width=4)
    try:
        font = ImageFont.truetype("arial.ttf", 96)
    except OSError:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), initials, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((size - tw) / 2, (size - th) / 2 - 8), initials, fill="white", font=font)
    if fmt == "JPEG":
        img.save(path, format="JPEG", quality=90)
    elif fmt == "PNG":
        img.save(path, format="PNG")
    elif fmt == "WEBP":
        img.save(path, format="WEBP", quality=90)
    elif fmt == "GIF":
        img.convert("P", palette=Image.ADAPTIVE).save(path, format="GIF")


make_avatar(avs / "avatar-ivanov.jpg", (46, 112, 184), "II", "JPEG")
make_avatar(avs / "avatar-petrova.png", (34, 139, 100), "AP", "PNG")
make_avatar(avs / "avatar-smirnov.webp", (180, 90, 40), "PS", "WEBP")
make_avatar(avs / "avatar-kozlova.gif", (120, 70, 160), "EK", "GIF")
make_avatar(avs / "avatar-admin.jpeg", (50, 50, 60), "AD", "JPEG")

(root / "README.md").write_text(
    """# Тестовые файлы (test-assets)

Готовые файлы для ручного тестирования загрузки в publication-system.

## publications/

Форматы сервера: `pdf`, `doc`, `docx`, `txt`, `odt` (лимит **10 MB**).

| Файл | Назначение |
|------|------------|
| `статья-нейронные-сети.pdf` | PDF-статья |
| `отчёт-аналитика.pdf` | PDF-отчёт |
| `монография-базы-данных.docx` | DOCX-монография |
| `учебное-пособие.docx` | DOCX-учебник |
| `статья-legacy.doc` | DOC (legacy) |
| `статья-opendocument.odt` | ODT |
| `статья-машинное-обучение.txt` | TXT-статья |
| `тезисы-конференция.txt` | TXT-тезисы |

## avatars/

Форматы: `jpg`/`jpeg`, `png`, `webp`, `gif` (лимит **2 MB**).

| Файл | Формат |
|------|--------|
| `avatar-ivanov.jpg` | JPEG |
| `avatar-admin.jpeg` | JPEG |
| `avatar-petrova.png` | PNG |
| `avatar-smirnov.webp` | WEBP |
| `avatar-kozlova.gif` | GIF |

## Как использовать

1. Запустите клиент и сервер.
2. В профиле загрузите любой файл из `avatars/`.
3. При создании/редактировании публикации приложите файл из `publications/`.

Пересоздать файлы: `python _generate.py`
""",
    encoding="utf-8",
)

print("Created:")
for p in sorted(root.rglob("*")):
    if p.is_file() and p.name != "_generate.py":
        print(f"  {p.relative_to(root).as_posix()} ({p.stat().st_size} bytes)")
