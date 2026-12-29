import os
import re
import time
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup
from markdownify import markdownify as md

BASE_URL = "https://gran-turismo.com"
OUTPUT_DIR = "gt7_rag_kb"

# Map common GT7 manual icon filenames/alt text to explicit text
ICON_MAP = {
    "cross": "[Cross / X]",
    "circle": "[Circle]",
    "triangle": "[Triangle]",
    "square": "[Square]",
    "l1": "[L1]",
    "l2": "[L2]",
    "r1": "[R1]",
    "r2": "[R2]",
    "options": "[Options]",
    "dpad": "[Directional Buttons]",
    "lstick": "[Left Stick]",
    "rstick": "[Right Stick]",
}

def replace_button_icons(soup):
    for img in soup.find_all("img"):
        src = (img.get("src") or "").lower()
        alt = (img.get("alt") or "").lower()
        replaced = False
        
        for key, label in ICON_MAP.items():
            if key in src or key in alt:
                img.replace_with(f" {label} ")
                replaced = True
                break
        
        # Remove non-informational UI screenshots to keep RAG chunks clean
        if not replaced:
            if alt and len(alt) > 5:
                img.replace_with(f" *[Image: {img.get('alt')}]* ")
            else:
                img.decompose()

def build_rag_kb():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    headers = {"User-Agent": "Mozilla/5.0"}
    
    res = requests.get(BASE_URL, headers=headers)
    soup = BeautifulSoup(res.text, "html.parser")
    
    links = set()
    for a in soup.select("a[href*='/us/gt7/manual/']"):
        full_url = urljoin(BASE_URL, a["href"]).split("#")[0]
        if full_url != BASE_URL:
            links.add(full_url)

    print(f"Processing {len(links)} manual pages for RAG...")

    for url in sorted(links):
        page_res = requests.get(url, headers=headers)
        page_soup = BeautifulSoup(page_res.text, "html.parser")
        
        main_content = page_soup.select_one("main") or page_soup.select_one(".manual-content")
        if not main_content:
            continue

        # Extract title and section breadcrumb if available
        h1 = main_content.find("h1")
        title = h1.get_text(strip=True) if h1 else url.split("/")[-1]
        
        # Convert button icons to text and strip noisy images
        replace_button_icons(main_content)

        # Convert to clean Markdown with GFM tables
        body_md = md(
            str(main_content),
            heading_style="ATX",
            strip=["script", "style", "nav", "footer"]
        )
        
        # Collapse excessive blank lines
        body_md = re.sub(r"\n{3,}", "\n\n", body_md).strip()

        # Prefix H2s with page title for self-contained RAG chunks
        body_md = re.sub(
            r"^## (.+)$",
            rf"## {title}: \1",
            body_md,
            flags=re.MULTILINE
        )

        slug = url.replace(BASE_URL, "").strip("/").replace("/", "_")
        filepath = os.path.join(OUTPUT_DIR, f"{slug}.md")
        
        frontmatter = (
            f"---\n"
            f"title: \"{title}\"\n"
            f"source_url: \"{url}\"\n"
            f"---\n\n"
        )

        with open(filepath, "w", encoding="utf-8") as f:
            f.write(frontmatter + body_md + "\n")

        print(f"Created: {filepath}")
        time.sleep(0.5)

if __name__ == "__main__":
    build_rag_kb()
