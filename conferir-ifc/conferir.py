"""Confere um modelo IFC de tubulacao e mede os tubos pela geometria.

    python conferir.py modelo.ifc saida/

Grava dados.json (usado pela pagina) e quantitativo.xlsx. So le o IFC, nunca altera.
Os limites ficam em regras.json. Precisa de ifcopenshell, numpy e openpyxl.
"""
import json, sys
from pathlib import Path

import ifcopenshell, ifcopenshell.geom
import numpy as np
from ifcopenshell.util.element import get_container, get_material, get_psets
from ifcopenshell.util.unit import calculate_unit_scale
from openpyxl import Workbook
from openpyxl.styles import Font

REGRAS = json.loads((Path(__file__).parent / "regras.json").read_text())
CFG = ifcopenshell.geom.settings()
CFG.set("use-world-coords", True)


def malha(e):
    g = ifcopenshell.geom.create_shape(CFG, e).geometry
    return np.array(g.verts).reshape(-1, 3), np.array(g.faces).reshape(-1, 3)


def boca(p, eixo):
    """Centro e raio da borda externa de uma boca, por ajuste de circulo no plano dela."""
    c = p.mean(0)
    u = np.linalg.svd(np.eye(3) - np.outer(eixo, eixo))[0][:, :2]
    q = (p - c) @ u
    r = np.linalg.norm(q, axis=1)
    q = q[r > (r.min() + r.max()) / 2]  # descarta a borda interna
    x = np.linalg.lstsq(np.c_[2 * q, np.ones(len(q))], (q ** 2).sum(1), rcond=None)[0]
    return c + u @ x[:2], float(np.sqrt(x[2] + x[0] ** 2 + x[1] ** 2))


def pontas(v):
    """Centro de cada boca do tubo e diametro externo da menor, medidos na malha."""
    v = np.unique(v.round(5), axis=0)
    eixo = np.linalg.svd(v - v.mean(0))[2][0]
    t = v @ eixo
    (a, ra), (b, rb) = (boca(v[abs(t - x) < 0.01], eixo) for x in (t.min(), t.max()))
    return a, b, 2 * min(ra, rb)


def linhas(tubos, folga):
    """Junta os tubos que se encostam pelas bocas."""
    grupo = {t["id"]: i for i, t in enumerate(tubos)}
    for x in tubos:
        for y in tubos:
            # A ponta de um tubo entra na bolsa do outro, entao mede ao longo do eixo.
            perto = min(np.linalg.norm(p - q) for p in (x["a"], x["b"]) for q in (y["a"], y["b"]))
            if x is not y and perto <= x["encaixe"] + folga:
                velho, novo = grupo[x["id"]], grupo[y["id"]]
                grupo = {k: novo if g == velho else g for k, g in grupo.items()}
    return grupo


def main(arquivo, saida):
    m = ifcopenshell.open(arquivo)
    saida = Path(saida); saida.mkdir(exist_ok=True)
    pecas, tubos, achados, sem_forma = [], [], [], []
    todos = [e for e in m.by_type("IfcDistributionElement")]
    for e in todos:
        try:
            v, f = malha(e)
        except RuntimeError:
            sem_forma.append(e.GlobalId); continue
        mat = get_material(e)
        p = {"id": e.GlobalId, "classe": e.is_a(), "nome": e.Name or "", "local": getattr(get_container(e), "Name", "") or "",
             "material": getattr(mat, "Name", "") or "", "tipo": getattr(e, "PredefinedType", None) or "",
             "psets": len(get_psets(e)), "v": v.round(3).ravel().tolist(), "f": f.ravel().tolist()}
        pecas.append(p)
        if e.is_a("IfcPipeSegment"):
            a, b, diam = pontas(v)
            plano = np.hypot(*(b - a)[:2])
            tubos.append({"id": e.GlobalId, "a": a, "b": b, "encaixe": 0.1, "peca": p,
                          "comprimento": float(np.linalg.norm(b - a)), "diametro": float(diam),
                          "caimento": float(abs((b - a)[2]) / plano * 100) if plano > 1e-6 else None})

    def achado(titulo, porque, ids, total):
        if ids: achados.append({"titulo": titulo, "porque": porque, "ids": ids, "total": total})

    minimo = REGRAS["caimento_minimo_pct"]
    achado("Tubo abaixo do caimento mínimo", f"Medido pelas duas bocas de cada tubo. O limite de {str(minimo).replace(".", ",")}% é um exemplo e fica em regras.json.",
           [t["id"] for t in tubos if t["caimento"] is not None and t["caimento"] < minimo], len(tubos))
    achado("Material sem definição", "O nome do material não diz do que a peça é feita.",
           [p["id"] for p in pecas if p["material"].lower() in REGRAS["materiais_vagos"]], len(pecas))
    achado("Tipo da peça em branco", "O campo PredefinedType do IFC está vazio.", [p["id"] for p in pecas if not p["tipo"]], len(pecas))
    achado("Sem propriedades", "A peça não traz diâmetro, comprimento nem código. Por isso as medidas saíram do desenho 3D.",
           [p["id"] for p in pecas if not p["psets"]], len(pecas))
    vistos = {}
    for p in pecas: vistos.setdefault(p["nome"], []).append(p["id"])
    achado("Nome repetido", "Com nomes iguais, ninguém sabe qual peça corrigir.", [i for ids in vistos.values() if len(ids) > 1 for i in ids], len(pecas))

    g = linhas(tubos, REGRAS["folga_maxima_m"])
    trechos = []
    for n, chave in enumerate(sorted(set(g.values()), key=lambda k: min(t["a"][0] for t in tubos if g[t["id"]] == k)), 1):
        do = [t for t in tubos if g[t["id"]] == chave]
        pts = np.array([p for t in do for p in (t["a"], t["b"])])
        ext = max(np.linalg.norm(p - q) for p in pts for q in pts)
        trechos.append({"nome": f"Trecho {n}", "tubos": len(do), "extensao_m": round(float(ext), 2), "soma_pecas_m": round(sum(t["comprimento"] for t in do), 2),
                        "diametro_externo_mm": sorted({round(t["diametro"] * 1000) for t in do}), "material": sorted({t["peca"]["material"] for t in do}),
                        "caimento_max_pct": round(max(t["caimento"] for t in do), 2), "ids": [t["id"] for t in do]})
        for t in do: t["trecho"] = f"Trecho {n}"

    proj = m.by_type("IfcProject")[0]
    (saida / "dados.json").write_text(json.dumps({"projeto": proj.Name, "schema": m.schema, "escala": calculate_unit_scale(m),
        "sem_forma": sem_forma, "pecas": pecas, "achados": achados, "trechos": trechos}, ensure_ascii=False, separators=(",", ":")))

    wb = Workbook(); q = wb.active; q.title = "Trechos"
    q.append(["Trecho", "Tubos", "Extensão (m)", "Soma das peças (m)", "Diâmetro externo (mm)", "Material", "Maior caimento (%)"])
    for t in trechos: q.append([t["nome"], t["tubos"], t["extensao_m"], t["soma_pecas_m"], ", ".join(map(str, t["diametro_externo_mm"])), ", ".join(t["material"]), t["caimento_max_pct"]])
    s = wb.create_sheet("Tubos"); s.append(["GlobalId", "Trecho", "Local", "Comprimento (m)", "Diâmetro externo (mm)", "Caimento (%)", "Material"])
    for t in tubos: s.append([t["id"], t["trecho"], t["peca"]["local"], round(t["comprimento"], 3), round(t["diametro"] * 1000), round(t["caimento"], 2), t["peca"]["material"]])
    c = wb.create_sheet("Conferência"); c.append(["O que", "GlobalId", "Por quê"])
    for a in achados:
        for i in a["ids"]: c.append([a["titulo"], i, a["porque"]])
    for w in wb:
        w.freeze_panes = "A2"
        for cell in w[1]: cell.font = Font(bold=True)
        for col in w.columns: w.column_dimensions[col[0].column_letter].width = min(60, max(len(str(x.value or "")) for x in col) + 3)
    wb.save(saida / "quantitativo.xlsx")
    print(json.dumps({"pecas": len(pecas), "achados": {a["titulo"]: f'{len(a["ids"])} de {a["total"]}' for a in achados}, "trechos": [{k: v for k, v in t.items() if k != "ids"} for t in trechos]}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(*sys.argv[1:3])
