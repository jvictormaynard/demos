# Conferir IFC

Lê um modelo IFC de tubulação, aponta problemas peça por peça e mede os tubos pelo desenho 3D. Só lê o arquivo, nunca altera.

    pip install ifcopenshell numpy openpyxl
    python conferir.py modelo.ifc saida/

Os limites ficam em `regras.json`. O caimento mínimo é um exemplo: quem projeta define a regra.

Foi testado só com `modelo.ifc`, que é o `Infra-Plumbing.ifc` (IFC 4) dos [arquivos de teste da buildingSMART International](https://github.com/buildingSMART/Sample-Test-Files), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), sem alteração.

Página: https://jvictormaynard.github.io/demos/conferir-ifc/
