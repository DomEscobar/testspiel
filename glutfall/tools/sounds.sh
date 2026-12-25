#!/bin/bash
# Schneidet und mischt die Rohaufnahmen (Argument 1: Ordner) nach glutfall/public/snd.
set -e; I=$1; D=$(dirname "$0"); O=$D/../public/snd; T=$(mktemp -d)
z(){ awk "BEGIN{printf \"%.3f\",$1}"; }
c(){ # name quelle start dauer lautheit [filter]
  local d=$(z $4) s=$(z $3); ffmpeg -v error -y -ss $s -t $d -i $I/$2 -af "${6:+$6,}afade=t=out:st=$(z "$4*0.8"):d=$(z "$4*0.2"),volume=$5,alimiter=limit=0.95:level=0" -ac 1 -ar 44100 $T/$1.wav & }
c swing1 swing.mp3 0 .32 .7;  c swing2 swing.mp3 .78 .5 .7; c swing3 swing.mp3 1.72 .45 .7; c swing4 swing.mp3 2.62 .45 .7
c hit1 hit.mp3 .38 .5 .9; c hit2 hit.mp3 1.17 .5 .9; c hit3 hit.mp3 1.72 .5 .9; c hit4 hit.mp3 2.2 .5 .9
c crit crit.mp3 0 1.9 .9; c roll roll.mp3 0 .6 1.4
c step1 step.mp3 1.34 .24 9; c step2 step.mp3 2.18 .24 9; c step3 step.mp3 3.48 .26 9
c bstep bstep.mp3 0 2 .8; c bswing bswing.mp3 1.45 1.2 .8; c slam slam.mp3 0 2.4 .85; c roar roar.mp3 0 2.2 .85 "asetrate=44100*.88,aresample=44100,aecho=.8:.6:190|420:.35|.2"
c grunt1 grunt.mp3 .22 1.5 .8 "asetrate=44100*.85,aresample=44100"; c grunt2 grunt.mp3 3.38 1.6 .8 "asetrate=44100*.85,aresample=44100"
c breath breath.mp3 0 4 .6; c boom boom.mp3 0 2.4 .8; c ignite ignite.mp3 0 2 .8; c charge charge.mp3 1.6 8 .85; c stagger stagger.mp3 0 2.6 .8; c bdeath bdeath.mp3 0 5 .85
c drink drink.mp3 0 .6 5; c hurt hurt.mp3 0 .5 .8; c bolt bolt.mp3 0 1.7 .7; c heal heal.mp3 0 2.4 .9; c ok ok.mp3 0 1.2 .8; c death death.mp3 0 3.8 .9; c victory victory.mp3 0 4.8 .95
V="asetrate=24000*.86,aresample=44100,bass=g=5:f=110,aecho=.85:.7:110|260:.28|.16"
for v in "v_intro .25 14" "v_p2 0 4.2" "v_p3 0 5.9" "v_die 0 2.9" "v_win 0 4.6" "v_psych 0 1.2" "v_afk 0 2.6" "v_rein 0 1.6" "v_skill 0 1.8" "v_boden 0 2.3" "v_prost 0 2.9" "v_drop 0 3.2" "v_fake 0 4.1"; do set -- $v; ffmpeg -v error -y -ss $(z $2) -t $3 -i $I/$1.wav -af "$V,volume=1.5,alimiter=limit=.95:level=0" -ac 1 -ar 44100 $T/$1.wav & done
python3 -I $D/synth.py $T & wait; python3 -I $D/level.py $T $O
# Endlosschleifen: Ende in den Anfang ueberblenden
l(){ python3 -I $D/loop.py $I/$2 $O/$1.mp3 $3 $4 $5 $6 & }
l m0 m0.mp3 5 95 .68 96k; l m1 m1.mp3 15 135 .66 112k; l m2 m2.mp3 25 145 .68 112k; l amb amb.mp3 3.2 16 .8 80k
wait
