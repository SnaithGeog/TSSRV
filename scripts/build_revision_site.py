#!/usr/bin/env python3

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

from docx import Document
from docx.document import Document as DocumentObject
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph


HEADING_PATTERNS = (
    re.compile(r"^KEY WORDS:"),
    re.compile(r"^PAPER \d"),
)


def slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_text).strip("-").lower()
    return slug or "section"


def normalize_text(text: str) -> str:
    text = text.replace("\xa0", " ")
    text = text.replace("\t", " | ")
    text = re.sub(r"[ ]{2,}", " ", text)
    return text.strip()


def iter_block_items(document: DocumentObject) -> Iterable[Paragraph | Table]:
    parent = document.element.body
    for child in parent.iterchildren():
        if isinstance(child, CT_P):
            yield Paragraph(child, document)
        elif isinstance(child, CT_Tbl):
            yield Table(child, document)


def get_cell_text(cell) -> str:
    parts = [normalize_text(paragraph.text) for paragraph in cell.paragraphs]
    return "\n".join(part for part in parts if part)


def looks_like_minor_heading(text: str) -> bool:
    if not text or len(text) > 80:
        return False
    if text.endswith("."):
        return False
    if text.startswith("›"):
        return False
    if text.startswith("The ") and len(text) > 45:
        return False
    if text.startswith(("•", "-", '"')):
        return False
    if text.count(":") == 1 and len(text.split(":", 1)[1].strip()) > 45:
        return False
    heading_starts = (
        "Why ",
        "How ",
        "Impacts",
        "Responses",
        "Comparison",
        "Location",
        "Importance",
        "Population",
        "Retail",
        "Inequality",
        "Future",
        "Conclusion",
        "Data ",
        "Presentation",
        "Secondary",
        "Sustainable",
        "Self-Assessment",
        "Exam Practice",
        "UK Energy",
        "Fracking",
        "Holderness",
        "Upper Course",
        "Middle & Lower",
        "Geological Influence",
        "Population Growth",
        "Greenfield",
        "Net migration",
    )
    if text.startswith(tuple(str(i) + "." for i in range(1, 10))):
        return True
    if text.startswith(heading_starts):
        return True
    if text.isupper():
        return True
    words = text.split()
    title_case_words = sum(1 for word in words if word[:1].isupper())
    return len(words) <= 8 and title_case_words >= max(2, len(words) // 2)


def classify_paragraph(text: str) -> str:
    if text.startswith("📍 CASE STUDY:"):
        return "case-study-heading"
    if text.startswith("›"):
        return "bullet"
    if any(pattern.match(text) for pattern in HEADING_PATTERNS):
        return "major-heading"
    if looks_like_minor_heading(text):
        return "minor-heading"
    return "paragraph"


def table_kind(rows: list[list[str]]) -> str:
    if not rows:
        return "table"

    first_row = [cell.lower() for cell in rows[0]]
    joined = " | ".join(first_row)
    if first_row[:2] == ["term", "definition"]:
        return "glossary"
    if "exam practice question" in joined:
        return "exam-questions"
    if {"r", "a", "g"}.issubset(set(first_row)):
        return "rag-checklist"
    return "table"


@dataclass
class ContentGroup:
    title: str
    slug: str
    kind: str
    blocks: list[dict] = field(default_factory=list)


@dataclass
class MajorSection:
    title: str
    slug: str
    kind: str
    blocks: list[dict] = field(default_factory=list)
    groups: list[ContentGroup] = field(default_factory=list)


def paragraph_block(text: str) -> dict:
    return {
        "type": "paragraph",
        "kind": classify_paragraph(text),
        "text": text,
    }


def table_block(rows: list[list[str]]) -> dict:
    return {
        "type": "table",
        "kind": table_kind(rows),
        "rows": rows,
    }


def build_data(source: Path) -> dict:
    document = Document(str(source))

    raw_blocks: list[dict] = []
    for block in iter_block_items(document):
        if isinstance(block, Paragraph):
            text = normalize_text(block.text)
            if text:
                raw_blocks.append(paragraph_block(text))
        else:
            rows = []
            for row in block.rows:
                cell_values = [get_cell_text(cell) for cell in row.cells]
                rows.append(cell_values)
            raw_blocks.append(table_block(rows))

    paragraph_texts = [block["text"] for block in raw_blocks if block["type"] == "paragraph"]
    title = paragraph_texts[0] if paragraph_texts else source.stem
    subtitle = paragraph_texts[1] if len(paragraph_texts) > 1 else ""
    title_seen = 0

    front_blocks: list[dict] = []
    sections: list[MajorSection] = []
    current_section: MajorSection | None = None
    current_group: ContentGroup | None = None

    def ensure_section(default_title: str = "General") -> MajorSection:
        nonlocal current_section
        if current_section is None:
            current_section = MajorSection(
                title=default_title,
                slug=slugify(default_title),
                kind="general",
            )
            sections.append(current_section)
        return current_section

    content_started = False

    for block in raw_blocks:
        if block["type"] == "paragraph":
            text = block["text"]
            if title_seen < 2 and text in {title, subtitle}:
                title_seen += 1
                continue

            if not content_started and text.startswith("KEY WORDS:"):
                content_started = True

            if not content_started:
                front_blocks.append(block)
                continue

            if block["kind"] == "major-heading":
                current_group = None
                kind = "glossary-section" if text.startswith("KEY WORDS:") else "paper-section"
                current_section = MajorSection(title=text, slug=slugify(text), kind=kind)
                sections.append(current_section)
                continue

            if block["kind"] == "case-study-heading":
                section = ensure_section()
                label = text.replace("📍 CASE STUDY:", "").strip()
                current_group = ContentGroup(
                    title=label,
                    slug=slugify(label),
                    kind="case-study",
                )
                section.groups.append(current_group)
                current_group.blocks.append(block)
                continue

        if not content_started:
            front_blocks.append(block)
        elif current_section is None:
            front_blocks.append(block)
        elif current_group is not None:
            current_group.blocks.append(block)
        else:
            current_section.blocks.append(block)

    payload = {
        "source": str(source),
        "title": title,
        "subtitle": subtitle,
        "frontBlocks": front_blocks,
        "sections": [
            {
                "title": section.title,
                "slug": section.slug,
                "kind": section.kind,
                "blocks": section.blocks,
                "groups": [
                    {
                        "title": group.title,
                        "slug": group.slug,
                        "kind": group.kind,
                        "blocks": group.blocks,
                    }
                    for group in section.groups
                ],
            }
            for section in sections
        ],
    }

    case_study_count = sum(len(section["groups"]) for section in payload["sections"])
    glossary_count = sum(
        1
        for section in payload["sections"]
        if section["kind"] == "glossary-section"
    )
    exam_question_count = sum(
        1
        for section in payload["sections"]
        for block in section["blocks"]
        if block["type"] == "table" and block["kind"] == "exam-questions"
    )
    exam_question_count += sum(
        1
        for section in payload["sections"]
        for group in section["groups"]
        for block in group["blocks"]
        if block["type"] == "table" and block["kind"] == "exam-questions"
    )

    payload["stats"] = {
        "majorSectionCount": len(payload["sections"]),
        "caseStudyCount": case_study_count,
        "glossaryCount": glossary_count,
        "examPracticeTables": exam_question_count,
    }
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract a revision guide docx into site data.")
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    data = build_data(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {args.output}")


if __name__ == "__main__":
    main()
