"""Tạo trang dịch vụ, trang dự án và sitemap từ du-lieu.json.
Chạy: python -X utf8 cong-cu/tao-trang.py
Chỉ sửa nội dung trong du-lieu.json, không sửa tay các file HTML được tạo ra."""
import html, json, re
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent
WEB = "https://xquangdenoiseproductionhouse.com"
D = json.loads((GOC / "cong-cu/du-lieu.json").read_text(encoding="utf-8"))
e = html.escape
MAU = (GOC / "hau-truong.html").read_text(encoding="utf-8")
TAM = '<svg viewBox="0 0 24 24" focusable="false"><path d="m9 6 9 6-9 6Z"></path></svg>'


def anh(p):
    return p["anh"]


def facade(p, lop):
    return f'''<button class="{lop} video-facade" type="button" data-youtube-id="{p["youtube"]}" data-video-title="{e(p["ten"])}" aria-label="Phát video {e(p["ten"])} trên YouTube">
            <img src="/{anh(p)}" alt="" width="1600" height="900" loading="lazy" decoding="async">
            <span class="play-mark" aria-hidden="true">{TAM}</span>
          </button>'''


def the(ma):
    p = D["du_an"][ma]
    ten = f'<a href="/du-an/{ma}">{e(p["ten"])}</a>' if "ho_so" in p else e(p["ten"])
    vai = f'<p>{e(p["vai_tro"])}</p>' if p.get("vai_tro") else ""
    return f'''        <article class="project-card">
          {facade(p, "project-card__media")}
          <div class="project-card__body">
            <p class="project-card__index">{e(p["loai"])} / {p["nam"]}</p>
            <h3>{ten}</h3>
            {vai}
          </div>
        </article>
'''


def trang(duong, tieu_de, mo_ta, h1, than, schema):
    t = MAU
    url = f"{WEB}/{duong}"
    t = re.sub(r"<title>.*?</title>", lambda m: f"<title>{e(tieu_de)}</title>", t)
    for mau, gt in (('name="description"', mo_ta), ('property="og:description"', mo_ta), ('property="og:title"', tieu_de), ('property="og:url"', url)):
        t, n = re.subn(rf'(<meta {mau} content=")[^"]*', lambda m: m[1] + e(gt), t)
        assert n == 1, mau
    t = re.sub(r'(rel="canonical" href=")[^"]*', lambda m: m[1] + url, t)
    t = t.replace(' aria-current="page"', "")
    t = re.sub(r'((?:src|href)=")(assets/|style\.css|script\.js)', r"\1/\2", t)
    ld = json.dumps({"@context": "https://schema.org", **schema}, ensure_ascii=False).replace("<", "\\u003c")
    t = t.replace("  </head>", f'    <script type="application/ld+json">{ld}</script>\n  </head>')
    a = t.index('      <section class="page-shell page-intro"')
    b = t.index('      <section class="page-shell page-end"')
    dau = f'''      <section class="page-shell page-intro page-intro--long" aria-labelledby="page-title">
        <h1 class="title-grain" id="page-title" data-text="{e(h1)}"><span>{e(h1)}</span></h1>
'''
    (GOC / f"{duong}.html").write_text(t[:a] + dau + than + t[b:], encoding="utf-8", newline="\n")


VUNG = ["Hải Phòng", "Quảng Ninh", "Hà Nội"]
NHA = {"@id": f"{WEB}/#denoise"}


def muc(ds):
    return "".join(f"          <section>\n            <h3>{e(q)}</h3>\n            <p>{e(a)}</p>\n          </section>\n" for q, a in ds)


# Trang dịch vụ chỉ giữ 3 câu chung (giá, bao lâu có phim, bắt đầu từ đâu); đủ bộ nằm ở /hoi-dap.
CHUNG = [x for x in D["hoi_chung"] if x[0] in ("Giá bao nhiêu?", "Bao lâu thì có phim?", "Bắt đầu từ đâu?")]
assert len(CHUNG) == 3
for ma, s in D["dich_vu"].items():
    hoi = muc(s["hoi"] + CHUNG)
    than = f'''        <p>{e(s["mo_dau"])}</p>
      </section>

      <section class="page-shell" aria-labelledby="da-lam">
        <h2 class="page-heading" id="da-lam">Đã thực hiện</h2>
        <div class="video-grid">
{"".join(the(x) for x in s["du_an"])}        </div>
      </section>

      <section class="page-shell faq" aria-labelledby="hoi-dap">
        <h2 class="page-heading" id="hoi-dap">Hỏi trước khi quay</h2>
        <div class="faq__list">
{hoi}        </div>
        <p class="faq__more"><a href="/hoi-dap">Xem thêm hỏi đáp</a></p>
      </section>

'''
    trang(ma, s["tieu_de"], s["mo_ta"], s["h1"], than,
          {"@type": "Service", "name": s["h1"], "description": s["mo_ta"], "url": f"{WEB}/{ma}", "areaServed": VUNG, "provider": NHA})

for ma, p in D["du_an"].items():
    if "ho_so" not in p:
        continue
    dv = next((k for k, s in D["dich_vu"].items() if ma in s["du_an"]), "video")
    cr = "".join(f"            <dt>{e(a)}</dt><dd>{e(b)}</dd>\n" for a, b in p["credit"])
    hs = "".join(f"          <section>\n            <h3>{e(a)}</h3>\n            <p>{e(b)}</p>\n          </section>\n" for a, b in p["ho_so"])
    than = f'''        <p>{e(p["tom_tat"])}</p>
      </section>

      <section class="page-shell bts-set" aria-label="Phim và credit">
          {facade(p, "case-study__media")}
        <div class="bts-set__info">
          <div>
            <h2>Credit</h2>
            <p>{e(p["loai"])} / {p["nam"]}</p>
          </div>
          <dl class="credits">
{cr}          </dl>
        </div>
        <div class="faq__list">
{hs}        </div>
        <p class="faq__more"><a href="/{dv}">{e(D["dich_vu"][dv]["h1"]) if dv in D["dich_vu"] else "Xem tất cả video"}</a></p>
      </section>

'''
    trang(f"du-an/{ma}", f'{p["ten"]} — {p["loai"]} {p["nam"]} — XQuang', p["tom_tat"], p["ten"], than,
          {"@type": "VideoObject", "name": p["ten"], "description": p["tom_tat"], "thumbnailUrl": f"{WEB}/{anh(p)}",
           "uploadDate": p["ngay_dang"], "duration": f'PT{p["giay"]}S', "embedUrl": f'https://www.youtube.com/embed/{p["youtube"]}',
           "url": f"{WEB}/du-an/{ma}", "creator": NHA})

G = D["gioi_thieu"]
ekip = "".join(f"            <dt>{e(a)}</dt><dd>{e(b)}</dd>\n" for a, b in G["ekip"])
trang("gioi-thieu", G["tieu_de"], G["mo_ta"], "Về XQuang", f'''        <p>{e(G["mo_dau"])}</p>
      </section>

      <section class="page-shell about" aria-label="Câu chuyện nghề">
        <img class="about__photo" src="/assets/images/xquang-chan-dung.webp" alt="Chân dung XQuang, đạo diễn và quay phim tại Hải Phòng" width="1200" height="1200" decoding="async">
        <div class="about__text">
{muc(G["chuyen"])}        </div>
      </section>

      <section class="page-shell faq" aria-labelledby="ekip">
        <div class="bts-set__info">
          <div>
            <h2 id="ekip">Ekip</h2>
            <p>Denoise Production House</p>
          </div>
          <dl class="credits">
{ekip}          </dl>
        </div>
        <p>Địa chỉ: Số 1, lô 8A Lê Hồng Phong, Ngô Quyền, Hải Phòng. Nhận việc ở Hải Phòng, Cát Bà, Quảng Ninh, Hà Nội và các tỉnh lân cận.</p>
        <p class="faq__more"><a href="/#selected-work">Xem dự án tiêu biểu</a></p>
      </section>

''', {"@type": "ProfilePage", "url": f"{WEB}/gioi-thieu", "mainEntity": {"@type": "Person", "@id": f"{WEB}/#xquang", "name": "Nguyễn Ích Minh Quang", "alternateName": "XQuang", "jobTitle": "Đạo diễn, quay phim", "description": G["mo_ta"], "image": f"{WEB}/assets/images/xquang-chan-dung.webp", "worksFor": NHA, "sameAs": ["https://www.youtube.com/@nguyenichminhquang2143", "https://www.facebook.com/minhquang.nguyen.1675/"]}})

HOI = [["Thuê quay phim ở Hải Phòng thì liên hệ ai?", "XQuang và Denoise Production House nhận quay TVC, phim doanh nghiệp, MV, sự kiện và phim cưới tại Hải Phòng. Nhắn Zalo hoặc gọi 0326 826 513."], *D["hoi_chung"]]
trang("hoi-dap", "Hỏi đáp thuê quay phim tại Hải Phòng — XQuang", "Giá, đặt cọc, thời gian giao phim, số lần sửa và khu vực nhận quay của XQuang và Denoise Production House tại Hải Phòng.", "Hỏi đáp", f'''        <p>Những điều khách hay hỏi trước khi quay với XQuang và Denoise Production House.</p>
      </section>

      <section class="page-shell" aria-label="Câu hỏi và trả lời">
        <div class="faq__list">
{muc(HOI)}        </div>
      </section>

''', {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in HOI]})

# More lấy hạng mục và thẻ video thẳng từ video.html, nên thêm video ở đó rồi chạy lại là đủ.
VD = (GOC / "video.html").read_text(encoding="utf-8")
khoi = [(m[1], m[0]) for m in re.finditer(r'        <article class="project-card" data-category="([^"]+)">.*?</article>\n', VD, re.S)]
nhom = ""
for ma, ten in re.findall(r'data-filter="([^"]+)"[^>]*>(.*?) <span>', VD):
    cua = [h for m, h in khoi if m == ma]
    assert cua, ma
    luoi = "".join(cua).replace("<h2>", "<h4>").replace("</h2>", "</h4>").replace('src="assets/', 'src="/assets/')
    luoi = re.sub(r' (?:fetchpriority="high"|loading="lazy")', "", luoi).replace("<img ", '<img loading="lazy" ')
    nhom += f"""        <details class="more-group">
          <summary><h3>{ten}</h3><span class="more-group__count">{len(cua):02d}<span class="visually-hidden"> video</span></span></summary>
          <div class="video-grid">
{luoi}          </div>
        </details>
"""
trang("more", "Video theo hạng mục: TVC, MV, sự kiện, cưới — XQuang", "Video XQuang đã làm, chia theo hạng mục: TVC doanh nghiệp, MV, sự kiện, phỏng vấn, kỷ yếu, du lịch, cưới, nhảy và phim cá nhân.", "More", f'''      </section>

      <section class="page-shell about about--short" aria-label="Thông tin XQuang">
        <img class="about__photo" src="/assets/images/xquang-chan-dung.webp" alt="Chân dung XQuang, đạo diễn và quay phim tại Hải Phòng" width="1200" height="1200" decoding="async">
        <div class="about__text">
          <h2 class="page-heading">XQuang</h2>
          <p>{e(G["mo_dau"])}</p>
          <dl class="credits">
            <dt>Nghề</dt><dd>Đạo diễn, quay phim, dựng phim</dd>
            <dt>Ekip</dt><dd>Denoise Production House</dd>
            <dt>Nhận việc</dt><dd>Hải Phòng, Cát Bà, Quảng Ninh, Hà Nội và các tỉnh lân cận</dd>
            <dt>Địa chỉ</dt><dd>Số 1, lô 8A Lê Hồng Phong, Ngô Quyền, Hải Phòng</dd>
            <dt>Zalo, gọi</dt><dd><a href="tel:+84326826513">0326 826 513</a></dd>
          </dl>
          <p><a class="button button--primary" href="/gioi-thieu">Đọc thêm về XQuang</a></p>
        </div>
      </section>

      <section class="page-shell more-groups" aria-labelledby="hang-muc">
        <h2 class="page-heading" id="hang-muc">Video theo hạng mục</h2>
        <p>Bấm vào từng hạng mục để xem video.</p>
{nhom}      </section>

''', {"@type": "CollectionPage", "name": "Video theo hạng mục", "url": f"{WEB}/more", "about": NHA})
t = (GOC / "more.html").read_text(encoding="utf-8")
(GOC / "more.html").write_text(t.replace('<a href="/more">More</a>', '<a href="/more" aria-current="page">More</a>', 1), encoding="utf-8", newline="\n")

DA = {m: p for m, p in D["du_an"].items() if "ho_so" in p}
(GOC / "llms.txt").write_text(f"""# XQuang — Denoise Production House

> {G["mo_dau"]}

- Địa chỉ: Số 1, lô 8A Lê Hồng Phong, Ngô Quyền, Hải Phòng, Việt Nam
- Khu vực nhận việc: Hải Phòng (gồm Cát Bà), Quảng Ninh, Hà Nội và các tỉnh lân cận
- Zalo, điện thoại: 0326 826 513

## Dịch vụ

{"".join(f"- [{s['h1']}]({WEB}/{m}): {s['mo_ta']}" + chr(10) for m, s in D["dich_vu"].items())}- [Video AI]({WEB}/video-ai): MV AI, TVC AI và phim hoạt hình AI, từ ý tưởng đến bản dựng cuối.

## Dự án

{"".join(f"- [{p['ten']} ({p['loai']}, {p['nam']})]({WEB}/du-an/{m}): {p['tom_tat']}" + chr(10) for m, p in DA.items())}
## Hỏi đáp

{"".join(f"- {q} {a}" + chr(10) for q, a in HOI)}
## Trang khác

- [Giới thiệu]({WEB}/gioi-thieu)
- [Hỏi đáp]({WEB}/hoi-dap)
- [Tất cả video]({WEB}/video)
- [Video theo hạng mục]({WEB}/more)
- [Hậu trường]({WEB}/hau-truong)
""", encoding="utf-8", newline="\n")

ds = ["", "video", "video-ai", "hau-truong", "gioi-thieu", "hoi-dap", "more", *D["dich_vu"], *(f"du-an/{m}" for m, p in D["du_an"].items() if "ho_so" in p)]
(GOC / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{WEB}/{x}</loc></url>\n" for x in ds) + "</urlset>\n", encoding="utf-8", newline="\n")
print(len(ds), "trang:", *ds)
