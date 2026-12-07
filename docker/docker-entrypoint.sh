#!/bin/sh
set -eu

PERSON="${CV_PERSON:-antoine}"
PERSON_DIR="/usr/share/nginx/cvs/${PERSON}"

if [ ! -d "${PERSON_DIR}" ]; then
  echo "Unknown CV_PERSON \"${PERSON}\". Available people:" >&2
  ls -1 /usr/share/nginx/cvs >&2
  exit 1
fi

export CV_PERSON="${PERSON}"
exec /docker-entrypoint.sh "$@"
