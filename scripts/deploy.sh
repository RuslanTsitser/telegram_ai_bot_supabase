#!/bin/bash

function=$1

bash "$(dirname "${BASH_SOURCE[0]}")/sb.sh" functions deploy $function --project-ref cmztehabpooymgggejgg --no-verify-jwt
