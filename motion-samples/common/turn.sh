#!/bin/zsh
# Share the machine: run a heavy command only while no other Blender is working and memory is free.
# turn.sh command...    Waits first, then runs the command to its end.
free() { memory_pressure | awk '/percentage/ {gsub("%",""); print $NF}'; }
others() { pgrep -x Blender | wc -l | tr -d ' '; }
quiet=0
began=$SECONDS
while (( quiet < 3 )); do
  # After half an hour of waiting, free memory alone is enough.
  if (( $(free) >= 25 && ($(others) == 0 || SECONDS - began > 1800) )); then quiet=$((quiet + 1)); else quiet=0; fi
  sleep 10
done
exec "$@"
