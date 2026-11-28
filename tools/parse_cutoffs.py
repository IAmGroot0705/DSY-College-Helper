#!/usr/bin/env python3
"""
Parse official State CET Cell DSY / DSE CAP round cutoff PDFs (text dumps made with
`pdftotext -layout`) into structured JSON used by the website.

Input  : data/raw/*.txt  (one per CAP round)
Output : site/public/data/colleges.json
"""
import json
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "site", "public", "data")

# round key -> (file, label, year)
SOURCES = {
    "2025-C1": ("dse_cap1_2025.txt", "CAP Round I", "2025-26"),
    "2025-C2": ("dse_cap2_2025.txt", "CAP Round II", "2025-26"),
    "2024-C1": ("dse_capI_2024.txt", "CAP Round I", "2024-25"),
    "2024-C2": ("dse_capII_2024.txt", "CAP Round II", "2024-25"),
    "2023-C1": ("dse_capI_2023.txt", "CAP Round I", "2023-24"),
}

INST_RE = re.compile(r"^\s*(\d{4,5})\s+(\S.*?)\s*\(([^()]*)\)\s*$")
CHOICE_RE = re.compile(r"Choice Code\s*:\s*([0-9A-Z]+)\s+Course Name\s*:\s*(.+?)\s*$")
CAT_RE = re.compile(
    r"\b(MI-MH|GOPEN|GSC|GST|GNT[ABCD]|GOBC|GSEBC|GEWS|EWS|LOPEN|LSC|LST|LNT[ABCD]|LOBC|LSEBC|MI|"
    r"PWD-O|PWD-SC|PWD-ST|PWD-OBC|PWD-SEBC|PWDR-O|PWDR-SC|PWDR-ST|PWDR-OBC|PWDR-SEBC|"
    r"DEF-O|DEFR-O|DEFR-SC|DEFR-ST|DEFR-OBC|DEFR-SEBC|TFWS|ORPHAN)\b"
)
NUM_RE = re.compile(r"(?<![\d.])\d{1,6}(?![\d.])")
PCT_RE = re.compile(r"\((\d{1,3}(?:\.\d{1,4})?)%?\)")

CITIES = {
    # city/place -> district
    "mumbai": "Mumbai Suburban", "mumbai suburban": "Mumbai Suburban", "bandra": "Mumbai Suburban",
    "andheri": "Mumbai Suburban", "vile parle": "Mumbai Suburban", "chembur": "Mumbai Suburban",
    "powai": "Mumbai Suburban", "borivali": "Mumbai Suburban", "malad": "Mumbai Suburban",
    "ghatkopar": "Mumbai Suburban", "kurla": "Mumbai Suburban", "wadala": "Mumbai City",
    "matunga": "Mumbai City", "dadar": "Mumbai City", "fort": "Mumbai City", "byculla": "Mumbai City",
    "worli": "Mumbai City", "thane": "Thane", "navi mumbai": "Thane", "vashi": "Thane",
    "nerul": "Thane", "belapur": "Thane", "panvel": "Raigad", "kalyan": "Thane", "dombivli": "Thane",
    "bhiwandi": "Thane", "ambernath": "Thane", "badlapur": "Thane", "vasai": "Palghar",
    "virar": "Palghar", "palghar": "Palghar", "boisar": "Palghar", "alibag": "Raigad",
    "alibaug": "Raigad", "karjat": "Raigad", "khopoli": "Raigad", "mahad": "Raigad",
    "ratnagiri": "Ratnagiri", "sindhudurg": "Sindhudurg", "kankavli": "Sindhudurg",
    "pune": "Pune", "pimpri": "Pune", "chinchwad": "Pune", "baramati": "Pune", "lonavala": "Pune",
    "talegaon": "Pune", "chakan": "Pune", "hadapsar": "Pune", "wagholi": "Pune", "pimpari": "Pune",
    "satara": "Satara", "karad": "Satara", "phaltan": "Satara", "koregaon": "Satara",
    "sangli": "Sangli", "miraj": "Sangli", "ichalkaranji": "Kolhapur", "tasgaon": "Sangli",
    "vita": "Sangli", "kirloskarwadi": "Sangli", "kupwad": "Sangli", "ashta": "Sangli",
    "kolhapur": "Kolhapur", "shirgaon": "Kolhapur", "gadhinglaj": "Kolhapur", "hatkanangale": "Kolhapur",
    "solapur": "Solapur", "sholapur": "Solapur", "barshi": "Solapur", "pandharpur": "Solapur",
    "ahmednagar": "Ahmednagar", "ahilyanagar": "Ahmednagar", "kopargaon": "Ahmednagar",
    "shrirampur": "Ahmednagar", "sangamner": "Ahmednagar", "shevgaon": "Ahmednagar",
    "nashik": "Nashik", "nasik": "Nashik", "malegaon": "Nashik", "sinnar": "Nashik",
    "yeola": "Nashik", "ozar": "Nashik", "chandwad": "Nashik", "pimpalgaon": "Nashik",
    "dhule": "Dhule", "dondaicha": "Dhule", "shirpur": "Dhule", "nandurbar": "Nandurbar",
    "jalgaon": "Jalgaon", "bhusawal": "Jalgaon", "chalisgaon": "Jalgaon", "amalner": "Jalgaon",
    "chhatrapati sambhajinagar": "Chhatrapati Sambhajinagar", "aurangabad": "Chhatrapati Sambhajinagar",
    "sambhajinagar": "Chhatrapati Sambhajinagar", "paithan": "Chhatrapati Sambhajinagar",
    "jalna": "Jalna", "parbhani": "Parbhani", "hingoli": "Hingoli", "nanded": "Nanded",
    "beed": "Beed", "bid": "Beed", "latur": "Latur", "osmanabad": "Dharashiv", "dharashiv": "Dharashiv",
    "udgir": "Latur", "amravati": "Amravati", "akola": "Akola", "washim": "Washim",
    "buldhana": "Buldhana", "buldana": "Buldhana", "shegaon": "Buldhana", "khamgaon": "Buldhana",
    "malkapur": "Buldhana", "yavatmal": "Yavatmal", "wardha": "Wardha", "sewagram": "Wardha",
    "hinganghat": "Wardha", "nagpur": "Nagpur", "kamptee": "Nagpur", "katol": "Nagpur",
    "ramtek": "Nagpur", "bhandara": "Bhandara", "gondia": "Gondia", "gondiya": "Gondia",
    "chandrapur": "Chandrapur", "gadchiroli": "Gadchiroli", "pusad": "Yavatmal",
    "ambejogai": "Beed", "ambajogai": "Beed", "parli": "Beed", "nerul": "Thane",
    "badnera": "Amravati", "daryapur": "Amravati", "achalpur": "Amravati", "murtijapur": "Akola",
    "risod": "Washim", "dongargaon": "Nagpur", "butibori": "Nagpur", "kalmeshwar": "Nagpur",
    "miraj": "Sangli", "shirala": "Sangli", "islampur": "Sangli", "kawathe": "Sangli",
    "sangli miraj": "Sangli", "vishrambag": "Sangli", "rajgurunagar": "Pune", "narayangaon": "Pune",
    "saswad": "Pune", "indapur": "Pune", "bhor": "Pune", "vadgaon": "Pune", "akurdi": "Pune",
    "nigdi": "Pune", "bavdhan": "Pune", "kothrud": "Pune", "pashan": "Pune", "hinjawadi": "Pune",
    "alandi": "Pune", "lonikand": "Pune", "shelarwadi": "Pune", "kondhwa": "Pune",
    "vaduj": "Satara", "koynanagar": "Satara", "umarkhed": "Yavatmal", "wani": "Yavatmal",
    "digras": "Yavatmal", "darwha": "Yavatmal", "mehkar": "Buldhana", "sindkhedraja": "Buldhana",
    "tuljapur": "Dharashiv", "kallam": "Dharashiv", "degloorkar": "Nanded", "udgir": "Latur",
    "nilanga": "Latur", "ausa": "Latur", "chakur": "Latur", "ahmedpur": "Latur",
    "kinwat": "Nanded", "mudkhed": "Nanded", "bhokar": "Nanded", "hadgaon": "Nanded",
    "basmath": "Hingoli", "kalamnuri": "Hingoli", "selu": "Parbhani", "gangakhed": "Parbhani",
    "jintur": "Parbhani", "manwath": "Parbhani", "pathri": "Parbhani", "purna": "Parbhani",
    "partur": "Jalna", "ambad": "Jalna", "bhokardan": "Jalna", "jalna": "Jalna",
    "gadhinglaj": "Kolhapur", "ajara": "Kolhapur", "chandgad": "Kolhapur", "kagal": "Kolhapur",
    "panhala": "Kolhapur", "kurundwad": "Kolhapur", "jaysingpur": "Kolhapur",
    "gargoti": "Kolhapur", "malkapur": "Buldhana", "nandgaon": "Nashik",
    "dindori": "Nashik", "igatpuri": "Nashik", "trimbak": "Nashik", "deolali": "Nashik",
    "sangamner": "Ahmednagar", "rahuri": "Ahmednagar", "rahta": "Ahmednagar",
    "shrigonda": "Ahmednagar", "jamkhed": "Ahmednagar", "karjat": "Raigad",
    "pen": "Raigad", "uran": "Raigad", "roha": "Raigad", "mangaon": "Raigad",
    "shrivardhan": "Raigad", "dapoli": "Ratnagiri", "chiplun": "Ratnagiri",
    "guhagar": "Ratnagiri", "lanja": "Ratnagiri", "rajapur": "Ratnagiri",
    "sawantwadi": "Sindhudurg", "malvan": "Sindhudurg", "vengurla": "Sindhudurg",
    "kudal": "Sindhudurg", "kankavali": "Sindhudurg", "devgad": "Sindhudurg",
    "vijaydurg": "Sindhudurg", "shahada": "Nandurbar", "taloda": "Nandurbar",
    "navapur": "Nandurbar", "shirpur": "Dhule", "sakri": "Dhule", "sindkheda": "Dhule",
    "pachora": "Jalgaon", "jamner": "Jalgaon", "erandol": "Jalgaon", "bhadgaon": "Jalgaon",
    "dharangaon": "Jalgaon", "bodwad": "Jalgaon", "muktainagar": "Jalgaon",
    "faizpur": "Jalgaon", "savda": "Jalgaon", "yawal": "Jalgaon",
    "gondpipri": "Chandrapur", "ballarpur": "Chandrapur", "bhadravati": "Chandrapur",
    "warora": "Chandrapur", "bramhapuri": "Chandrapur", "mul": "Chandrapur",
    "chimur": "Chandrapur", "sironcha": "Gadchiroli", "armori": "Gadchiroli",
    "desaiganj": "Gadchiroli", "ahiri": "Gadchiroli", "sakoli": "Bhandara",
    "tumsar": "Bhandara", "pauni": "Bhandara", "lakhandur": "Bhandara",
    "tirora": "Gondia", "goregaon": "Gondia", "arjuni": "Gondia", "deori": "Gondia",
    "amgaon": "Gondia", "salekasa": "Gondia", "sadak arjuni": "Gondia",
    "karanja": "Washim", "malegaon": "Washim", "manora": "Washim",
    "mangrulpir": "Washim", "risod": "Washim", "umarkhed": "Yavatmal",
    "ner": "Yavatmal", "kalamb": "Yavatmal", "babhulgaon": "Yavatmal",
    "ghatanji": "Yavatmal", "kelapur": "Yavatmal", "maregaon": "Yavatmal",
    "zari": "Yavatmal", "arni": "Yavatmal", "pandharkawada": "Yavatmal",
}


# A few institutes print no city in their name. Filled in from their known location.
CITY_OVERRIDES = {
    "6318": ("Wadwadi", "Pune"),
    "4118": ("Sevagram", "Wardha"),
    "16006": ("Pune", "Pune"),
    "6006": ("Pune", "Pune"),
    "3033": ("Lonere", "Raigad"),
    "6756": ("Sangola", "Solapur"),
    "3447": ("Tala", "Raigad"),
    "6004": ("Avasari Khurd", "Pune"),
    "5303": ("Kashti", "Ahmednagar"),
    "2516": ("Chhatrapati Sambhajinagar", "Chhatrapati Sambhajinagar"),
    "5124": ("Babulgaon", "Nashik"),
    "4197": ("Sindhi (Meghe)", "Wardha"),
    "6609": ("Kuran", "Pune"),
    "5322": ("Akkalkuwa", "Nandurbar"),
    "6313": ("Kille Macchindragad", "Sangli"),
    "3209": ("Mumbai", "Mumbai Suburban"),
    "6184": ("Pisoli", "Pune"),
    "6320": ("Pisoli", "Pune"),
    "3219": ("Sapgaon", "Thane"),
    "4190": ("Bhadrawati", "Chandrapur"),
    "3223": ("Khalapur", "Raigad"),
    "5513": ("Nandurbar", "Nandurbar"),
    "1119": ("Chikhli", "Buldhana"),
    "3202": ("Ambav Deorukh", "Ratnagiri"),
    "6782": ("Akluj", "Solapur"),
    "6811": ("Kolhapur", "Kolhapur"),
    "6315": ("Panhala", "Kolhapur"),
    "6317": ("Ichalkaranji", "Kolhapur"),
    "5509": ("Bota", "Ahmednagar"),
    "6217": ("Vathar Tarf Vadgaon", "Kolhapur"),
    "6185": ("Lonavala", "Pune"),
    "6182": ("Narhe", "Pune"),
    "3025": ("Vile Parle", "Mumbai Suburban"),
    "6268": ("Warananagar", "Kolhapur"),
    "16126": ("Yelur", "Kolhapur"),
    "6625": ("Sasewadi", "Pune"),
    "3467": ("Khalapur", "Raigad"),
    "3445": ("Kokamthan", "Ahmednagar"),
    "3212": ("Ulhasnagar", "Thane"),
    "3220": ("Karjat", "Raigad"),
    "3470": ("Sawantwadi", "Sindhudurg"),
    "6632": ("Naigaon", "Pune"),
    "6326": ("Pandharpur", "Solapur"),
}


def norm_type(raw: str) -> str:
    t = raw.strip()
    low = t.lower()
    if "linguistic minority" in low or "religious minority" in low:
        base = "Unaided"
    elif low.startswith("government-aided") or low.startswith("government aided"):
        base = "Aided"
    elif low.startswith("government"):
        base = "Government"
    elif low.startswith("university"):
        base = "University"
    elif "aided" in low and "un" not in low:
        base = "Aided"
    else:
        base = "Unaided"
    return base


def find_city(name: str, raw_type: str):
    cleaned = re.sub(r"\([^()]*\)", " ", name)
    tail = cleaned.split(",")[-1].strip().lower()
    tail = re.sub(r"[^a-z ]", " ", tail)
    tail = re.sub(r"\s+", " ", tail).strip()
    if tail in CITIES:
        return tail.title(), CITIES[tail]
    low = cleaned.lower()
    best = None
    for city, dist in CITIES.items():
        if len(city) < 4:
            continue
        if re.search(r"\b" + re.escape(city) + r"\b", low):
            if best is None or len(city) > len(best[0]):
                best = (city, dist)
    if best:
        return best[0].title(), best[1]
    return "Maharashtra", "Maharashtra"


def tokens_with_pos(line, pattern):
    out = []
    for m in pattern.finditer(line):
        # ignore category-looking text inside stage labels (e.g. "Stage-MI")
        if line[max(0, m.start() - 6):m.start()].lower().endswith("stage-"):
            continue
        out.append((m.start(), m.group(0)))
    return out


def assign_band(positions, cols):
    """Give each token the nearest header column start."""
    res = []
    for pos, val in positions:
        best = None
        for cpos, cat in cols:
            if cpos <= pos + 1:
                if best is None or cpos > best[0]:
                    best = (cpos, cat)
        if best is None and cols:
            best = min(cols, key=lambda c: abs(c[0] - pos))
        if best:
            res.append((best[1], val))
    return res


def parse_file(path):
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        lines = fh.read().replace("\r", "").split("\n")

    records = []
    cur = None
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        if not line.strip():
            i += 1
            continue

        m = CHOICE_RE.search(line)
        if m:
            cur = {"choice": m.group(1).strip(), "course": m.group(2).strip(), "cats": {}}
            records.append(cur)
            i += 1
            continue

        m = INST_RE.match(line)
        if m and not line.strip().startswith("Choice"):
            code, name, typ = m.group(1), m.group(2).strip(), m.group(3)
            if cur is not None and "institute" not in cur:
                cur["institute"] = {"code": code, "name": name, "type": typ}
            elif cur is not None:
                # institute header repeated on new page; ignore
                pass
            i += 1
            continue

        if cur is not None and line.lstrip().startswith("Stage-"):
            # header line: label + categories, possibly continuation lines
            cols = []
            header = line
            cols.extend(tokens_with_pos(header, CAT_RE))
            # Continuation: following lines that are purely category names
            j = i + 1
            while j < n and j < i + 3:
                nxt = lines[j]
                if not nxt.strip():
                    break
                toks = tokens_with_pos(nxt.strip(), CAT_RE)
                if toks and len(toks) == len(nxt.split()):
                    cols.extend([(t[0] + (len(nxt) - len(nxt.lstrip())), t[1]) for t in toks])
                    j += 1
                else:
                    break
            if not cols:
                i += 1
                continue
            # gather the next up to 3 lines: merit numbers and percentages
            k = j
            num_positions, pct_positions = [], []
            while k < n and k < j + 3:
                ln = lines[k]
                if not ln.strip():
                    k += 1
                    if num_positions or pct_positions:
                        break
                    continue
                np = tokens_with_pos(ln, NUM_RE)
                pp = tokens_with_pos(ln, PCT_RE)
                # strip false positives: years / page numbers
                if pp:
                    pct_positions.extend(pp)
                if np and not pp:
                    num_positions.extend(np)
                if (num_positions or pct_positions) and re.match(r"^\s*(Stage-|Choice Code|L - Ladies|Legends)", ln):
                    break
                k += 1
                if (num_positions and pct_positions) and (k >= n or not lines[k].strip()):
                    break
            # align merit numbers to percentages by position order
            num_positions = [p for p in num_positions if p[1] not in ("2025", "2026", "2024", "2023")]
            if pct_positions:
                pair_count = min(len(num_positions), len(pct_positions))
                cat_names = [c[1] for c in cols]
                for idx in range(pair_count):
                    merit = int(num_positions[idx][1])
                    pct = float(re.sub(r"[()%]", "", pct_positions[idx][1]))
                    # Prefer matching by order (cells with blanks are rare and the
                    # percentage glyphs sit slightly left of the merit numbers).
                    if pair_count == len(cat_names):
                        cname = cat_names[idx]
                    else:
                        mid = (num_positions[idx][0] + pct_positions[idx][0]) / 2.0
                        cname = min(cols, key=lambda c: abs(c[0] - mid))[1]
                    prev = cur["cats"].get(cname)
                    # final cutoff = lowest percentage admitted across stages
                    if prev is None or pct < prev[1]:
                        cur["cats"][cname] = [merit, pct]
            i = max(k, i + 1)
            continue
        i += 1
    return records


def main():
    institutes = {}
    courses = {}
    round_stats = {}

    for rkey, (fname, label, year) in SOURCES.items():
        path = os.path.join(RAW, fname)
        if not os.path.exists(path):
            print(f"  ! missing {fname}, skipping {rkey}")
            continue
        recs = parse_file(path)
        ok = 0
        for r in recs:
            inst = r.get("institute")
            if not inst or not r["cats"]:
                continue
            code = inst["code"]
            if code not in institutes:
                city, district = CITY_OVERRIDES.get(code) or find_city(inst["name"], inst["type"])
                institutes[code] = {
                    "code": code,
                    "name": inst["name"],
                    "type": norm_type(inst["type"]),
                    "rawType": inst["type"],
                    "city": city,
                    "district": district,
                }
            c = courses.get(r["choice"])
            if c is None:
                c = {"choice": r["choice"], "course": r["course"], "inst": code, "rounds": {}}
                courses[r["choice"]] = c
            c["rounds"][rkey] = r["cats"]
            ok += 1
        round_stats[rkey] = ok
        print(f"  {rkey}: {len(recs)} rows parsed, {ok} with cutoff data")

    # tidy names
    for inst in institutes.values():
        inst["name"] = re.sub(r"\s+", " ", inst["name"]).strip()

    course_list = [c for c in courses.values() if c["rounds"]]
    # only keep courses whose institute exists
    course_list = [c for c in course_list if c["inst"] in institutes]
    used = {c["inst"] for c in course_list}
    inst_list = [i for i in institutes.values() if i["code"] in used]
    inst_list.sort(key=lambda x: x["name"].lower())
    idx = {inst["code"]: n for n, inst in enumerate(inst_list)}
    for c in course_list:
        c["inst"] = idx[c["inst"]]
    course_list.sort(key=lambda c: (c["inst"], c["course"]))

    os.makedirs(OUT, exist_ok=True)
    payload = {
        "meta": {
            "generated": "2026-11-28",
            "source": "State Common Entrance Test Cell, Maharashtra (dse2025.mahacet.org.in)",
            "admission": "Direct Second Year (DSY / DSE) Engineering & Technology",
            "rounds": [
                {"key": k, "label": v[1], "year": v[2], "rows": round_stats.get(k, 0)}
                for k, v in SOURCES.items()
            ],
        },
        "institutes": inst_list,
        "courses": course_list,
    }
    out = os.path.join(OUT, "colleges.json")
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"\nWrote {out}")
    print(f"  institutes: {len(inst_list)}  courses: {len(course_list)}  size: {os.path.getsize(out)/1e6:.2f} MB")
    cats = defaultdict(int)
    for c in course_list:
        for rk, cm in c["rounds"].items():
            for cat in cm:
                cats[cat] += 1
    print("  categories:", dict(sorted(cats.items(), key=lambda kv: -kv[1])[:12]))


if __name__ == "__main__":
    main()
