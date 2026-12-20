"""Diagrams of the extra lab «Межсервисное взаимодействие» in the style of the existing ones.

    python3 scripts/diagrams_async.py

Writes to docs/diagrams/:
  deployment_diagram.svg + .drawio — the Rust async service is added next to FastAPI;
  er_diagram.svg                   — video_file → model_file, rotation_x / rotation_y;
  sequence_async_diagram.svg       — the second sequence diagram: the async service process.
PNG versions are rendered from the SVGs at 2x (see README).
"""
from html import escape
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "docs" / "diagrams"
FONT = 'font-family="Liberation Sans, Arial, Helvetica, sans-serif"'


def text(x, y, value, size=13, bold=True, anchor="middle", extra=""):
    weight = ' font-weight="bold"' if bold else ""
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" {FONT} font-size="{size}"{weight}{extra}>'
            f"{escape(value)}</text>")


# ---------------------------------------------------------------- deployment

STROKE = 'stroke="#000" stroke-width="1.2"'
NODE_STYLE = ("shape=cube;size=10;direction=south;container=1;collapsible=0;html=1;whiteSpace=wrap;verticalAlign=top;"
              "align=center;spacingTop=8;fillColor=#FFFFFF;strokeColor=#000000;fontFamily=Liberation Sans;"
              "fontColor=#000000;fontStyle=1;fontSize=13;")
COMPONENT_STYLE = ("shape=module;jettyWidth=16;jettyHeight=8;html=1;whiteSpace=wrap;align=center;spacingLeft=10;"
                   "fillColor=#FFFFFF;strokeColor=#000000;fontFamily=Liberation Sans;fontColor=#000000;fontStyle=1;"
                   "fontSize=13;")
LINE_STYLE = "endArrow=none;html=1;rounded=0;strokeColor=#000000;strokeWidth=1.2;"
DEP_STYLE = "endArrow=open;endFill=0;endSize=10;dashed=1;html=1;rounded=0;strokeColor=#000000;strokeWidth=1.2;"
INTERFACE_STYLE = ("ellipse;html=1;fillColor=#FFFFFF;strokeColor=#000000;labelPosition=right;"
                   "verticalLabelPosition=middle;align=left;verticalAlign=middle;spacingLeft=12;"
                   "fontFamily=Liberation Sans;fontColor=#000000;fontStyle=1;fontSize=13;")
NOTE_STYLE = ("shape=note;size=12;html=1;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;"
              "align=center;fillColor=#FFFFFF;strokeColor=#000000;fontFamily=Liberation Sans;fontColor=#000000;"
              "fontStyle=1;fontSize=13;")

NODE_STYLE = NODE_STYLE.replace("align=center;spacingTop=8;", "align=left;spacingLeft=12;spacingTop=8;")
POINT = 'stroke="#000" stroke-width="1.2" fill="none"'


def deployment_spec(rpz=False):
    """Layout without crossing lines. rpz=True adds the Tauri app and the РПЗ host names."""
    nodes = {
        "phone": ("iPhone 15 Pro 192.168.0.160" if rpz else "Смартфон 192.168.0.160", 15, 15, 230, 95),
        "github": ("GitHub 185.199.108.153", 290, 15, 300, 95),
        "mac": ("MacBook Pro M1 Pro 100.65.160.170" if rpz else "MacBook Pro 192.168.0.172", 15, 130, 715, 600),
        "node": ("Node.js (Vite)", 190, 250, 280, 95),
        "python": ("Python (Uvicorn)", 150, 490, 260, 95),
        "rust": ("Rust (Tokio, actix-web)", 470, 490, 245, 95),
        "docker": ("Docker", 30, 620, 685, 95),
    }
    components = {
        "chrome": ("Chrome (PWA)", 60, 57, 150, 40, "phone"),
        "pages": ("keyeyemay.github.io", 315, 57, 250, 40, "github"),
        "browser": ("Браузер Chrome", 460, 180, 150, 40, "mac"),
        "https": ("HTTPS-сервер :3000", 205, 293, 245, 42, "node"),
        "api": ("Веб-сервис FastAPI :8000", 165, 533, 230, 42, "python"),
        "async": ("Асинхронный сервис :8001", 485, 533, 215, 42, "rust"),
        "minio": ("MinIO :9000", 45, 660, 170, 40, "docker"),
        "postgres": ("PostgreSQL :5432", 280, 660, 170, 40, "docker"),
        "redis": ("Redis :6379", 515, 660, 170, 40, "docker"),
    }
    # id: (label, circle centre, socket side, label position)
    interfaces = {
        "if_api": ("/api, /s3", (380, 200), "up", "left"),
        "if_web": ("WEB API", (380, 420), "up", "above-right"),
        "if_s3": ("S3 API", (110, 420), "right", "left"),
        "if_rotate": ("/rotate", (440, 554), "left", "above"),
    }
    # (source, interface, polyline points): providers end at the circle, consumers at the socket.
    connections = [
        ("https", "if_api", [(380, 293), (380, 209)]),
        ("chrome", "if_api", [(139, 97), (369.4, 189.4)]),
        ("browser", "if_api", [(452, 200), (395, 200)]),
        ("https", "if_web", [(380, 335), (380, 405)]),
        ("api", "if_web", [(380, 533), (380, 429)]),
        ("async", "if_web", [(670, 533), (670, 420), (395, 420)]),
        ("https", "if_s3", [(230, 335), (120.6, 409.4)]),
        ("api", "if_s3", [(157, 554), (120.6, 430.6)]),
        ("minio", "if_s3", [(110, 660), (110, 429)]),
        ("api", "if_rotate", [(395, 554), (425, 554)]),
        ("async", "if_rotate", [(477, 554), (449, 554)]),
    ]
    if rpz:
        components["tauri"] = ("IsoArch AI (Tauri) :53031", 148, 400, 200, 42, "mac")
        connections += [("tauri", "if_web", [(348, 421), (365, 421)]),
                        ("tauri", "if_s3", [(140, 421), (125, 421)])]
    dependencies = [
        ("dep_pages", "chrome", "pages", (210, 77), (307, 77)),
        ("dep_postgres", "api", "postgres", (330, 575), (330, 660)),
        ("dep_redis", "api", "redis", (380, 575), (560, 660)),
    ]
    artifact = ("index.html", 90, 255, (130, 280), (190, 290))
    return nodes, components, interfaces, connections, dependencies, artifact, (745, 745)


def svg_node(label, x, y, w, h):
    return (f'<path d="M{x},{y + 10} L{x + 10},{y} L{x + w},{y} L{x + w},{y + h - 10} L{x + w - 10},{y + h} '
            f'L{x + w - 10},{y + 10} Z" fill="#fff" {STROKE}/>'
            f'<line x1="{x + w - 10}" y1="{y + 10}" x2="{x + w}" y2="{y}" {STROKE}/>'
            f'<rect x="{x}" y="{y + 10}" width="{w - 10}" height="{h - 10}" fill="#fff" {STROKE}/>'
            + text(x + 12, y + 30, label, anchor="start"))


def svg_component(label, x, y, w, h):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#fff" {STROKE}/>'
            f'<rect x="{x - 8}" y="{y + h / 2 - 14}" width="16" height="8" fill="#fff" {STROKE}/>'
            f'<rect x="{x - 8}" y="{y + h / 2 + 6}" width="16" height="8" fill="#fff" {STROKE}/>'
            + text(x + 8 + (w - 8) / 2, y + h / 2 + 4.5, label))


ARCS = {"up": lambda cx, cy: f"M{cx - 15},{cy} A15,15 0 0 1 {cx + 15},{cy}",
        "left": lambda cx, cy: f"M{cx},{cy + 15} A15,15 0 0 1 {cx},{cy - 15}",
        "right": lambda cx, cy: f"M{cx},{cy - 15} A15,15 0 0 1 {cx},{cy + 15}"}


def svg_interface(label, center, socket, side):
    cx, cy = center
    parts = [f'<circle cx="{cx}" cy="{cy}" r="9" fill="#fff" {STROKE}/>',
             f'<path d="{ARCS[socket](cx, cy)}" fill="none" {STROKE}/>']
    if side == "left":
        parts.append(text(cx - 22, cy + 5, label, anchor="end"))
    elif side == "above-right":
        parts.append(text(cx + 16, cy - 16, label, anchor="start"))
    elif side == "above":
        parts.append(text(cx, cy - 22, label))
    else:
        parts.append(text(cx, cy + 36, label))
    return "".join(parts)


def polyline(points, extra=""):
    return f'<polyline points="{" ".join(f"{x},{y}" for x, y in points)}" {POINT}{extra}/>'


def deployment_svg(rpz=False):
    nodes, components, interfaces, connections, dependencies, artifact, (w, h) = deployment_spec(rpz)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">',
             '<defs><marker id="open" markerWidth="12" markerHeight="12" refX="10" refY="5" orient="auto" '
             'markerUnits="userSpaceOnUse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#000" '
             'stroke-width="1.2"/></marker></defs>',
             f'<rect width="{w}" height="{h}" fill="#fff"/>']
    parts += [svg_node(*spec) for spec in nodes.values()]
    parts += [svg_component(*spec[:5]) for spec in components.values()]
    name, ax, ay, start, end = artifact
    parts.append(f'<path d="M{ax},{ay} L{ax + 28},{ay} L{ax + 40},{ay + 12} L{ax + 40},{ay + 50} L{ax},{ay + 50} Z '
                 f'M{ax + 28},{ay} L{ax + 28},{ay + 12} L{ax + 40},{ay + 12}" fill="#fff" {STROKE}/>')
    parts.append(text(ax + 20, ay + 68, name))
    parts.append(polyline([start, end], ' stroke-dasharray="5,4" marker-end="url(#open)"'))
    parts.append(text((start[0] + end[0]) / 2, min(start[1], end[1]) - 8, "«deploy»", size=12, bold=False))
    for _, _, points in connections:
        parts.append(polyline(points))
    parts += [svg_interface(*spec) for spec in interfaces.values()]
    for _, _, _, a, b in dependencies:
        parts.append(polyline([a, b], ' stroke-dasharray="5,4" marker-end="url(#open)"'))
    parts.append("</svg>")
    return "\n".join(parts)


def deployment_drawio(rpz=False):
    nodes, components, interfaces, connections, dependencies, artifact, (width, height) = deployment_spec(rpz)

    def cell(id_, value, style, x, y, w, h, parent="1"):
        return (f'        <mxCell id="{id_}" value="{escape(value)}" style="{style}" vertex="1" parent="{parent}">\n'
                f'          <mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" />\n        </mxCell>')

    def edge(id_, style, points, value=""):
        (sx, sy), *middle, (ex, ey) = points
        waypoints = ""
        if middle:
            waypoints = ('            <Array as="points">\n'
                         + "".join(f'              <mxPoint x="{x}" y="{y}" />\n' for x, y in middle)
                         + "            </Array>\n")
        return (f'        <mxCell id="{id_}" value="{escape(value)}" style="{style}" edge="1" parent="1">\n'
                f'          <mxGeometry relative="1" as="geometry">\n{waypoints}'
                f'            <mxPoint x="{sx}" y="{sy}" as="sourcePoint" />\n'
                f'            <mxPoint x="{ex}" y="{ey}" as="targetPoint" />\n'
                '          </mxGeometry>\n        </mxCell>')

    origin = {"1": (0, 0)}
    cells = []
    for id_, (label, x, y, w, h) in nodes.items():
        parent = "mac" if id_ in ("node", "python", "rust", "docker") else "1"
        px, py = origin[parent]
        origin[id_] = (x, y)
        cells.append(cell(id_, label, NODE_STYLE, x - px, y - py, w, h, parent))
    for id_, (label, x, y, w, h, parent) in components.items():
        px, py = origin[parent]
        cells.append(cell(id_, label, COMPONENT_STYLE, x - px, y - py, w, h, parent))
    name, ax, ay, start, end = artifact
    cells.append(cell("index_html", name, NOTE_STYLE, ax, ay, 40, 50))
    cells.append(edge("deploy", DEP_STYLE + "fontSize=12;fontFamily=Liberation Sans;labelBackgroundColor=#FFFFFF;",
                      [start, end], "«deploy»"))
    directions = {"up": "north", "left": "west", "right": "east"}
    label_style = {"left": "labelPosition=left;align=right;spacingRight=12;",
                   "above-right": "labelPosition=right;verticalLabelPosition=top;align=left;verticalAlign=bottom;",
                   "below": "labelPosition=center;verticalLabelPosition=bottom;align=center;verticalAlign=top;"
                            "spacingTop=8;",
                   "above": "labelPosition=center;verticalLabelPosition=top;align=center;verticalAlign=bottom;"
                            "spacingBottom=8;"}
    for id_, (label, (cx, cy), socket, side) in interfaces.items():
        style = INTERFACE_STYLE.replace("labelPosition=right;", "").replace("align=left;", "")
        cells.append(cell(id_, label, label_style[side] + style, cx - 9, cy - 9, 18, 18))
        cells.append(cell(f"{id_}_socket", "", "shape=requiredInterface;html=1;"
                          f"direction={directions[socket]};fillColor=none;strokeColor=#000000;",
                          cx - 15, cy - 15, 30, 30))
    for index, (_, target, points) in enumerate(connections):
        cells.append(edge(f"{target}_link_{index}", LINE_STYLE, points))
    for id_, _, _, a, b in dependencies:
        cells.append(edge(id_, DEP_STYLE, [a, b]))
    return ("<?xml version='1.0' encoding='utf-8'?>\n<mxfile host=\"drawio\">\n"
            '  <diagram id="deployment" name="Deployment">\n'
            f'    <mxGraphModel dx="{width}" dy="{height}" grid="1" gridSize="5" guides="1" tooltips="1" connect="1" '
            f'arrows="1" fold="1" page="1" pageScale="1" pageWidth="{width}" pageHeight="{height}" math="0" shadow="0">\n'
            '      <root>\n        <mxCell id="0" />\n        <mxCell id="1" parent="0" />\n'
            + "\n".join(cells) + "\n      </root>\n    </mxGraphModel>\n  </diagram>\n</mxfile>\n")


# ------------------------------------------------------------------------ ER

ER_STROKE = 'stroke="#000" stroke-width="2"'
ROW = 32


def er_table(name, x, y, rows, width=420):
    height = 40 + len(rows) * ROW + 24
    parts = [f'<rect x="{x + 8}" y="{y + 8}" width="{width}" height="{height}" fill="#d9d9d9"/>',
             f'<rect x="{x}" y="{y}" width="{width}" height="{height}" fill="#fff" {ER_STROKE}/>',
             f'<line x1="{x}" y1="{y + 40}" x2="{x + width}" y2="{y + 40}" {ER_STROKE}/>',
             text(x + width / 2, y + 27, name, size=19),
             f'<line x1="{x + 75}" y1="{y + 40}" x2="{x + 75}" y2="{y + height}" {ER_STROKE}/>',
             f'<line x1="{x + 250}" y1="{y + 40}" x2="{x + 250}" y2="{y + height}" {ER_STROKE}/>']
    for i, (key, column, kind) in enumerate(rows):
        baseline = y + 74 + i * ROW
        for dx, value in ((9, key), (84, column), (259, kind)):
            parts.append(text(x + dx, baseline, value, size=16, bold=False, anchor="start"))
    return parts, height


def poly(*points):
    return f'<polyline points="{" ".join(f"{x},{y}" for x, y in points)}" fill="none" {ER_STROKE}/>'


def circle(cx, cy):
    return f'<circle cx="{cx}" cy="{cy}" r="7" fill="#fff" {ER_STROKE}/>'


def er_svg():
    users = [("PK", "id", "INTEGER"), ("U", "username", "VARCHAR(100)"), ("", "password", "VARCHAR(255)"),
             ("N", "full_name", "VARCHAR(255)"), ("U,N", "email", "VARCHAR(255)"), ("", "created_at", "DATETIME")]
    signatures = [("PK", "id", "INTEGER"), ("FK", "creator_id", "INTEGER"), ("FK,N", "moderator_id", "INTEGER"),
                  ("", "title", "VARCHAR(255)"), ("N", "description", "TEXT"), ("", "status", "VARCHAR(20)"),
                  ("N", "image_file", "VARCHAR(500)"), ("N", "model_file", "VARCHAR(500)"),
                  ("", "rotation_x", "FLOAT"), ("", "rotation_y", "FLOAT"),
                  ("N", "delta_n15", "FLOAT"), ("N", "delta_c13", "FLOAT"), ("", "created_at", "DATETIME"),
                  ("N", "formed_at", "DATETIME"), ("N", "completed_at", "DATETIME")]
    likes = [("PK", "id", "INTEGER"), ("FK,U", "user_id", "INTEGER"), ("FK,U", "signature_id", "INTEGER"),
             ("", "created_at", "DATETIME")]
    parts = []
    table, users_h = er_table("users", 15, 15, users)
    parts += table
    table, sig_h = er_table("isotopic_signatures", 565, 15, signatures)
    parts += table
    likes_y = 15 + sig_h + 40 - 74 - 2 * ROW + 16   # the link enters at the signature_id row
    table, likes_h = er_table("signature_likes", 15, likes_y, likes)
    parts += table
    sig_bottom = 15 + sig_h
    link_y = likes_y + 74 + 2 * ROW - 5
    # users 1 — 0..N isotopic_signatures (creator), 0..1 — 0..N (moderator)
    parts += [poly((435, 115), (565, 115)), poly((445, 124), (445, 106)), poly((451, 124), (451, 106)),
              poly((565, 105), (549, 115), (565, 125)), poly((565, 115), (549, 115)), circle(541, 115),
              poly((435, 147), (565, 147)), poly((445, 156), (445, 138)), circle(461, 147),
              poly((565, 137), (549, 147), (565, 157)), poly((565, 147), (549, 147)), circle(541, 147)]
    # users 1 — 0..N signature_likes
    users_bottom = 15 + users_h
    parts += [poly((150, users_bottom), (150, likes_y)), poly((141, users_bottom + 10), (159, users_bottom + 10)),
              poly((141, users_bottom + 16), (159, users_bottom + 16)),
              poly((160, likes_y), (150, likes_y - 16), (140, likes_y)), poly((150, likes_y), (150, likes_y - 16)),
              circle(150, likes_y - 24)]
    # isotopic_signatures 1 — 0..N signature_likes
    parts += [poly((435, link_y), (650, link_y), (650, sig_bottom)),
              poly((435, link_y + 10), (451, link_y), (435, link_y - 10)), poly((435, link_y), (451, link_y)),
              circle(459, link_y), poly((641, sig_bottom + 10), (659, sig_bottom + 10)),
              poly((641, sig_bottom + 16), (659, sig_bottom + 16))]
    parts += [text(500, 107, "создатель", size=13, bold=False, extra=' fill="#333"'),
              text(500, 169, "модератор", size=13, bold=False, extra=' fill="#333"')]
    width, height = 1000, likes_y + likes_h + 25
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}"><rect width="{width}" height="{height}" fill="#fff"/>'
            + "".join(parts) + "</svg>")


# ------------------------------------------------------------------ sequence

SEQ_LINE = 'stroke="#000" stroke-width="1"'


def label(x, y, value):
    return text(x, y, value, bold=False, extra=' stroke="#fff" stroke-width="5" paint-order="stroke"')


def sequence_svg():
    lifelines = {"front": (85, ["Фронтенд", "(страница Лента)"]),
                 "s3": (250, [": MinIO", "(S3)"]),
                 "api": (395, [": Домен", "Исследования (FastAPI)"]),
                 "async": (670, [": Асинхронный", "сервис (Rust)"])}
    x = {key: value[0] for key, value in lifelines.items()}
    width, height = 735, 770
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
             f'viewBox="0 0 {width} {height}">',
             '<defs><marker id="solid" markerWidth="10" markerHeight="10" refX="9" refY="4" orient="auto" '
             'markerUnits="userSpaceOnUse"><path d="M0,0 L9,4 L0,8 Z" fill="#000"/></marker>'
             '<marker id="open" markerWidth="10" markerHeight="10" refX="9" refY="4" orient="auto" '
             'markerUnits="userSpaceOnUse"><path d="M0,0 L9,4 L0,8" fill="none" stroke="#000"/></marker></defs>',
             f'<rect width="{width}" height="{height}" fill="#fff"/>',
             f'<rect x="8" y="8" width="{width - 16}" height="{height - 16}" fill="#fff" {SEQ_LINE}/>',
             f'<path d="M8 8 H330 V22 L318 34 H8 Z" fill="#fff" {SEQ_LINE}/>',
             text(16, 27, "sd Асинхронное изменение положения 3D-модели", bold=False, anchor="start")]
    for cx, (first, second) in lifelines.values():
        parts += [text(cx, 60, first, size=14), text(cx, 78, second, size=14),
                  f'<line x1="{cx}" y1="88" x2="{cx}" y2="{height - 18}" {SEQ_LINE} stroke-dasharray="4,3"/>']

    activations, messages, frames = [], [], []
    number = 0

    def call(source, target, y, value, back=None):
        nonlocal number
        number += 1
        start, end = x[source], x[target]
        edge = end - 6 if end > start else end + 6
        messages.append(f'<line x1="{start}" y1="{y}" x2="{edge}" y2="{y}" {SEQ_LINE} marker-end="url(#solid)"/>')
        messages.append(label((start + edge) / 2, y - 5, f"{number} : {value}"))
        if back:
            number += 1
            back_y = y + 24
            messages.append(f'<line x1="{edge}" y1="{back_y}" x2="{start}" y2="{back_y}" {SEQ_LINE} '
                            'stroke-dasharray="4,3" marker-end="url(#open)"/>')
            messages.append(label((start + edge) / 2, back_y - 5, f"{number} : {back}"))
            activations.append((end, y - 6, back_y + 6))

    def self_call(y, value):
        nonlocal number
        number += 1
        cx = x["async"]
        messages.append(f'<path d="M{cx + 6},{y} H{cx + 40} V{y + 18} H{cx + 12}" fill="none" {SEQ_LINE} '
                        'marker-end="url(#solid)"/>')
        messages.append(label(cx - 14, y + 13, f"{number} : {value}").replace('text-anchor="middle"', 'text-anchor="end"'))

    def note(left, top, w, lines):
        h = 18 * len(lines) + 10
        frames.append(f'<path d="M{left},{top} H{left + w - 10} L{left + w},{top + 10} V{top + h} H{left} Z" '
                      f'fill="#fff" {SEQ_LINE}/>')
        for i, line in enumerate(lines):
            frames.append(text(left + w / 2, top + 19 + 18 * i, line, size=12, bold=False))

    def fragment(kind, guard, top, bottom, left=24, right=x["api"] + 30):
        frames.append(f'<rect x="{left}" y="{top}" width="{right - left}" height="{bottom - top}" fill="none" '
                      f'{SEQ_LINE}/>')
        frames.append(f'<path d="M{left} {top} H{left + 52} V{top + 12} L{left + 44} {top + 20} H{left} Z" '
                      f'fill="#fff" {SEQ_LINE}/>')
        frames.append(text(left + 6, top + 15, kind, size=12, anchor="start"))
        frames.append(text(left + 60, top + 15, guard, size=12, bold=False, anchor="start"))

    note_left, note_w = x["api"] + 25, 228          # notes sit between FastAPI and the async service
    # Opening the feed with ?next=true: the next record, then the async service in the background.
    call("front", "api", 114, "GET /services/feed/{id}?next=true", "JSON запись (rotation_x, rotation_y)")
    call("api", "async", 172, "POST /rotate(id, rotation_x, rotation_y)", "202 Accepted (delay_seconds)")
    note(note_left, 214, note_w, ["BackgroundTasks: запрос уходит", "после ответа фронтенду"])
    call("front", "s3", 230, "GET /s3/…/{model_file}", "GLB → Three.js")
    # Short Polling while the async service waits.
    fragment("loop", "[каждые 2 с: Short Polling]", 276, 346)
    call("front", "api", 312, "GET /services/feed/{next_id}()", "JSON прежние углы")
    # The delayed action inside the async service.
    self_call(362, "sleep(5–10 с)")
    self_call(396, "next_rotation(x, y)")
    note(note_left, 432, note_w, ["x' = (x + 45 + 15·sin y) mod 360", "y' = (y + 30 + 15·cos x) mod 360"])
    call("async", "api", 512, "PUT /services/{id}/rotation(token, x, y)", "200 JSON id, rotation_x, rotation_y")
    activations.append((x["async"], 166, 542))
    note(note_left, 554, note_w, ["if token != ASYNC_TOKEN: 403", "UPDATE isotopic_signatures"])
    fragment("loop", "[каждые 2 с: Short Polling]", 616, 686)
    call("front", "api", 652, "GET /services/feed/{next_id}()", "JSON новые углы rotation_x, rotation_y")
    note(24, 698, 236, ["Three.js плавно поворачивает", "модель к новому положению"])

    for cx, top, bottom in activations:
        parts.append(f'<rect x="{cx - 6}" y="{top}" width="12" height="{bottom - top}" fill="#fff" {SEQ_LINE}/>')
    parts += frames + messages
    parts.append("</svg>")
    return "\n".join(parts)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "deployment_diagram.svg").write_text(deployment_svg(), encoding="utf-8")
    (OUT / "deployment_diagram.drawio").write_text(deployment_drawio(), encoding="utf-8")
    (OUT / "er_diagram.svg").write_text(er_svg(), encoding="utf-8")
    (OUT / "sequence_async_diagram.svg").write_text(sequence_svg(), encoding="utf-8")
    print("docs/diagrams: deployment_diagram.svg/.drawio, er_diagram.svg, sequence_async_diagram.svg")


if __name__ == "__main__":
    main()
