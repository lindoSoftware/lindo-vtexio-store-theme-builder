#!/usr/bin/env bash
# Arma docs/arquitectura/builders-por-cuenta.drawio con cli-anything-drawio.
# Uso (desde docs/arquitectura): ./builders-por-cuenta.sh builders-por-cuenta.drawio
#   y para el PNG: TMPDIR=~/drawio-tmp cli-anything-drawio --project builders-por-cuenta.drawio export render builders-por-cuenta.png -f png
# TMPDIR fuera de /tmp y carpetas no ocultas: draw.io instalado con snap no ve /tmp ni ~/.algo.
set -euo pipefail
OUT="$1"
export TMPDIR="$HOME/drawio-tmp"
D() { cli-anything-drawio --project "$OUT" "$@" >/dev/null; }
INK='#03044e'; RED='#d80a0a'; MUTED='#5b5d86'
rm -f "$OUT"
cli-anything-drawio project new --preset custom --width 1540 --height 700 -o "$OUT" >/dev/null

box() { # id x y w h label fill [pending]
  D shape add rounded --id "$1" --x "$2" --y "$3" -w "$4" -h "$5" -l "$6"
  D shape style "$1" fillColor "$7"; D shape style "$1" strokeColor "$INK"; D shape style "$1" fontColor "$INK"
  D shape style "$1" fontSize 12; D shape style "$1" arcSize 8
  if [ "${8:-}" = pending ]; then D shape style "$1" dashed 1; D shape style "$1" opacity 55; D shape style "$1" fontColor "$MUTED"; fi
}
txt() { # id x y w label size [color]
  D shape add text --id "$1" --x "$2" --y "$3" -w "$4" -h 30 -l "$5"
  D shape style "$1" fontSize "$6"; D shape style "$1" fontColor "${7:-$INK}"; D shape style "$1" align left
}
edge() { # id src dst label color [dashed] [pending]
  D connect add "$2" "$3" --id "$1" --style orthogonal -l "$4"
  D connect style "$1" strokeColor "$5"; D connect style "$1" fontColor "$5"; D connect style "$1" fontSize 11
  D connect style "$1" labelBackgroundColor '#ffffff'
  D connect style "$1" html 1
  [ "${6:-}" = dashed ] && D connect style "$1" dashed 1
  [ "${7:-}" = pending ] && D connect style "$1" opacity 55
  return 0
}

txt title 20 16 520 "<b>Store Theme Builder por cuenta</b>" 20
txt subtitle 20 46 520 "Una app, una instalación y settings por cuenta. Card 648 · Builder 0.3.0" 12 "$MUTED"
box shared 667 16 300 64 "<b>lindo.store-theme-builder</b><br>una versión · vendor lindo<br>vtex deploy: llega sola a cada cuenta" '#ffed00'
D shape style shared strokeWidth 2

X=(20 340 660 980 1300); W=210; H=84
HEADS=("STRAPI (*.lindo.la)" "JENKINS" "BUILDER EN LA CUENTA" "REPO DEL THEME (lindoSoftware)" "TIENDA")
for i in 0 1 2 3 4; do txt "h$i" "${X[$i]}" 112 "$W" "<b>${HEADS[$i]}</b>" 11 "$MUTED"; done
D shape style h2 labelBackgroundColor '#ffffff'

row() { # n y pending labels...
  local n=$1 y=$2 p=$3; shift 3
  local fills=('#ffffff' '#ffffff' '#fffde6' '#ffffff' '#ffffff')
  for i in 0 1 2 3 4; do box "r${n}c$i" "${X[$i]}" "$y" "$W" "$H" "$1" "${fills[$i]}" "$p"; shift; done
  edge "r${n}e1" "r${n}c0" "r${n}c1" "webhook" "$INK" "" "$p"
  edge "r${n}e2" "r${n}c1" "r${n}c2" "POST<br>X-Deploy-Token" "$RED" "" "$p"
  D connect style "r${n}e2" strokeWidth 2
  edge "r${n}e3" "r${n}c2" "r${n}c3" "commit<br>en staging" "$INK" "" "$p"
  edge "r${n}e4" "r${n}c3" "r${n}c4" "Release<br>theme (CI)" "$INK" "" "$p"
  # el Builder lee el contenido de SU Strapi, por abajo
  edge "r${n}r" "r${n}c2" "r${n}c0" "lee el contenido (GraphQL)" "$MUTED" dashed "$p"
  for k in "exitX 0.2" "exitY 1" "entryX 0.5" "entryY 1"; do D connect style "r${n}r" $k; done
}

row 1 150 "" \
  "<b>Strapi de lindoqa</b><br>ioadmin.lindo.la" \
  "<b>Jenkins de lindoqa</b><br>BUILDER_DEPLOY_URL<br>credencial deploy-token" \
  "<b>lindoqa · master</b><br>githubRepository: vacío (default)<br>deployToken" \
  "<b>lindo-vtexio-store-theme</b><br>rama staging" \
  "<b>Tienda lindoqa</b><br>preprod y master"
row 2 310 "" \
  "<b>Strapi de modomarket</b><br>cms-modomarket.lindo.la<br>(propuesto, DevOps)" \
  "<b>Jenkins de modomarket</b><br>→ preprod--modomarketar<br>hasta el corte del 10/12" \
  "<b>modomarketar · preprod</b><br>githubRepository:<br>lindo-vtexio-modomarket-theme" \
  "<b>lindo-vtexio-modomarket-theme</b><br>rama staging" \
  "<b>Tienda modomarketar</b><br>preprod; master desde el 10/12"
row 3 470 pending \
  "<b>Strapi de alberdisa</b><br>cms-alberdisa.lindo.la (a crear)" \
  "<b>Jenkins de alberdisa</b><br>a crear" \
  "<b>alberdisa</b><br>repo a definir" \
  "<b>theme de alberdisa</b><br>a crear" \
  "<b>Tienda alberdisa</b><br>card 617"

# la misma app instalada en cada cuenta
edge s1 shared r1c2 "" "$INK" dashed
txt spine 980 30 360 "misma app instalada en cada cuenta;<br>los settings cambian por cuenta" 11 "$MUTED"
D connect style s1 endArrow none
for k in "exitX 0.5" "exitY 1" "entryX 0.75" "entryY 0"; do D connect style s1 $k; done

txt legend 20 600 1500 "<b>Rojo</b>: lleva X-Deploy-Token (sin token, 401).   <b>Punteado</b>: el Builder lee el Strapi de su cuenta.   <b>Gris</b>: todavía no existe.   Cada fila es una cuenta y no se cruza con las otras." 12 "$MUTED"
txt legend2 20 628 1500 "Por cuenta (settings): githubRepository, githubBranchName, githubToken, strapiURL, strapiToken, deployToken, reconcileToken.   Igual en todas: owner lindoSoftware, rutas del theme, Strapi bajo *.lindo.la, vendor de los bloques = vendor del Builder." 12 "$MUTED"
