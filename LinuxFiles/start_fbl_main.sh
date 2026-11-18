#!/bin/bash
set -e

source /home/rvu/chatbot-venv/bin/activate

export GCP_API_KEY="${GCP_API_KEY:?GCP_API_KEY is not set}"

# Load FBL email configuration
set -a
source /home/rvu/email.env
set +a

cd /home/rvu
exec python3 cm1.py
