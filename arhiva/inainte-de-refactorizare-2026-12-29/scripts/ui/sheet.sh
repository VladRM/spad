#!/bin/sh
# sheet.sh dir out.png cols width : all pictures of a folder in one
cd "$1" && ffmpeg -v error -y -pattern_type glob -i "${5:-*}.png" -vf "scale=$4:-1,tile=$3x$(( ($(ls ${5:-*}.png | wc -l) + $3 - 1) / $3 )):padding=6:color=0x222222" -frames:v 1 "$2"
