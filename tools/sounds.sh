#!/bin/bash
# schneidet Mehrfach-Aufnahmen in Einzelsounds, normalisiert und packt als Mono/Stereo-MP3.  $1=quelle $2=ziel
S=$1;O=$2
cut1(){ # ziel quelle start dauer lautheit
 ffmpeg -v error -y -ss $3 -t $4 -i $S/$2.mp3 -af "afade=t=out:st=$(awk "BEGIN{print $4-0.06}"):d=0.06,loudnorm=I=$5:TP=-1.5:LRA=20" -ac 1 -ar 44100 -b:a 80k $O/$1.mp3 & }
peak(){ # peaknormalisiert fuer kurze Impulse
 local g=$(ffmpeg -hide_banner -ss $3 -t $4 -i $S/$2.mp3 -af volumedetect -f null - 2>&1 | grep -oE 'max_volume: [-0-9.]+' | cut -d' ' -f2)
 ffmpeg -v error -y -ss $3 -t $4 -i $S/$2.mp3 -af "volume=$(awk "BEGIN{print -1.5-($g)}")dB,afade=t=out:st=$(awk "BEGIN{print $4-0.05}"):d=0.05" -ac 1 -ar 44100 -b:a 80k $O/$1.mp3 & }
loop(){ ffmpeg -v error -y -i $S/$2.mp3 -af "loudnorm=I=$3:TP=-1.5:LRA=20" -ac 2 -ar 44100 -b:a 88k $O/$1.mp3 & }
peak fart_s1 fart_s 0 1.5; peak fart_s2 fart_s2 0 1.5
peak fart_m1 fart_m 0.93 0.4; peak fart_m2 fart_m 5.03 0.6; peak fart_m3 fart_m4 0 1.5; peak fart_m4 fart_m5 0 1.5
peak fart_l1 fart_l 0.3 3.2; peak fart_l2 fart_l2 0 3; peak fart_l3 fart_l3 0 3; wait
peak stomach1 stomach 0 1.5; peak stomach2 stomach 1.5 1.5
peak punch1 punch 0.2 0.6; peak punch2 punch 0.9 0.6; peak punch3 punch 2.67 0.6; peak punch4 punch 3.54 0.6
wait
peak whoosh1 whoosh 0.48 0.5; peak whoosh2 whoosh 1.39 0.45; peak whoosh3 whoosh 2.17 0.45
peak carpet1 st_carpet 0.95 0.4; peak carpet2 st_carpet 1.48 0.4; peak carpet3 st_carpet 2.02 0.4; peak carpet4 st_carpet 3.1 0.4; wait
peak concrete1 st_concrete 0.53 0.4; peak concrete2 st_concrete 0.88 0.4; peak concrete3 st_concrete 1.94 0.4; peak concrete4 st_concrete 3.1 0.4
peak water1 st_water 0.58 0.8; peak water2 st_water 2.25 0.8; peak water3 st_water 4.47 0.8; wait
peak mstep1 m_step 0 0.7; peak mstep2 m_step 1.24 0.6; peak mstep3 m_step 2.26 0.6; peak heart heart 0 0.75
peak claw claw 0 3; peak pickup pickup 0 0.8; peak cough cough 0 2; peak hurt hurt 0 1; wait
cut1 msniff m_sniff 0 5 -20; cut1 mscream m_scream 0 4 -12; cut1 mattack m_attack 0 2 -12; cut1 mhurt m_hurt 0 3 -16
cut1 zidle z_idle 0 4 -20; cut1 zattack z_attack 0 2 -14; cut1 zdie z_die 0 2.5 -13; wait
cut1 fusein fuse_in 0 2.5 -15; cut1 elevator elevator 0 4 -17; cut1 zap zap 0 2 -24; cut1 door door 0 5 -24; cut1 whisper whisper 0 6 -26; cut1 stinger stinger 0 3 -11; wait
loop mbreath m_breath -20; loop panic panic -24; loop alarm alarm -18; loop amb0 amb0 -26; wait
loop amb1 amb1 -25; loop amb2 amb2 -25; loop chase chase -15; loop title title -18; wait
