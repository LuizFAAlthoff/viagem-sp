# Viagem a São Paulo · 21–30 dez

Roteiro dia a dia com mapa 3D (prédios em 3D e relevo sombreado), rota entre as paradas e horários sugeridos.

## Rodar localmente

```powershell
python -m http.server 5180
```

Depois abra http://localhost:5180. Cada dia tem endereço próprio, por exemplo `#dia-23`.

## Arquivos

- `data.js`: os dias, as paradas (duração, horário de abertura, prazo) e as coordenadas.
- `transit.js`: trilhos e estações das linhas 1, 2, 3, 5 e 10, do OpenStreetMap (gere de novo com `node tools/build-transit.js`).
- `routes.js`: rotas a pé e de carro, já calculadas pelo OSRM do OpenStreetMap.
- `app.js`, `style.css`, `index.html`: o site, com MapLibre GL e mapas do OpenFreeMap.
- `tools/build-routes.js`: depois de mudar paradas em `data.js`, rode `node tools/build-routes.js` para recalcular só os trechos novos.

## Editar o roteiro

Em cada dia, "✎ Editar dia" permite subir, descer e remover paradas, mudar durações e o horário de início, e adicionar paradas (incluindo os lugares fora do roteiro, que aparecem como pontos brancos no mapa). As mudanças ficam salvas no navegador; "Desfazer mudanças do dia" volta ao original de `data.js`.

Os horários são estimativas sem trânsito. Confiram os horários de fim de ano de cada lugar.
